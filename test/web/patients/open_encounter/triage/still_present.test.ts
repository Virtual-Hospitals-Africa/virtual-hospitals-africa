import { afterAll, before } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../../../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { events } from '../../../../../db/models/events.ts'
import { patient_encounters } from '../../../../../db/models/patient_encounters.ts'
import { still_present_findings } from '../../../../../db/models/still_present_findings.ts'
import asFormData from '../../../../../util/asFormData.ts'
import { route } from '../../../../_route.ts'
import { TriageWarningSignsPostBody } from '../../../../../shared/warning_signs_post.ts'
import { setupTriageNewPatient, setupTriageReturningPatient } from './_setup.ts'

const COUGH = '(clinical_finding (snomed_concept "Cough" "finding"))'
const HEADACHE = '(clinical_finding (snomed_concept "Headache" "finding"))'

/*
  A patient who said Yes to cough at the last visit, now back for a second. The warning signs page
  of the second encounter asks whether the cough is still present ("Since the last visit").
*/
async function returningWithCoughLastVisit() {
  const first = await setupTriageNewPatient({ patient_demographics: {} })
  const earlier_cough_id = await first.postClinicalFinding({ s_expression: COUGH })
  await patient_encounters.close(db, { patient_encounter_id: first.patient_encounter_id })
  const second = await setupTriageReturningPatient({
    nurse: first.nurse,
    shcp: first.shcp,
    clinic: first.clinic,
    patient_id: first.patient_id,
  })

  // As the page submits: the findings saved from it, and a sign left unchecked
  function submit(saved_record_ids: string[] = []) {
    const body: TriageWarningSignsPostBody = { saved_record_ids, none_of_these: { s_expressions: `(${HEADACHE})` } }
    return second.nurse.fetch(second.triageRoute('warning_signs'), { method: 'POST', body: asFormData(body) })
  }

  // As the panel does when the nurse answers No
  function postResolved(s_expression: string) {
    return second.nurse.fetch(second.openEncounterRoute(`findings/${earlier_cough_id}/resolved`), {
      method: 'POST',
      body: JSON.stringify({ s_expression }),
      headers: {
        'content-type': 'application/json',
        Accept: 'application/json',
        Referer: `${route}${second.triageRoute('warning_signs')}`,
      },
    })
  }

  function stillPresent() {
    return still_present_findings.forEncounter(db, { patient_id: second.patient_id, patient_encounter_id: second.patient_encounter_id })
  }

  return { first, second, earlier_cough_id, submit, postResolved, stillPresent }
}

describeParallel('the "Since the last visit" panel of triage/warning_signs', () => {
  before(waitUntilTestServerUp)
  afterAll(() => db.destroy())
  afterAll(() => events.closeAllProcessedPubSub({ graceful: false }))

  itParallel('asks about the finding from the last visit', async () => {
    const { earlier_cough_id, stillPresent } = await returningWithCoughLastVisit()
    assertEquals((await stillPresent()).map(({ finding }) => finding.id), [earlier_cough_id])
  })

  itParallel('refuses to submit the page while it is unanswered', async () => {
    const { submit } = await returningWithCoughLastVisit()
    const response = await submit()
    assertEquals(response.status, 400)
    assert((await response.text()).includes('Cough'))
  })

  itParallel('No resolves the earlier finding, after which the page submits', async () => {
    const { submit, postResolved, stillPresent, earlier_cough_id } = await returningWithCoughLastVisit()

    const resolved = await postResolved(COUGH)
    assertEquals(resolved.status, 200)
    assertEquals(await resolved.json(), { success: true })
    assertEquals(
      (await stillPresent()).map(({ finding, resolved_in_this_encounter }) => ({ id: finding.id, resolved_in_this_encounter })),
      [{ id: earlier_cough_id, resolved_in_this_encounter: true }],
    )

    const response = await submit()
    assertEquals(response.status, 200)
    assert(response.url.endsWith('brief_history'), response.url)
  })

  itParallel('Yes records the finding afresh, leaving the earlier one as it was, after which the page submits', async () => {
    const { second, submit, stillPresent, earlier_cough_id } = await returningWithCoughLastVisit()

    const cough_now_id = await second.postClinicalFinding({ s_expression: COUGH })
    assertEquals(
      (await stillPresent()).map(({ finding, resolved_in_this_encounter }) => ({ id: finding.id, resolved_in_this_encounter })),
      [{ id: earlier_cough_id, resolved_in_this_encounter: false }],
    )

    const response = await submit([cough_now_id])
    assertEquals(response.status, 200)
    assert(response.url.endsWith('brief_history'), response.url)
  })

  itParallel('the resolved route answers 409 when what is sent is not what the finding was recorded as', async () => {
    const { postResolved, stillPresent } = await returningWithCoughLastVisit()
    const response = await postResolved(HEADACHE)
    assertEquals(response.status, 409)
    await response.body?.cancel()
    assertEquals((await stillPresent()).map(({ resolved_in_this_encounter }) => resolved_in_this_encounter), [false])
  })
})
