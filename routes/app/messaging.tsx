import { LoggedInHealthWorkerContext } from '../../types.ts'
import { message_threads } from '../../db/models/message_threads.ts'
import ThreadList from '../../islands/messages/ThreadList.tsx'
import { HealthWorkerHomePage } from './_middleware.tsx'
import { defaultOrganizationId } from '../../shared/defaultOrganizationId.ts'
import generateUUID from '../../util/uuid.ts'

export default HealthWorkerHomePage(
  'Messaging',
  async function MessagingPage(
    ctx: LoggedInHealthWorkerContext,
  ) {
    const threads = await message_threads.getForHealthWorker(
      ctx.state.trx,
      ctx.state.health_worker,
    )
    console.log({ threads })
    const organization_id = defaultOrganizationId(ctx.state.health_worker)
    return (
      <ThreadList
        threads={threads}
        new_thread_href={`/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`}
      />
    )
  },
)
