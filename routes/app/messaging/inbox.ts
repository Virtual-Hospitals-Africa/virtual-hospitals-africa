import { z } from 'zod'
import { LoggedInHealthWorkerContext } from '../../../types.ts'
import { postHandler } from '../../../backend/postHandler.ts'
import { message_threads } from '../../../db/models/message_threads.ts'
import { assertOr400 } from '../../../util/assertOr.ts'
import { json } from '../../../util/responses.ts'

// What the inbox's buttons do to the threads selected in it, for the viewer only
const InboxActionSchema = z.object({
  action: z.enum(['archive', 'unarchive', 'mark_read', 'mark_unread']),
  thread_ids: z.array(z.string().uuid()).min(1),
})

const ACTIONS = {
  archive: message_threads.archive,
  unarchive: message_threads.unarchive,
  mark_read: message_threads.markRead,
  mark_unread: message_threads.markUnread,
}

export const handler = postHandler(
  InboxActionSchema,
  async (ctx: LoggedInHealthWorkerContext, { action, thread_ids }) => {
    const employee_ids = ctx.state.health_worker.organizations.map((e) => e.employment_id)
    assertOr400(employee_ids.length, 'Must complete onboarding first')
    await ACTIONS[action](ctx.state.trx, { thread_ids, employee_ids })
    // For the Messaging link's bubble
    return json({ success: true, unread_count: await message_threads.countUnread(ctx.state.trx, { employee_ids }) })
  },
)
