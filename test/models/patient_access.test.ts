import { afterAll } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { patient_access } from '../../db/models/patient_access.ts'
import { message_threads } from '../../db/models/message_threads.ts'
import { messageContentsFromText } from '../../shared/message_contents.ts'
import { addTestEmployee } from '../_helpers/employees.ts'
import { createTestOrganization } from '../_helpers/organizations.ts'
import { insertRegistrationWithEmployeeForTest } from '../_helpers/workflows.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'

describeParallel('db/models/patient_access.ts', () => {
  afterAll(() => db.destroy())

  async function setup() {
    const organization_id = (await createTestOrganization(db)).id
    // Sequential: employees added in parallel collide on unique_organization_seniority_order
    const on_encounter = await addTestEmployee(db, { organization_id, role: 'receptionist' })
    const sender = await addTestEmployee(db, { organization_id, role: 'doctor' })
    const recipient = await addTestEmployee(db, { organization_id, role: 'doctor' })
    const stranger = await addTestEmployee(db, { organization_id, role: 'nurse' })
    const { patient_id } = await insertRegistrationWithEmployeeForTest(db, organization_id, {
      employment_id: on_encounter.employee_id,
    })
    const { patient_id: other_patient_id } = await insertRegistrationWithEmployeeForTest(db, organization_id, {
      employment_id: stranger.employee_id,
    })
    await message_threads.create(db, {
      sender: { table_name: 'employment', row_id: sender.employee_id },
      recipients: [{ table_name: 'employment', row_id: recipient.employee_id }],
      subject: { patient_id },
      initial_message: { contents: messageContentsFromText('Second opinion?'), body_text: 'Second opinion?' },
    })
    return { patient_id, other_patient_id, on_encounter, sender, recipient, stranger }
  }

  itParallel("grants access to an employee on one of the patient's encounters", async () => {
    const { patient_id, on_encounter } = await setup()
    const opts = { employment_id: on_encounter.employee_id, patient_id }
    assertEquals(await patient_access.sources(db, opts), ['on_encounter'])
    assertEquals(await patient_access.hasAccess(db, opts), true)
  })

  itParallel('grants access to the sender and recipients of a thread about the patient', async () => {
    const { patient_id, sender, recipient } = await setup()
    for (const employee of [sender, recipient]) {
      const opts = { employment_id: employee.employee_id, patient_id }
      assertEquals(await patient_access.sources(db, opts), ['in_thread'])
      assertEquals(await patient_access.hasAccess(db, opts), true)
    }
  })

  itParallel('denies access to an employee with no connection to the patient', async () => {
    const { patient_id, stranger } = await setup()
    const opts = { employment_id: stranger.employee_id, patient_id }
    assertEquals(await patient_access.sources(db, opts), [])
    assertEquals(await patient_access.hasAccess(db, opts), false)
  })

  itParallel('does not carry access over to another patient', async () => {
    const { other_patient_id, on_encounter, sender, recipient } = await setup()
    for (const employee of [on_encounter, sender, recipient]) {
      assertEquals(
        await patient_access.hasAccess(db, { employment_id: employee.employee_id, patient_id: other_patient_id }),
        false,
      )
    }
  })
})
