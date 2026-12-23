import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { addTestEmployee } from 'test/_helpers/employees.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { markAltered } from '../../db/models/patient_records_base.ts'
import { linkedRecords } from '../../backend/message_contents.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'

async function setup() {
  const { employee, patient_id, patient_encounter_id, organization } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
  const inserted = await patient_findings.insertMany(db, {
    patient_id,
    patient_encounter_id,
    patient_encounter_employee_id: employee.patient_encounter_employee_id,
    employment_id: employee.employee_id,
    patient_age_determination: 'adult',
    procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id },
    findings: ['(clinical_finding (snomed_concept "Muscle weakness" "finding"))'],
  })
  const [finding] = inserted.findings
  assert(finding)
  const stranger = await addTestEmployee(db, { role: 'doctor', organization_id: organization.id })
  return {
    finding_id: finding.id,
    contents_of_messages: [['See ', { type: 'patient_record_link' as const, id: finding.id }]],
    employee,
    stranger,
    altered: () =>
      markAltered(db, {
        patient_id,
        patient_encounter_id,
        employment_id: employee.employee_id,
        procedure_id: inserted.procedure_id,
        altered_record_ids: [finding.id],
      }),
  }
}

describeParallel('backend/message_contents.ts linkedRecords', () => {
  afterAll(() => db.destroy())

  itParallel('shows a reader with access the record as it stands', async () => {
    const { finding_id, contents_of_messages, employee } = await setup()
    const records = await linkedRecords(db, { contents_of_messages, employment_id: employee.employee_id })
    assertEquals(records[finding_id], { visible: true, label: 'Muscle weakness', invalid_reason: null })
  })

  itParallel('says when the record has since been altered', async () => {
    const { finding_id, contents_of_messages, employee, altered } = await setup()
    await altered()
    const records = await linkedRecords(db, { contents_of_messages, employment_id: employee.employee_id })
    assertEquals(records[finding_id], { visible: true, label: 'Muscle weakness', invalid_reason: 'ALTERED' })
  })

  itParallel('gives a reader with no access to the patient nothing of the record', async () => {
    const { finding_id, contents_of_messages, stranger } = await setup()
    const records = await linkedRecords(db, { contents_of_messages, employment_id: stranger.employee_id })
    assertEquals(records[finding_id], { visible: false })
  })
})
