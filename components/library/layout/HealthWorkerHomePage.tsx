import { ComponentChild, ComponentChildren } from 'preact'
import type { Priority } from '../../../shared/priorities.ts'
import type { RenderedEmployee, UnreadMessages } from '../../../types.ts'
import HealthWorkerContentsWithSidebarAndDrawer from './HealthWorkerContentsWithSidebarAndDrawer.tsx'
import { HealthWorkerSidebarBottom } from '../HealthWorkerSidebarBottom.tsx'
import { HealthWorkerHomePageSidebar } from '../sidebar/HealthWorkerHomePage.tsx'
import { employeeDisplay } from '../../../util/healthWorkerDisplay.ts'
import cls from '../../../util/cls.ts'
import type { HeaderBack } from '../Header.tsx'

/**
 * Standalone layout component for health worker home pages.
 * Used by tutorial and other contexts that don't have a LoggedInHealthWorkerContext.
 */
export function HealthWorkerHomePageLayout({
  title,
  url,
  route,
  params,
  employee,
  drawer,
  fill_height,
  back,
  footer,
  tutorial,
  health_worker_notification_count = 0,
  health_worker_notification_priority = null,
  unread_messages,
  children,
}: {
  title: string
  url: URL
  route: string
  params: Record<string, string>
  employee: RenderedEmployee
  drawer?: ComponentChild
  // Fills the height below the header instead of growing with its contents
  fill_height?: boolean
  back?: HeaderBack
  footer: ComponentChild
  tutorial?: boolean
  health_worker_notification_count?: number
  health_worker_notification_priority?: Priority | null
  unread_messages?: UnreadMessages
  children: ComponentChildren
}) {
  const account = employeeDisplay(employee)
  return (
    <HealthWorkerContentsWithSidebarAndDrawer
      title={title}
      url={url}
      avatar_url={account.avatar_url}
      mobile_account={{
        avatar_url: account.avatar_url,
        display: account.display,
        description: account.description,
        profile_href: tutorial ? '#' : `/app/organizations/${employee.organization_id}/employees/${employee.id}`,
      }}
      sidebar={
        <div className='hidden h-full md:block'>
          <HealthWorkerHomePageSidebar
            route={route}
            params={params}
            urlSearchParams={url.searchParams}
            health_worker_notification_count={health_worker_notification_count}
            health_worker_notification_priority={health_worker_notification_priority}
            unread_messages={unread_messages}
            bottom={<HealthWorkerSidebarBottom employee={employee} />}
            tutorial={tutorial}
          />
        </div>
      }
      footer={footer}
      drawer={drawer}
      back={back}
    >
      <div className={cls('px-4', fill_height && 'flex min-h-0 flex-1 flex-col')}>{children}</div>
    </HealthWorkerContentsWithSidebarAndDrawer>
  )
}
