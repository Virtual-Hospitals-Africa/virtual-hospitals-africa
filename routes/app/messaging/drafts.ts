import { z } from 'zod'
import { LoggedInHealthWorkerContext } from '../../../types.ts'
import { postHandler } from '../../../backend/postHandler.ts'
import { message_drafts } from '../../../db/models/message_drafts.ts'
import { assertOr400 } from '../../../util/assertOr.ts'
import { json } from '../../../util/responses.ts'

// Deletes the drafts selected in the Drafts tab, of the viewer's own only
export const handler = postHandler(
  z.object({
    action: z.literal('delete'),
    draft_ids: z.array(z.string().uuid()).min(1),
  }),
  async (ctx: LoggedInHealthWorkerContext, { draft_ids }) => {
    const employee_ids = ctx.state.health_worker.organizations.map((e) => e.employment_id)
    assertOr400(employee_ids.length, 'Must complete onboarding first')
    await message_drafts.remove(ctx.state.trx, { draft_ids, employee_ids })
    return json({ success: true })
  },
)
