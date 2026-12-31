import { assert } from 'std/assert/assert.ts'
import type { Priority } from '../../../shared/priorities.ts'
import type { LinkDef, RenderedEmployee, UnreadMessages } from '../../../types.ts'
import { MessagingBubble } from '../../../islands/MessagingBubble.tsx'
import { EmergencyIcon } from '../icons/mobile_footer.tsx'
import { practitionerHomePageNavLinks } from '../sidebar/home_page_links/health_worker.ts'
import { replaceParams } from '../../../util/replaceParams.ts'
import cls from '../../../util/cls.ts'

const MOBILE_FOOTER_ITEMS = [
  { source_title: 'Patients', label: 'Patients' },
  {
    source_title: 'Organizations',
    label: 'Facility',
    route: '/app/organizations/:organization_id/waiting_room',
    active_routes: ['/app/organizations/:organization_id'],
  },
  {
    source_title: 'Messaging',
    label: 'Messages',
    active_routes: ['/app/organizations/:organization_id/messaging'],
  },
  {
    source_title: 'Calendar',
    label: 'Calendar',
    active_routes: ['/app/organizations/:organization_id/availability'],
  },
] as const

function linkByTitle(nav_links: LinkDef[], title: string) {
  const link = nav_links.find((item) => item.title === title)
  assert(link, `Missing nav link ${title}`)
  const { Icon } = link
  assert(Icon, `Missing icon for ${title}`)
  return { route: link.route, Icon }
}

function routeMatches(link_route: string, current_route: string) {
  return current_route === link_route || current_route.startsWith(`${link_route}/`)
}

function longestMatchingRoute(routes: readonly string[], current_route: string) {
  return routes.reduce((longest, link_route) => {
    if (!routeMatches(link_route, current_route)) return longest
    if (link_route.length > longest.length) return link_route
    return longest
  }, '')
}

export function MobileHomepageFooter({
  route,
  params,
  url_search_params,
  employee,
  tutorial,
  health_worker_notification_count,
  health_worker_notification_priority,
  unread_messages,
}: {
  route: string
  params: Record<string, string>
  url_search_params: URLSearchParams
  employee: RenderedEmployee
  tutorial?: boolean
  health_worker_notification_count: number
  health_worker_notification_priority: Priority | null
  unread_messages?: UnreadMessages
}) {
  const nav_links = practitionerHomePageNavLinks({
    health_worker_notification_count,
    health_worker_notification_priority,
  })
  const all_params = { ...params }
  url_search_params.forEach((value, key) => {
    all_params[key] = value
  })
  const footer_items = MOBILE_FOOTER_ITEMS.map((item) => {
    const link = linkByTitle(nav_links, item.source_title)
    const item_route = 'route' in item ? item.route : link.route
    const match_routes = 'active_routes' in item ? [item_route, ...item.active_routes] : [item_route]
    return {
      ...item,
      Icon: link.Icon,
      item_route,
      matched_route: longestMatchingRoute(match_routes, route),
    }
  })
  const active_route_length = footer_items.reduce(
    (longest, item) => Math.max(longest, item.matched_route.length),
    0,
  )

  return (
    <nav className='md:hidden shrink-0 border-t-[1.5px] border-gray-300 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_10px_rgba(30,27,24,0.06)]'>
      <ul className='flex h-[60px] items-center justify-between px-6 py-1'>
        {footer_items.map((item) => {
          const active = item.matched_route.length > 0 && item.matched_route.length === active_route_length
          const { Icon } = item
          return (
            <li key={item.label}>
              <a
                href={tutorial ? '#' : replaceParams(item.item_route, all_params)}
                aria-current={active ? 'page' : undefined}
                className={cls(
                  "flex flex-col items-center gap-1 font-['Inter'] text-[10px] leading-3",
                  active ? 'font-semibold text-indigo-700' : 'font-normal text-gray-600',
                )}
              >
                <span className='relative'>
                  <Icon className='size-6!' active={active} />
                  {item.source_title === 'Messaging' && unread_messages && (
                    <MessagingBubble
                      {...unread_messages}
                      className='absolute -top-1.5 left-4 h-4 min-w-4 px-1 text-[10px]'
                    />
                  )}
                </span>
                {item.label}
              </a>
            </li>
          )
        })}
        <li>
          <form
            method='POST'
            action={tutorial ? undefined : `/app/organizations/${employee.organization_id}/patients/start-emergency-escalation`}
          >
            <button
              type={tutorial ? 'button' : 'submit'}
              className="flex flex-col items-center gap-1 font-['Inter'] text-[10px] font-normal leading-3 text-red-600"
            >
              <EmergencyIcon className='size-6!' />
              Emergency
            </button>
          </form>
        </li>
      </ul>
    </nav>
  )
}
