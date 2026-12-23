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
    // ?view=archived lists the threads you archived
    const view = ctx.url.searchParams.get('view') === 'archived' ? 'archived' : 'inbox'
    const threads = await message_threads.getForHealthWorker(
      ctx.state.trx,
      ctx.state.health_worker,
      { archived: view === 'archived' },
    )
    const organization_id = defaultOrganizationId(ctx.state.health_worker)
    return (
      <ThreadList
        threads={threads}
        view={view}
        new_thread_href={`/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`}
      />
    )
  },
)
