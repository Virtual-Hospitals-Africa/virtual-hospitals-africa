import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { addTestEmployee } from '../_helpers/employees.ts'
import { createTestOrganization } from '../_helpers/organizations.ts'
import { message_threads } from '../../db/models/message_threads.ts'
import { messages } from '../../db/models/messages.ts'
import { health_workers } from '../../db/models/health_workers.ts'
import { messageContentsFromText } from '../../shared/message_contents.ts'

async function setup() {
  const { id: organization_id } = await createTestOrganization(db)
  // Sequential: employees added in parallel collide on unique_organization_seniority_order
  const sender = await addTestEmployee(db, { organization_id, role: 'nurse' })
  const recipient = await addTestEmployee(db, { organization_id, role: 'doctor' })
  const outsider = await addTestEmployee(db, { organization_id, role: 'doctor' })
  const { thread_id, recipient_participant_ids } = await message_threads.create(db, {
    sender: { table_name: 'employment', row_id: sender.employee_id },
    recipients: [{ table_name: 'employment', row_id: recipient.employee_id }],
    subject: { manual_priority: 'Urgent' },
    initial_message: { contents: messageContentsFromText('We are low on gloves'), body_text: 'We are low on gloves' },
  })
  const [recipient_participant_id] = recipient_participant_ids
  assert(recipient_participant_id)

  async function inboxOf(employee: { id: string }, opts: { archived?: boolean } = {}) {
    const health_worker = await health_workers.getEmployed(db, { health_worker_id: employee.id })
    return (await message_threads.getForHealthWorker(db, health_worker, opts)).find(({ id }) => id === thread_id)
  }
  const opts = (employee: { employee_id: string }) => ({ thread_ids: [thread_id], employee_ids: [employee.employee_id] })

  return { thread_id, sender, recipient, outsider, recipient_participant_id, inboxOf, opts }
}

describeParallel('db/models/message_threads.ts inbox actions', () => {
  afterAll(() => db.destroy())

  itParallel('archiving hides the thread from your inbox only, until someone writes in it again', async () => {
    const { thread_id, sender, recipient, recipient_participant_id, inboxOf, opts } = await setup()
    await message_threads.archive(db, opts(sender))
    assertEquals(await inboxOf(sender), undefined)
    assert(await inboxOf(sender, { archived: true }), 'listed among what the sender archived')
    assert(await inboxOf(recipient), 'the recipient still has the thread')
    assertEquals(await inboxOf(recipient, { archived: true }), undefined)

    await messages.send(db, {
      thread_id,
      sender_participant_id: recipient_participant_id,
      contents: messageContentsFromText('Ordered more'),
      body_text: 'Ordered more',
    })
    const back = await inboxOf(sender)
    assertEquals(back?.most_recent_message.body_text, 'Ordered more')
  })

  itParallel('moves an archived thread back to your inbox', async () => {
    const { sender, inboxOf, opts } = await setup()
    await message_threads.archive(db, opts(sender))
    await message_threads.unarchive(db, opts(sender))
    assert(await inboxOf(sender), 'back in the inbox')
    assertEquals(await inboxOf(sender, { archived: true }), undefined)
  })

  itParallel('marks a thread read, and unread again', async () => {
    const { recipient, inboxOf, opts } = await setup()
    assertEquals((await inboxOf(recipient))?.most_recent_message.read_by_me_at, null)

    await message_threads.markRead(db, opts(recipient))
    assert((await inboxOf(recipient))?.most_recent_message.read_by_me_at, 'read once marked read')
    // Marking it read again changes nothing
    await message_threads.markRead(db, opts(recipient))

    await message_threads.markUnread(db, opts(recipient))
    assertEquals((await inboxOf(recipient))?.most_recent_message.read_by_me_at, null)
  })

  itParallel('counts your own message as read, and lets you mark the thread unread all the same', async () => {
    const { sender, inboxOf, opts } = await setup()
    assert((await inboxOf(sender))?.most_recent_message.read_by_me_at, 'read by the one who sent it')

    await message_threads.markUnread(db, opts(sender))
    assertEquals((await inboxOf(sender))?.most_recent_message.read_by_me_at, null)
  })

  itParallel('counts every unread message, at the highest priority of the conversations they are in', async () => {
    const { thread_id, sender, recipient, opts } = await setup()
    const unread = () => message_threads.unreadSummary(db, { employee_ids: [recipient.employee_id] })
    assertEquals(await unread(), { unread_count: 1, highest_priority: 'Urgent' })
    // The sender has read their own
    assertEquals(await message_threads.unreadSummary(db, { employee_ids: [sender.employee_id] }), { unread_count: 0, highest_priority: null })

    const { id: sender_participant_id } = await db.selectFrom('message_thread_participants')
      .where('thread_id', '=', thread_id)
      .where('row_id', '=', sender.employee_id)
      .select('id')
      .executeTakeFirstOrThrow()
    const body_text = 'And masks'
    await messages.send(db, { thread_id, sender_participant_id, contents: messageContentsFromText(body_text), body_text })
    assertEquals(await unread(), { unread_count: 2, highest_priority: 'Urgent' })

    const emergency = await message_threads.create(db, {
      sender: { table_name: 'employment', row_id: sender.employee_id },
      recipients: [{ table_name: 'employment', row_id: recipient.employee_id }],
      subject: { manual_priority: 'Emergency' },
      initial_message: { contents: messageContentsFromText('Power is out'), body_text: 'Power is out' },
    })
    assertEquals(await unread(), { unread_count: 3, highest_priority: 'Emergency' })

    await message_threads.markRead(db, { ...opts(recipient), thread_ids: [emergency.thread_id] })
    assertEquals(await unread(), { unread_count: 2, highest_priority: 'Urgent' })

    // Marked unread, only its latest message is
    await message_threads.markRead(db, opts(recipient))
    assertEquals(await unread(), { unread_count: 0, highest_priority: null })
    await message_threads.markUnread(db, opts(recipient))
    assertEquals(await unread(), { unread_count: 1, highest_priority: 'Urgent' })

    await message_threads.archive(db, opts(recipient))
    assertEquals(await unread(), { unread_count: 0, highest_priority: null })
  })

  itParallel("does nothing to a thread you aren't in", async () => {
    const { recipient, outsider, inboxOf, opts } = await setup()
    await message_threads.archive(db, { ...opts(recipient), employee_ids: [outsider.employee_id] })
    await message_threads.markRead(db, { ...opts(recipient), employee_ids: [outsider.employee_id] })
    const thread = await inboxOf(recipient)
    assert(thread, 'still in the inbox')
    assertEquals(thread.most_recent_message.read_by_me_at, null)
  })
})
