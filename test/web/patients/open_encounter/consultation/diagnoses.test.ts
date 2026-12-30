import { afterAll, beforeAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type { CheerioAPI } from 'cheerio'
import db from '../../../../../db/db.ts'
import { diagnoses } from '../../../../../db/models/diagnoses.ts'
import { events } from '../../../../../db/models/events.ts'
import { patient_evaluations } from '../../../../../db/models/patient_evaluations.ts'
import { patient_procedures } from '../../../../../db/models/patient_procedures.ts'
import { system_diagnosis_rules } from '../../../../../db/models/system_diagnosis_rules.ts'
import { diagnosisToEvaluation } from '../../../../../shared/diagnosis.ts'
import { parseExpressionExpectingAtom } from '../../../../../shared/s_expression.ts'
import { ASTHMA, CONSULTATION } from '../../../../../shared/snomed_concepts.ts'
import type { DiagnosisCertainty } from '../../../../../db.d.ts'
import { exists } from '../../../../../util/exists.ts'
import { describeParallel, itParallel } from '../../../../_helpers/testParallel.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { setupConsultation } from './_setup.ts'

const COUGH = '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Cough" "finding"))'

type Consultation = Awaited<ReturnType<typeof setupConsultation>>

// As a rule does, though without one applying
async function diagnoseBySystem({ patient_id, patient_encounter_id }: Consultation, evidence_record_ids: string[]) {
  const { id: rule_id } = await db.selectFrom('system_diagnosis_rules').select('id').limit(1).executeTakeFirstOrThrow()
  const { record_id } = await system_diagnosis_rules.insertOne(db, {
    patient_id,
    patient_encounter_id,
    patient_age_determination: 'adult',
    matching_finding_ids: evidence_record_ids,
    diagnosis_node: diagnosisToEvaluation({
      snomed_concept: { atom: 'snomed_concept', name: ASTHMA.name, category: ASTHMA.category },
      certainty_qualifier: 'possible',
    }),
    rule_id,
  })
  await events.allProcessedForEncounter(db, { patient_encounter_id })
  return record_id
}

async function diagnoseByNurse({ nurse, patient_id, patient_encounter_id }: Consultation) {
  const employment_id = nurse.health_worker.employee_id
  const { procedure_id } = await patient_procedures.ensureForWorkflowStep(db, {
    patient_id,
    patient_encounter_id,
    employment_id,
    procedure: { create_with_specific_snomed_concept_id: CONSULTATION.id },
  })
  const { record_id } = await diagnoses.insertOne(db, {
    patient_id,
    patient_encounter_id,
    patient_age_determination: 'adult',
    evidence_record_ids: [],
    diagnosis_node: diagnosisToEvaluation({
      snomed_concept: { atom: 'snomed_concept', name: ASTHMA.name, category: ASTHMA.category },
      certainty_qualifier: 'possible',
    }),
    author: { by_system: false, employment_id, procedure_id },
  })
  await events.allProcessedForEncounter(db, { patient_encounter_id })
  return record_id
}

function asthmaRow($: CheerioAPI) {
  return $('.record-row').filter((_index, row) => $(row).find('h3').text() === ASTHMA.name)
}

function asthmaRecords({ patient_id }: Consultation) {
  return patient_evaluations.findAll(db, { patient_id, specific_snomed_concept_id: ASTHMA.id })
}

describeParallel('/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/consultation/diagnoses', () => {
  beforeAll(waitUntilTestServerUp)
  beforeAll(() => events.initializeAllProcessedPubSub())
  afterAll(() => events.closeAllProcessedPubSub({ graceful: false }))
  afterAll(() => db.destroy())

  function save({ post }: Consultation, body: { certainty: DiagnosisCertainty; evidence_record_ids?: string[] }) {
    return post('diagnoses/save', { snomed_concept_id: ASTHMA.id, ...body })
  }

  itParallel('starts out without diagnoses', async () => {
    const { get } = await setupConsultation()
    const $ = await get('diagnoses')
    assert($('body').text().includes('No diagnoses yet'))
    assertEquals($('#add-diagnosis').text(), '+ Add')
  })

  itParallel('shows a diagnosis added with its evidence', async () => {
    const consultation = await setupConsultation()
    const { get, postClinicalFinding } = consultation
    const cough_id = await postClinicalFinding({ s_expression: COUGH, priority_level: null })
    await save(consultation, { certainty: 'probable', evidence_record_ids: [cough_id] })

    const $ = await get('diagnoses')
    const $row = asthmaRow($)
    assertEquals($row.length, 1)
    assertEquals($row.find('.certainty-pill').text(), 'Probable')
    assert($row.text().includes('Cough'))
    assert($row.text().includes('Added by you'))

    const $details = await get(`diagnoses/${exists($row.attr('href')).split('/').pop()}`)
    assertEquals($details('.record-panel h3').text(), 'Asthma')
    assert($details('.record-panel').text().includes('during Diagnostic assessment'))
    assertEquals($details('#diagnosis-evidence a').text(), 'Cough')
    assertEquals($details('#edit-diagnosis').text(), 'Edit')
  })

  itParallel('shows the certainty the system gave struck through once it is changed', async () => {
    const consultation = await setupConsultation()
    const { get, postClinicalFinding } = consultation
    const cough_id = await postClinicalFinding({ s_expression: COUGH, priority_level: null })
    const system_record_id = await diagnoseBySystem(consultation, [cough_id])

    const $before = await get('diagnoses')
    assert(asthmaRow($before).text().includes('From the system'))
    assertEquals(asthmaRow($before).find('s').length, 0)

    await save(consultation, { certainty: 'probable', evidence_record_ids: [cough_id] })

    const $after = await get('diagnoses')
    assertEquals(asthmaRow($after).find('s').text(), 'Possible')
    assertEquals(asthmaRow($after).find('span.certainty-pill').text(), 'Probable')
    assert(asthmaRow($after).text().includes('Changed by you'))

    const $details = await get(`diagnoses/${system_record_id}`)
    const changes = $details('#diagnosis-certainty li').map((_index, li) => $details(li).text()).toArray()
    assertEquals(changes.length, 2)
    const [first, second] = changes
    assert(first?.startsWith('PossibleSystem · '), first)
    assert(second?.startsWith('ProbableYou · '), second)
  })

  itParallel('removes every certainty the health worker gave, leaving that of the nurse', async () => {
    const consultation = await setupConsultation()
    const { get, post } = consultation
    const nurse_record_id = await diagnoseByNurse(consultation)
    await save(consultation, { certainty: 'probable' })
    await save(consultation, { certainty: 'definite' })
    assertEquals((await asthmaRecords(consultation)).length, 3)

    const current_id = exists(asthmaRow(await get('diagnoses')).attr('href')).split('/').pop()
    await post(`diagnoses/${current_id}/remove`)

    assertEquals((await asthmaRecords(consultation)).map(({ id }) => id), [nurse_record_id])
    const $row = asthmaRow(await get('diagnoses'))
    assertEquals($row.find('.certainty-pill').text(), 'Possible')
    assertEquals($row.find('s').length, 0)
  })

  itParallel('refuses to remove a diagnosis only made by the nurse or the system', async () => {
    const [by_nurse, by_system] = await Promise.all([setupConsultation(), setupConsultation()])
    const [nurse_record_id, system_record_id] = await Promise.all([diagnoseByNurse(by_nurse), diagnoseBySystem(by_system, [])])
    const responses = await Promise.all([
      by_nurse.postRaw(`diagnoses/${nurse_record_id}/remove`),
      by_system.postRaw(`diagnoses/${system_record_id}/remove`),
    ])
    await Promise.all(responses.map((response) => response.body?.cancel()))
    assertEquals(responses.map(({ status }) => status), [403, 403])
    assertEquals((await asthmaRecords(by_nurse)).map(({ id }) => id), [nurse_record_id])
    assertEquals((await asthmaRecords(by_system)).map(({ id }) => id), [system_record_id])
  })

  itParallel('makes no record when saved without changes', async () => {
    const consultation = await setupConsultation()
    const cough_id = await consultation.postClinicalFinding({ s_expression: COUGH, priority_level: null })
    await save(consultation, { certainty: 'probable', evidence_record_ids: [cough_id] })
    const saved = await asthmaRecords(consultation)
    await save(consultation, { certainty: 'probable', evidence_record_ids: [cough_id] })
    assertEquals((await asthmaRecords(consultation)).map(({ id }) => id), saved.map(({ id }) => id))
  })

  itParallel("refuses another patient's record as evidence", async () => {
    const [consultation, other] = await Promise.all([setupConsultation(), setupConsultation()])
    const cough_id = await other.postClinicalFinding({ s_expression: COUGH, priority_level: null })
    const response = await consultation.postRaw('diagnoses/save', {
      snomed_concept_id: ASTHMA.id,
      certainty: 'probable',
      evidence_record_ids: [cough_id],
    })
    await response.body?.cancel()
    assertEquals(response.status, 400)
    assertEquals(await asthmaRecords(consultation), [])
  })

  itParallel('keeps the diagnosis a health worker made over what a rule then finds', async () => {
    const consultation = await setupConsultation()
    const { encounter, shcp, patient_id, patient_encounter_id } = consultation
    await save(consultation, { certainty: 'improbable' })
    await events.allProcessedForEncounter(db, { patient_encounter_id })

    const { id: rule_id } = await db.selectFrom('system_diagnosis_rules').select('id').limit(1).executeTakeFirstOrThrow()
    const input = { patient_id, patient_encounter_id, patient_age_determination: 'adult' as const }
    const [result] = await system_diagnosis_rules.insertPositiveDiagnoses(db, input, [{
      id: rule_id,
      description: 'Diagnose asthma',
      due_to: parseExpressionExpectingAtom(COUGH, 'finding'),
      rule_effect: { type: 'system_diagnosis_rule', certainty: 'definite', snomed_concept: ASTHMA },
      matching_finding_ids: [],
    }])
    assertEquals(result?.result, 'already_present')

    const [diagnosis] = await diagnoses.getWithHistory(db, { encounter: encounter as never, health_worker_id: shcp.health_worker.id })
    assertEquals(diagnosis?.certainty, 'improbable')
  })
})
