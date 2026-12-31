import { z } from 'zod'
import { LoggedInHealthWorkerContext } from '../../../../types.ts'
import { messages } from '../../../../db/models/messages.ts'
import { message_threads } from '../../../../db/models/message_threads.ts'
import { HealthWorkerHomePage } from '../../_middleware.tsx'
import { getRequiredUUIDParam } from '../../../../util/getParam.ts'
import { ChatThread } from '../../../../islands/messages/ChatThread.tsx'
import { postHandler } from '../../../../backend/postHandler.ts'
import { assert } from 'std/assert/assert.ts'
import { drawerMentionOptions, patientDrawerProps } from '../../../../backend/patient_drawer.ts'
import { PatientDrawerV4 } from '../../../../islands/Drawer.tsx'
import { exists } from '../../../../util/exists.ts'
import { parseMessageBody } from '../../../../backend/message_body.ts'
import { assertSenderMayWrite, linkedRecords } from '../../../../backend/message_contents.ts'
import { assertOr404 } from '../../../../util/assertOr.ts'

// The reply's document, which the form parser has already read from JSON
const MessageSchema = z.object({
  id: z.uuid().optional(),
  body: z.looseObject({ type: z.string() }).transform(parseMessageBody),
})

const INBOX = { href: '/app/messaging', label: 'Messages' }

export const handler = postHandler(
  MessageSchema,
  async (ctx: LoggedInHealthWorkerContext, form_values) => {
    const thread_id = getRequiredUUIDParam(ctx, 'message_thread_id')
    const employee_ids = ctx.state.health_worker.organizations.map((e) => e.employment_id)

    assert(employee_ids.length, 'Must complete onboarding first')

    // Only someone in the thread may write in it
    const thread = await message_threads.findOneOptional(ctx.state.trx, { thread_id, employee_ids })
    assertOr404(thread, `No thread ${thread_id}`)
    const sender = exists(thread.participants.find(({ table_name, row_id }) => table_name === 'employment' && employee_ids.includes(row_id)))

    const { contents, body_text } = form_values.body
    await assertSenderMayWrite(ctx.state.trx, { contents, patient_id: thread.patient_id, employment_id: sender.row_id })
    await messages.send(ctx.state.trx, {
      id: form_values.id,
      thread_id,
      contents,
      body_text,
      sender_participant_id: sender.participant_id,
    })

    return new Response('Message Created', {
      status: 201,
    })
  },
)

export default HealthWorkerHomePage(
  async function MessagingPage(
    ctx: LoggedInHealthWorkerContext,
  ) {
    const thread_id = getRequiredUUIDParam(ctx, 'message_thread_id')
    const thread = await message_threads.getOneForHealthWorker(
      ctx.state.trx,
      ctx.state.health_worker,
      thread_id,
    )

    // Opening a thread reads it
    await message_threads.markRead(ctx.state.trx, {
      thread_ids: [thread_id],
      employee_ids: ctx.state.health_worker.organizations.map((e) => e.employment_id),
    })
    const linked_records = await linkedRecords(ctx.state.trx, {
      contents_of_messages: thread.messages.map(({ body }) => body),
      employment_id: thread.my_employment_id,
      health_worker_id: ctx.state.health_worker.id,
    })
    const others = thread.participants.filter((participant) => !participant.is_me)
    const title = `Conversation with ${others.map((participant) => participant.display).join(', ')}`

    if (!thread.patient_id) {
      return { title, fill_height: true, back: INBOX, children: <ChatThread thread={thread} linked_records={linked_records} /> }
    }

    const { health_worker } = ctx.state
    const drawer_props = await patientDrawerProps(ctx.state.trx, {
      patient_id: thread.patient_id,
      health_worker_id: health_worker.id,
      organization_employment: exists(
        health_worker.organizations.find((organization) => organization.employment_id === thread.my_employment_id),
      ),
    })

    return {
      title,
      fill_height: true,
      back: INBOX,
      children: (
        <ChatThread
          thread={thread}
          mention_options={drawerMentionOptions(drawer_props)}
          linked_records={linked_records}
          organization_id={drawer_props.organization_id}
        />
      ),
      drawer: <PatientDrawerV4 {...drawer_props} in_messaging />,
    }
  },
)
