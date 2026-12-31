import { LoggedInHealthWorkerContext } from '../../types.ts'
import { message_drafts } from '../../db/models/message_drafts.ts'
import { message_threads } from '../../db/models/message_threads.ts'
import DraftList from '../../islands/messages/DraftList.tsx'
import ThreadList from '../../islands/messages/ThreadList.tsx'
import { InboxTabs, InboxView } from '../../components/messaging/InboxTabs.tsx'
import { HealthWorkerHomePage } from './_middleware.tsx'
import { messageBodyText } from '../../backend/message_body.ts'
import { defaultOrganizationId } from '../../shared/defaultOrganizationId.ts'
import { exists } from '../../util/exists.ts'
import generateUUID from '../../util/uuid.ts'

function draftHref(organization_id: string, draft_id: string) {
  return `/app/organizations/${organization_id}/messaging/drafts/${draft_id}`
}

async function listedDrafts({ state: { trx, health_worker } }: LoggedInHealthWorkerContext, employee_ids: string[]) {
  const drafts = await message_drafts.getForEmployees(trx, { employee_ids })
  return drafts.map(({ id, employment_id, targets, patient, priority, body, updated_at }) => ({
    id,
    // A draft belongs to the organization it was written from
    href: draftHref(exists(health_worker.organizations.find((organization) => organization.employment_id === employment_id)).id, id),
    recipients: targets.map(({ display, avatar_url }) => ({ display, avatar_url })),
    patient: patient && { name: patient.name },
    priority,
    body_text: messageBodyText(body),
    updated_at,
  }))
}

export default HealthWorkerHomePage(
  'Messaging',
  async function MessagingPage(
    ctx: LoggedInHealthWorkerContext,
  ) {
    const { trx, health_worker } = ctx.state
    const employee_ids = health_worker.organizations.map((e) => e.employment_id)
    // ?view=archived lists the threads you archived, and ?view=drafts what you haven't sent
    const view: InboxView = (['drafts', 'archived'] as const).find((view) => view === ctx.url.searchParams.get('view')) ?? 'inbox'
    const new_thread_href = draftHref(defaultOrganizationId(health_worker), generateUUID())

    if (view === 'drafts') {
      const drafts = await listedDrafts(ctx, employee_ids)
      return (
        <>
          <InboxTabs view={view} drafts_count={drafts.length} />
          <DraftList drafts={drafts} new_thread_href={new_thread_href} />
        </>
      )
    }

    const [threads, drafts_count] = await Promise.all([
      message_threads.getForHealthWorker(trx, health_worker, { archived: view === 'archived' }),
      message_drafts.countForEmployees(trx, { employee_ids }),
    ])
    return (
      <>
        <InboxTabs view={view} drafts_count={drafts_count} />
        <ThreadList threads={threads} view={view} new_thread_href={new_thread_href} />
      </>
    )
  },
)
