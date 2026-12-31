import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assertRejects } from 'std/assert/assert_rejects.ts'
import { HttpError } from 'fresh'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { addTestEmployee } from 'test/_helpers/employees.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { markAltered } from '../../db/models/patient_records_base.ts'
import { assertSenderMayWrite, linkedRecords } from '../../backend/message_contents.ts'
import type { LinkedRecord } from '../../shared/message_contents.ts'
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
    patient_id,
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

// Shown with the record itself, for its details, by whoever recorded it: here, the reader
function assertShown(linked: LinkedRecord | undefined, expected: { label: string; invalid_reason: string | null }) {
  assert(linked?.visible && linked.record)
  const { label, invalid_reason, record } = linked
  assertEquals({ label, invalid_reason }, expected)
  assertEquals(record.displays.full, expected.label)
  assert(record.provider.is_me)
}

describeParallel('backend/message_contents.ts', () => {
  afterAll(() => db.destroy())

  itParallel('shows a reader with access the record as it stands', async () => {
    const { finding_id, contents_of_messages, employee } = await setup()
    const records = await linkedRecords(db, { contents_of_messages, employment_id: employee.employee_id, health_worker_id: employee.health_worker_id })
    assertShown(records[finding_id], { label: 'Muscle weakness', invalid_reason: null })
  })

  itParallel('says when the record has since been altered', async () => {
    const { finding_id, contents_of_messages, employee, altered } = await setup()
    await altered()
    const records = await linkedRecords(db, { contents_of_messages, employment_id: employee.employee_id, health_worker_id: employee.health_worker_id })
    assertShown(records[finding_id], { label: 'Muscle weakness', invalid_reason: 'ALTERED' })
  })

  itParallel('gives a reader with no access to the patient nothing of the record', async () => {
    const { finding_id, contents_of_messages, stranger } = await setup()
    const records = await linkedRecords(db, { contents_of_messages, employment_id: stranger.employee_id, health_worker_id: stranger.id })
    assertEquals(records[finding_id], { visible: false })
  })

  async function assertRefused(status: number, check: Promise<void>) {
    const error = await assertRejects(() => check, HttpError)
    assertEquals(error.status, status)
  }

  itParallel("lets someone on the patient's encounter link the patient's findings", async () => {
    const { patient_id, contents_of_messages: [contents], employee } = await setup()
    await assertSenderMayWrite(db, { contents, patient_id, employment_id: employee.employee_id })
  })

  itParallel('refuses someone with no access to the patient, even with no links', async () => {
    const { patient_id, stranger } = await setup()
    await assertRefused(403, assertSenderMayWrite(db, { contents: ['Hello'], patient_id, employment_id: stranger.employee_id }))
  })

  itParallel("refuses a link to another patient's finding", async () => {
    const { patient_id, employee } = await setup()
    const other = await setup()
    await assertRefused(400, assertSenderMayWrite(db, { contents: other.contents_of_messages[0], patient_id, employment_id: employee.employee_id }))
  })

  itParallel('refuses a link to a record that does not exist', async () => {
    const { patient_id, employee } = await setup()
    const contents = [{ type: 'patient_record_link' as const, id: crypto.randomUUID() }]
    await assertRefused(400, assertSenderMayWrite(db, { contents, patient_id, employment_id: employee.employee_id }))
  })

  itParallel('refuses links in a thread about no patient, and allows plain text there', async () => {
    const { contents_of_messages: [contents], employee } = await setup()
    await assertRefused(400, assertSenderMayWrite(db, { contents, patient_id: null, employment_id: employee.employee_id }))
    await assertSenderMayWrite(db, { contents: ['We are low on gloves'], patient_id: null, employment_id: employee.employee_id })
  })

  itParallel('allows a link to a finding since altered, which shows as such', async () => {
    const { patient_id, contents_of_messages: [contents], employee, altered } = await setup()
    await altered()
    await assertSenderMayWrite(db, { contents, patient_id, employment_id: employee.employee_id })
  })
})
