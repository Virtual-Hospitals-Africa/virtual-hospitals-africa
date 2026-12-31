import { afterAll, beforeAll, describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { Client } from 'pg'
import db, { opts } from '../../db/db.ts'
import { addTestEmployee } from '../_helpers/employees.ts'
import { createTestOrganization } from '../_helpers/organizations.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from '../_helpers/workflows.ts'
import { triageOn } from '../_helpers/triage.ts'
import { message_threads } from '../../db/models/message_threads.ts'
import { messages } from '../../db/models/messages.ts'
import { patient_encounters } from '../../db/models/patient_encounters.ts'
import { markFindingEnteredInError } from '../../db/models/patient_records_base.ts'
import { messageContentsFromText } from '../../shared/message_contents.ts'

type Heard = { channel: string; payload: Record<string, unknown> }

// What the database announces for live messaging, as the app's listener hears it
describe('messaging notices', { sanitizeResources: false, sanitizeOps: false }, () => {
  const listener = new Client(opts!)
  let heard: Heard[] = []

  beforeAll(async () => {
    await listener.connect()
    for (const channel of ['message_reads_changed', 'patient_threads_changed']) await listener.query(`LISTEN ${channel}`)
    listener.on('notification', ({ channel, payload }) => heard.push({ channel, payload: JSON.parse(payload!) }))
  })

  afterAll(async () => {
    await listener.end()
    await db.destroy()
  })

  // Notices arrive a moment after their transaction commits, so those from before have that moment to arrive first
  const settle = () => new Promise((resolve) => setTimeout(resolve, 200))

  // Other tests may be writing too, so only what's announced on the channel to these employments counts
  async function heardDuring(channel: string, employment_ids: string[], action: () => Promise<unknown>): Promise<Heard[]> {
    await settle()
    heard = []
    await action()
    await settle()
    return heard.filter((notice) => notice.channel === channel && (notice.payload.employment_ids as string[]).some((id) => employment_ids.includes(id)))
  }

  async function startThread(subject: { patient_id: string } | { manual_priority: 'Urgent' }) {
    const { id: organization_id } = await createTestOrganization(db)
    const sender = await addTestEmployee(db, { role: 'nurse', organization_id })
    const recipient = await addTestEmployee(db, { role: 'doctor', organization_id })
    const thread = await message_threads.create(db, {
      sender: { table_name: 'employment', row_id: sender.employee_id },
      recipients: [{ table_name: 'employment', row_id: recipient.employee_id }],
      subject,
      initial_message: { contents: messageContentsFromText('Hello'), body_text: 'Hello' },
    })
    return { ...thread, sender, recipient, organization_id }
  }

  it('announces once to a reader when they read a thread or mark it unread, and to no one else', async () => {
    const { thread_id, sender_participant_id, recipient, sender } = await startThread({ manual_priority: 'Urgent' })
    for (const text of ['Two', 'Three']) {
      await messages.send(db, { thread_id, sender_participant_id, contents: messageContentsFromText(text), body_text: text })
    }
    const mine = { thread_ids: [thread_id], employee_ids: [recipient.employee_id] }

    const reading = await heardDuring('message_reads_changed', [recipient.employee_id, sender.employee_id], () => message_threads.markRead(db, mine))
    assertEquals(reading, [{ channel: 'message_reads_changed', payload: { thread_id, employment_ids: [recipient.employee_id] } }])

    const unreading = await heardDuring('message_reads_changed', [recipient.employee_id, sender.employee_id], () => message_threads.markUnread(db, mine))
    assertEquals(unreading, [{ channel: 'message_reads_changed', payload: { thread_id, employment_ids: [recipient.employee_id] } }])
  })

  it('records a read once when two pages mark the same thread read at the same moment', async () => {
    const { thread_id, recipient, initial_message_id } = await startThread({ manual_priority: 'Urgent' })
    const mine = { thread_ids: [thread_id], employee_ids: [recipient.employee_id] }
    await Promise.all([1, 2, 3, 4].map(() => db.transaction().execute((trx) => message_threads.markRead(trx, mine))))

    const reads = await db.selectFrom('message_reads').where('message_id', '=', initial_message_id).select('participant_id').execute()
    assertEquals(reads.length, 2, 'one for the sender, one for the recipient')
  })

  it("tells those in a patient's threads when the patient's priority may change, and stays quiet for other patients", async () => {
    const { organization_id } = await startThread({ manual_priority: 'Urgent' })
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
    const { sender, recipient } = await startThread({ patient_id: encounter.patient_id })
    const in_thread = [sender.employee_id, recipient.employee_id]
    // Each transaction that changes something announces once, and the same thing: which patient, and to whom
    async function assertAnnouncedDuring(action: () => Promise<unknown>) {
      const notices = await heardDuring('patient_threads_changed', in_thread, action)
      assert(notices.length, 'announced')
      for (const { payload } of notices) {
        assertEquals(payload.patient_id, encounter.patient_id)
        assertEquals([...payload.employment_ids as string[]].sort(), [...in_thread].sort())
      }
    }

    let emergency: Awaited<ReturnType<typeof triageOn>> | undefined
    await assertAnnouncedDuring(async () =>
      emergency = await triageOn(db, encounter, 'Emergency', '(clinical_finding (snomed_concept "Muscle weakness" "finding"))')
    )
    await assertAnnouncedDuring(() =>
      markFindingEnteredInError(db, {
        patient_id: encounter.patient_id,
        patient_encounter_id: encounter.patient_encounter_id,
        employment_id: encounter.employee.employee_id,
        ...emergency!,
      })
    )
    await assertAnnouncedDuring(() => patient_encounters.close(db, { patient_encounter_id: encounter.patient_encounter_id }))

    // A patient no thread is about tells no one
    const other = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
    await settle()
    heard = []
    await triageOn(db, other, 'Urgent', '(clinical_finding (snomed_concept "Bite - wound" "disorder"))')
    await settle()
    assertEquals(heard.filter(({ payload }) => payload.patient_id === other.patient_id), [])
  })
})
