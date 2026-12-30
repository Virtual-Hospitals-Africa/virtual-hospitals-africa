import { afterAll, before } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import waitUntilTestServerUp from 'test/_helpers/waitUntilTestServerUp.ts'
import db from '../../../../../db/db.ts'
import { events } from '../../../../../db/models/events.ts'
import { patient_findings } from '../../../../../db/models/patient_findings.ts'
import { setupConsultation } from './_setup.ts'

const COUGH = '(clinical_finding (snomed_concept "Cough" "finding"))'

type Consultation = Awaited<ReturnType<typeof setupConsultation>>
type Page = Consultation['$findings']

function pills($: Page, group: string) {
  return $(`#findings-group-${group} a`).toArray().map((pill) => $(pill).text())
}

function hrefOf($: Page, display: string) {
  const [pill] = $('form#findings a').toArray().filter((link) => $(link).text() === display)
  assert(pill, `No pill for ${display}`)
  const href = $(pill).attr('href')
  assert(href)
  return href
}

async function measurementCount({ patient_id }: Consultation) {
  const findings = await patient_findings.findAll(db, { patient_id })
  return findings.filter((finding) => finding.value?.type === 'measurement').length
}

describeParallel('/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/consultation/findings', () => {
  before(waitUntilTestServerUp)
  before(() => events.initializeAllProcessedPubSub())
  afterAll(() => db.destroy())
  afterAll(() => events.closeAllProcessedPubSub({ graceful: false }))

  itParallel("shows this consultation's findings apart from triage's, whose routine and negative ones are rolled up", async () => {
    const { $findings, get, postClinicalFinding } = await setupConsultation()
    assertEquals($findings('#findings-group-consultation').length, 0)
    assert($findings('#findings-routine-measurements summary').text().includes('routine measurements'))
    assert(pills($findings, 'negative').length > 0)

    await postClinicalFinding({ s_expression: COUGH })
    const $after = await get('findings')
    assertEquals(pills($after, 'consultation'), ['Cough'])
    assert($after('#findings-group-consultation').text().includes('You'))
  })

  itParallel('shows the details of a finding, which only the health worker who recorded it can edit', async () => {
    const { $findings, shcp, get, postClinicalFinding } = await setupConsultation()
    await postClinicalFinding({ s_expression: COUGH })

    const $own = await shcp.fetchCheerio(hrefOf(await get('findings'), 'Cough'))
    const own_details = $own('.record-panel').text()
    assert(own_details.includes('Cough'))
    assert(own_details.includes('during Consultation'))
    assert(own_details.includes('at Test '))
    assertEquals($own('#edit-finding').length, 1)

    const $by_nurse = await shcp.fetchCheerio(hrefOf($findings, 'Blood pressure: 120/80 mmHg'))
    assert($by_nurse('.record-panel').text().includes('Blood pressure: 120/80 mmHg'))
    assertEquals($by_nurse('#edit-finding').length, 0)
    assertEquals($by_nurse('#remove-finding').text(), 'Remove')
  })

  itParallel('removes a finding of the health worker', async () => {
    const { get, post, postClinicalFinding } = await setupConsultation()
    const cough_id = await postClinicalFinding({ s_expression: COUGH })
    assertEquals(pills(await get('findings'), 'consultation'), ['Cough'])

    await post(`findings/${cough_id}/remove`)
    assertEquals(pills(await get('findings'), 'consultation'), [])
  })

  itParallel("removes the nurse's blood pressure, both halves of it", async () => {
    const consultation = await setupConsultation()
    const { $findings, get, post } = consultation
    const before_removal = await measurementCount(consultation)
    const record_id = hrefOf($findings, 'Blood pressure: 120/80 mmHg').split('/').pop()

    await post(`findings/${record_id}/remove`)
    assertEquals(await measurementCount(consultation), before_removal - 2)
    const $after = await get('findings')
    assert(!$after('form#findings').text().includes('Blood pressure'))
  })

  itParallel("refuses to remove another patient's finding", async () => {
    const [consultation, other_consultation] = await Promise.all([setupConsultation(), setupConsultation()])
    const others_finding_id = await other_consultation.postClinicalFinding({ s_expression: COUGH })

    const response = await consultation.postRaw(`findings/${others_finding_id}/remove`)
    await response.body?.cancel()
    assertEquals(response.status, 404)
    assertEquals(pills(await other_consultation.get('findings'), 'consultation'), ['Cough'])
  })

  itParallel("does not show another patient's finding", async () => {
    const [consultation, other_consultation] = await Promise.all([setupConsultation(), setupConsultation()])
    const others_finding_id = await other_consultation.postClinicalFinding({ s_expression: COUGH })

    const response = await consultation.shcp.fetch(consultation.consultationRoute(`findings/${others_finding_id}`))
    await response.body?.cancel()
    assertEquals(response.status, 404)
  })

  itParallel('records measurements, replacing one that is edited', async () => {
    const consultation = await setupConsultation()
    const { get, post } = consultation
    await post('findings/measurement', { vital: 'temperature', value: 38.2 })
    await post('findings/measurement', { vital: 'blood_pressure', systolic: 150, diastolic: 95 })

    const $findings = await get('findings')
    assertEquals(new Set(pills($findings, 'consultation')), new Set(['Temperature: 38.2°C', 'Blood pressure: 150/95 mmHg']))

    const before_edit = await measurementCount(consultation)
    const altered_record_id = hrefOf($findings, 'Blood pressure: 150/95 mmHg').split('/').pop()
    await post('findings/measurement', { vital: 'blood_pressure', systolic: 140, diastolic: 90, altered_record_id })

    const $edited = await get('findings')
    assertEquals(new Set(pills($edited, 'consultation')), new Set(['Temperature: 38.2°C', 'Blood pressure: 140/90 mmHg']))
    assertEquals(await measurementCount(consultation), before_edit)
  })

  itParallel('shows each blood pressure when it is taken more than once', async () => {
    const { get, post } = await setupConsultation()
    await post('findings/measurement', { vital: 'blood_pressure', systolic: 150, diastolic: 95 })
    await post('findings/measurement', { vital: 'blood_pressure', systolic: 140, diastolic: 90 })
    assertEquals(
      new Set(pills(await get('findings'), 'consultation')),
      new Set(['Blood pressure: 150/95 mmHg', 'Blood pressure: 140/90 mmHg']),
    )
  })

  itParallel('refuses a systolic blood pressure without a diastolic, saving nothing', async () => {
    const consultation = await setupConsultation()
    const before_post = await measurementCount(consultation)
    const response = await consultation.postRaw('findings/measurement', { vital: 'blood_pressure', systolic: 150 })
    await response.body?.cancel()
    assertEquals(response.status, 400)
    assertEquals(await measurementCount(consultation), before_post)
  })

  itParallel("refuses to replace the nurse's measurement", async () => {
    const consultation = await setupConsultation()
    const altered_record_id = hrefOf(consultation.$findings, 'Blood pressure: 120/80 mmHg').split('/').pop()
    const response = await consultation.postRaw('findings/measurement', {
      vital: 'blood_pressure',
      systolic: 150,
      diastolic: 95,
      altered_record_id,
    })
    await response.body?.cancel()
    assertEquals(response.status, 403)
  })

  itParallel('searches findings along with the measurements that can be taken', async () => {
    const { shcp } = await setupConsultation()
    async function search(term: string) {
      const response = await shcp.fetch(`/app/snomed/consultation-findings?age_determination=adult&search=${term}`, {
        headers: { Accept: 'application/json' },
      })
      const { results }: { results: { name: string; description: string }[] } = await response.json()
      return results
    }

    const [pressure, cough] = await Promise.all([search('blood%20pressure'), search('cough')])
    assertEquals(pressure.filter((result) => result.description === 'observable entity').map((result) => result.name), ['Blood pressure'])
    assert(cough.some((result) => result.name === 'Cough' && result.description === 'finding'))
  })
})
