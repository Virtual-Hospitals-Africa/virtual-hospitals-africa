import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { markAltered, markEnteredInError } from '../../db/models/patient_records_base.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'

const JAUNDICE = '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Jaundice" "finding"))'

async function recordJaundice() {
  const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
  const inserted = await patient_findings.insertMany(db, {
    patient_id,
    patient_encounter_id,
    patient_encounter_employee_id: employee.patient_encounter_employee_id,
    employment_id: employee.employee_id,
    patient_age_determination: 'adult',
    procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id },
    findings: [JAUNDICE],
  })
  const [finding] = inserted.findings
  assert(finding)
  const mark_opts = {
    patient_id,
    patient_encounter_id,
    employment_id: employee.employee_id,
    procedure_id: inserted.procedure_id,
    altered_record_ids: [finding.id],
  }
  return { finding_id: finding.id, mark_opts }
}

describeParallel('db/models/patient_findings.ts invalid_reason', () => {
  afterAll(() => db.destroy())

  itParallel('is null while the finding is still valid', async () => {
    const { finding_id } = await recordJaundice()
    const finding = await patient_findings.getById(db, finding_id, { include_invalid: true })
    assertEquals(finding.invalid_reason, null)
  })

  itParallel('is ENTERED_IN_ERROR once the finding is marked entered in error', async () => {
    const { finding_id, mark_opts } = await recordJaundice()
    await markEnteredInError(db, mark_opts)
    const finding = await patient_findings.getById(db, finding_id, { include_invalid: true })
    assertEquals(finding.invalid_reason, 'ENTERED_IN_ERROR')
  })

  itParallel('is ALTERED once the finding is marked altered', async () => {
    const { finding_id, mark_opts } = await recordJaundice()
    await markAltered(db, mark_opts)
    const finding = await patient_findings.getById(db, finding_id, { include_invalid: true })
    assertEquals(finding.invalid_reason, 'ALTERED')
  })

  itParallel('an invalid finding is not found without include_invalid', async () => {
    const { finding_id, mark_opts } = await recordJaundice()
    await markEnteredInError(db, mark_opts)
    assertEquals(await patient_findings.getByIdOptional(db, finding_id), null)
  })
})
