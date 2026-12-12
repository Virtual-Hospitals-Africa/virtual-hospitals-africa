import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { rules_with_evidence } from '../../db/models/rules_with_evidence.ts'
import { markEnteredInError, markSuperseded } from '../../db/models/patient_records_base.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'

/*
  Rules read the patient's tags through patient_record_satisfying_due_tos.baseQuery: a tag counts
  while its record is still valid and not retired by a still-valid marker. OBSOLETE (a No since
  contradicted) retires the record for every history; RESOLVED (a Yes since resolved) only for
  `active`. Markers are inserted directly here; who writes them is tested elsewhere.
*/

const JAUNDICE = '(snomed_concept "Jaundice" "finding")'
const JAUNDICE_ACTIVE = `(active (condition ${JAUNDICE}))`
const JAUNDICE_THIS_ENCOUNTER = `(finding (snomed_concept "Clinical finding" "finding") ${JAUNDICE})`
const NO_COUGH = '(no (finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Cough" "finding")))'

async function setup() {
  const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
  const common = {
    patient_id,
    patient_encounter_id,
    patient_encounter_employee_id: employee.patient_encounter_employee_id,
    employment_id: employee.employee_id,
    patient_age_determination: 'adult' as const,
    procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id },
  }

  async function record(finding: string) {
    const inserted = await patient_findings.insertMany(db, { ...common, findings: [finding] })
    const [one] = inserted.findings
    assert(one)
    return { id: one.id, procedure_id: inserted.procedure_id }
  }

  async function mark(record: { id: string; procedure_id: string }, marker: 'RESOLVED' | 'OBSOLETE') {
    const [marker_id] = await markSuperseded(db, {
      patient_id,
      patient_encounter_id,
      author: { by_system: false, employment_id: employee.employee_id, procedure_id: record.procedure_id },
      marker,
      superseded: [{ record_id: record.id }],
    })
    assert(marker_id)
    return marker_id
  }

  function enteredInError(record_id: string, procedure_id: string) {
    return markEnteredInError(db, { patient_id, patient_encounter_id, employment_id: employee.employee_id, procedure_id, altered_record_ids: [record_id] })
  }

  // The due_tos the rules read `record_id` as satisfying, among `due_to_s_expressions`
  async function evidenceOf(record_id: string, due_to_s_expressions: string[]) {
    const due_tos = await db.selectFrom('due_to').where('s_expression', 'in', due_to_s_expressions).select('id').execute()
    assertEquals(due_tos.length, due_to_s_expressions.length, `expected seeded due_tos ${due_to_s_expressions.join(', ')}`)
    const rules = await rules_with_evidence.findAll(db, {
      patient_id,
      patient_encounter_id,
      patient_age_determination: 'adult',
      due_to_ids: due_tos.map(({ id }) => id),
    })
    return new Set(
      rules.flatMap((rule) => rule.evidence)
        .filter((e) => e.patient_record_id === record_id && due_to_s_expressions.includes(e.s_expression))
        .map((e) => e.s_expression),
    )
  }

  return { record, mark, enteredInError, evidenceOf }
}

describeParallel('the tags rules read as evidence', () => {
  afterAll(() => db.destroy())

  itParallel('a tag counts as evidence while its record is still valid', async () => {
    const s = await setup()
    const jaundice = await s.record(`(clinical_finding ${JAUNDICE})`)
    assertEquals(await s.evidenceOf(jaundice.id, [JAUNDICE_ACTIVE, JAUNDICE_THIS_ENCOUNTER]), new Set([JAUNDICE_ACTIVE, JAUNDICE_THIS_ENCOUNTER]))
  })

  itParallel('a tag on a record entered in error is not evidence', async () => {
    const s = await setup()
    const jaundice = await s.record(`(clinical_finding ${JAUNDICE})`)
    await s.enteredInError(jaundice.id, jaundice.procedure_id)
    assertEquals(await s.evidenceOf(jaundice.id, [JAUNDICE_ACTIVE, JAUNDICE_THIS_ENCOUNTER]), new Set())
  })

  itParallel('a RESOLVED Yes is evidence for this encounter but not for an active condition', async () => {
    const s = await setup()
    const jaundice = await s.record(`(clinical_finding ${JAUNDICE})`)
    await s.mark(jaundice, 'RESOLVED')
    assertEquals(await s.evidenceOf(jaundice.id, [JAUNDICE_ACTIVE, JAUNDICE_THIS_ENCOUNTER]), new Set([JAUNDICE_THIS_ENCOUNTER]))
  })

  itParallel('an OBSOLETE No is evidence for nothing', async () => {
    const s = await setup()
    const no_cough = await s.record(NO_COUGH.replace('(finding (snomed_concept "Clinical finding" "finding")', '(clinical_finding'))
    assertEquals(await s.evidenceOf(no_cough.id, [NO_COUGH]), new Set([NO_COUGH]))
    await s.mark(no_cough, 'OBSOLETE')
    assertEquals(await s.evidenceOf(no_cough.id, [NO_COUGH]), new Set())
  })

  itParallel('a marker entered in error no longer retires the record', async () => {
    const s = await setup()
    const jaundice = await s.record(`(clinical_finding ${JAUNDICE})`)
    const marker_id = await s.mark(jaundice, 'RESOLVED')
    await s.enteredInError(marker_id, jaundice.procedure_id)
    assertEquals(await s.evidenceOf(jaundice.id, [JAUNDICE_ACTIVE]), new Set([JAUNDICE_ACTIVE]))
  })
})
