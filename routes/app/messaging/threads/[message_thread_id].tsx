import { z } from 'zod'
import { LoggedInHealthWorkerContext } from '../../../../types.ts'
import { messages } from '../../../../db/models/messages.ts'
import { message_threads } from '../../../../db/models/message_threads.ts'
import { message_thread_participants } from '../../../../db/models/message_thread_participants.ts'
import { HealthWorkerHomePage } from '../../_middleware.tsx'
import { getRequiredUUIDParam } from '../../../../util/getParam.ts'
import { ChatThread } from '../../../../islands/messages/ChatThread.tsx'
import { postHandler } from '../../../../backend/postHandler.ts'
import { assert } from 'std/assert/assert.ts'
import { patientDrawerProps } from '../../../../backend/patient_drawer.ts'
import { PatientDrawerV4 } from '../../../../islands/Drawer.tsx'
import { exists } from '../../../../util/exists.ts'

const MessageSchema = z.object({
  message: z.string(),
})

export const handler = postHandler(
  MessageSchema,
  async (ctx: LoggedInHealthWorkerContext, form_values) => {
    const thread_id = getRequiredUUIDParam(ctx, 'message_thread_id')
    const employee_ids = ctx.state.health_worker.organizations.map((e) => e.employment_id)

    assert(employee_ids.length, 'Must complete onboarding first')

    await messages.send(ctx.state.trx, {
      thread_id,
      body: form_values.message,
      sender_participant_id: message_thread_participants.distinctIds(
        ctx.state.trx,
        { thread_id, employee_ids },
      ),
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

    const others = thread.participants.filter((participant) => !participant.is_me)
    const title = `Conversation with ${others.map((participant) => participant.display).join(', ')}`

    if (!thread.patient_id) {
      return { title, children: <ChatThread thread={thread} /> }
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
      children: (
        <ChatThread
          thread={thread}
          patient={drawer_props.patient}
          patient_href={drawer_props.patient.completed_registration
            ? `/app/organizations/${drawer_props.organization_id}/patients/${thread.patient_id}/profile`
            : undefined}
        />
      ),
      drawer: <PatientDrawerV4 {...drawer_props} />,
    }
  },
)
