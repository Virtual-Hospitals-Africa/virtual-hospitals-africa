import { z, ZodTypeAny } from 'zod'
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
import { assertOr400, assertOr404 } from '../../../../../../util/assertOr.ts'
import redirect from '../../../../../../util/redirect.ts'
import { MessageTargetCategory } from '../../../../../../shared/message_targets.ts'
import { drawerMentionOptions, patientDrawerProps } from '../../../../../../backend/patient_drawer.ts'
import { PatientDrawerV4 } from '../../../../../../islands/Drawer.tsx'
import { parseMessageBody } from '../../../../../../backend/message_body.ts'
import { assertSenderMayWrite } from '../../../../../../backend/message_contents.ts'
import { messageBodyFromMention, messageBodyFromText } from '../../../../../../shared/message_body.ts'

// Each targets row submits the targets selected in it, as a list of rendered targets
const SelectedTargetsSchema = z.array(z.object({
  target_type: z.enum(
    [
      'organization',
      'employee',
      'role',
      'organization_category',
      'locality',
      'administrative_area_level_1',
      'administrative_area_level_2',
    ] satisfies MessageTargetType[],
  ),
  id: z.string(),
})).default([])

// The ids of the selected targets, by target type
const MessageTargetsSchema = z.object(
  {
    regions: SelectedTargetsSchema,
    organizations: SelectedTargetsSchema,
    health_workers: SelectedTargetsSchema,
    // Links to a new draft name its recipients as targets.employee.<id>=true
    employee: z.record(z.string().uuid(), z.literal(true)).default({}),
  } satisfies { [c in MessageTargetCategory | 'employee']: ZodTypeAny },
).transform(({ employee, ...by_category }) => {
  const targets: { [t in MessageTargetType]?: string[] } = { employee: Object.keys(employee) }
  for (const { target_type, id } of Object.values(by_category).flat()) {
    targets[target_type] = [...targets[target_type] ?? [], id]
  }
  return targets
})

const MessageDraftSchema = z.object({
  // The editor's document as JSON. An empty message arrives as no field at all, which sending then rejects with a message
  body: z.looseObject({ type: z.string() }).optional().transform((posted) =>
    posted ? parseMessageBody(posted) : { body: messageBodyFromText(''), body_text: '', contents: [] }
  ),
  // The patient the message is about. Absent for admin messages, which carry a priority instead.
  patient_id: z.string().uuid().optional(),
  // Not shown when a patient is picked, whose priority is the thread's
  priority: z.enum([
    'Non-urgent',
    'Urgent',
    'Very urgent',
    'Emergency',
  ]).optional(),
  action: z.enum([
    'save_draft',
    // As save_draft, while it's being written, so without loading the page again
    'autosave',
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

    assertOr404(await message_drafts.isOpenTo(ctx.state.trx, { draft_id: message_draft_id, employment_id }), `No draft ${message_draft_id}`)

    const { action, body: { body }, ...draft } = form_values
    if (action !== 'send_message') {
      await message_drafts.save(
        ctx.state.trx,
        {
          ...draft,
          body,
          message_draft_id,
          employment_id,
        },
      )
      return action === 'autosave' ? new Response(null, { status: 204 }) : redirect(ctx.url.pathname)
    }

    // Only individual health workers receive messages for now. Regions and facilities
    // picked are kept on the draft but not yet sent to.
    const { employee: employee_ids = [] } = form_values.targets
    const recipient_ids = employee_ids.filter((id) => id !== employment_id)
    assertOr400(recipient_ids.length, 'Please choose at least one recipient')
    assertOr400(form_values.body.body_text, 'Please write a message')

    const { patient_id, priority } = form_values
    assertOr400(patient_id || priority, 'Please choose a patient, or a priority for a message about no patient')
    await assertSenderMayWrite(ctx.state.trx, { contents: form_values.body.contents, patient_id: patient_id ?? null, employment_id })

    const { thread_id } = await message_threads.create(ctx.state.trx, {
      sender: { table_name: 'employment', row_id: employment_id },
      recipients: recipient_ids.map((row_id) => ({ table_name: 'employment', row_id })),
      subject: patient_id ? { patient_id } : { manual_priority: priority! },
      initial_message: { contents: form_values.body.contents, body_text: form_values.body.body_text },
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
    body: form_values.body?.body ?? messageBodyFromText(''),
    patient_id: form_values.patient_id ?? null,
    priority: form_values.priority ?? 'Non-urgent',
    targets,
    created_at: new Date(),
    updated_at: new Date(),
  }
}

const DRAFTS = { href: '/app/messaging?view=drafts', label: 'Drafts' }

export default HealthWorkerHomePage(
  'Draft Message',
  async function DraftPage(
    ctx: OrganizationContext,
  ) {
    const message_draft_id = getRequiredUUIDParam(ctx, 'message_draft_id')

    assertOr404(
      await message_drafts.isOpenTo(ctx.state.trx, {
        draft_id: message_draft_id,
        employment_id: ctx.state.organization_employment.employment_id,
      }),
      `No draft ${message_draft_id}`,
    )
    // Try to load existing draft
    const saved_draft = await message_drafts.findById(ctx.state.trx, {
      draft_id: message_draft_id,
    })
    const draft = saved_draft || (
      await draftFromFormValues(ctx)
    )

    if (!draft.patient_id) {
      return { back: DRAFTS, children: <MessageDraft draft={draft} already_saved={!!saved_draft} /> }
    }

    const { health_worker_id, organization_employment } = ctx.state
    const drawer_props = await patientDrawerProps(ctx.state.trx, {
      patient_id: draft.patient_id,
      health_worker_id,
      organization_employment,
    })
    const mention_options = drawerMentionOptions(drawer_props)

    // A link to a new draft can name one of the patient's findings for it to start by mentioning
    const mention_id = ctx.url.searchParams.get('mention')
    const mentioned = !saved_draft && mention_options.find(({ id }) => id === mention_id)

    return {
      back: DRAFTS,
      children: (
        <MessageDraft
          draft={mentioned ? { ...draft, body: messageBodyFromMention(mentioned) } : draft}
          already_saved={!!saved_draft}
          patient={drawer_props.patient}
          patient_priority={drawer_props.priority?.name ?? null}
          mention_options={mention_options}
        />
      ),
      drawer: <PatientDrawerV4 {...drawer_props} in_messaging />,
    }
  },
)
