import { z, ZodObject, ZodTypeAny } from 'zod'
import { RenderedMessageDraft } from '../../../../../../types.ts'
import { message_drafts } from '../../../../../../db/models/message_drafts.ts'
import { message_targets } from '../../../../../../db/models/message_targets.ts'
import { getRequiredUUIDParam } from '../../../../../../util/getParam.ts'
import { postHandler } from '../../../../../../backend/postHandler.ts'
import MessageDraft from '../../../../../../components/messaging/Draft.tsx'
import { HealthWorkerHomePage } from '../../../../_middleware.tsx'
import { MessageTargetType } from '../../../../../../db.d.ts'
import { parseRequest } from '../../../../../../backend/parseForm.ts'
import { OrganizationContext } from '../../../../../../types.ts'
import { message_threads } from '../../../../../../db/models/message_threads.ts'
import { assertOr400 } from '../../../../../../util/assertOr.ts'
import redirect from '../../../../../../util/redirect.ts'

const MessageTargetSchema = z.record(z.string(), z.literal(true)).transform(
  (value) => Object.keys(value),
).optional()

const MessageTargetsSchema = z.object({
  organization: MessageTargetSchema,
  employee: MessageTargetSchema,
  role: MessageTargetSchema,
  organization_category: MessageTargetSchema,
  locality: MessageTargetSchema,
  administrative_area_level_1: MessageTargetSchema,
  administrative_area_level_2: MessageTargetSchema,
}) satisfies ZodObject<
  {
    [t in MessageTargetType]: ZodTypeAny
  }
>

const MessageDraftSchema = z.object({
  body: z.string(),
  priority: z.enum([
    'Non-urgent',
    'Urgent',
    'Very urgent',
    'Emergency',
  ]),
  action: z.enum([
    'save_draft',
    'send_message',
  ]),
  // Absent when no recipients have been picked yet
  targets: MessageTargetsSchema.default({}),
})

const PartialMessageDraftSchema = MessageDraftSchema.partial()

export const handler = postHandler(
  MessageDraftSchema,
  async (ctx: OrganizationContext, form_values) => {
    const message_draft_id = getRequiredUUIDParam(ctx, 'message_draft_id')
    const employment_id = ctx.state.organization_employment.employment_id

    if (form_values.action === 'save_draft') {
      await message_drafts.save(
        ctx.state.trx,
        {
          ...form_values,
          message_draft_id,
          employment_id,
        },
      )
      return redirect(ctx.url.pathname)
    }

    // Only messages to individual health workers can be sent for now
    const { employee: employee_ids = [], ...group_targets } = form_values.targets
    assertOr400(
      Object.values(group_targets).every((ids) => !ids?.length),
      'Messages can only be sent to individual recipients for now',
    )
    const recipient_ids = employee_ids.filter((id) => id !== employment_id)
    assertOr400(recipient_ids.length, 'Please choose at least one recipient')
    assertOr400(form_values.body.trim(), 'Please write a message')

    const { thread_id } = await message_threads.create(ctx.state.trx, {
      sender: { table_name: 'employment', row_id: employment_id },
      recipients: recipient_ids.map((row_id) => ({ table_name: 'employment', row_id })),
      subject: { manual_priority: form_values.priority },
      initial_message: { body: form_values.body },
    })
    await message_drafts.removeById(ctx.state.trx, message_draft_id)

    return redirect(`/app/messaging/threads/${thread_id}`)
  },
)

async function draftFromFormValues(
  ctx: OrganizationContext,
): Promise<RenderedMessageDraft> {
  const form_values = await parseRequest(
    ctx.req,
    PartialMessageDraftSchema.parse,
  )
  const targets = await message_targets.getMany(
    ctx.state.trx,
    form_values.targets ?? {},
  )
  return {
    id: getRequiredUUIDParam(ctx, 'message_draft_id'),
    employment_id: ctx.state.organization_employment.employment_id,
    body: form_values.body ?? '',
    priority: form_values.priority ?? 'Non-urgent',
    targets,
    created_at: new Date(),
    updated_at: new Date(),
  }
}

export default HealthWorkerHomePage(
  'Draft Message',
  async function DraftPage(
    ctx: OrganizationContext,
  ) {
    const message_draft_id = getRequiredUUIDParam(ctx, 'message_draft_id')

    // Try to load existing draft
    const draft = (await message_drafts.findById(ctx.state.trx, {
      draft_id: message_draft_id,
    })) || (
      await draftFromFormValues(ctx)
    )

    return <MessageDraft draft={draft} />
  },
)
