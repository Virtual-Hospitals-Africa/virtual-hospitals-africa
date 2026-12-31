import {
  AcademicCapIcon,
  ArchiveBoxIcon,
  ArrowRightOnRectangleIcon,
  BellIcon,
  CalendarDaysIcon,
  ChatBubbleLeftRightIcon,
  ClockIcon,
  HospitalIcon,
  IdentificationIcon,
  LightBulbIcon,
  PresentationChartBarIcon,
  Squares2x2Icon,
  UserGroupIcon,
  UsersIcon,
} from '../../icons/heroicons/outline.tsx'
import type { Priority } from '../../../../shared/priorities.ts'
import { LinkDef, UnreadMessages } from '../../../../types.ts'

export function practitionerHomePageNavLinks({
  health_worker_notification_count,
  health_worker_notification_priority,
  unread_messages,
}: {
  health_worker_notification_count: number
  health_worker_notification_priority: Priority | null
  unread_messages?: UnreadMessages
}): LinkDef[] {
  return [
    {
      route: '/app/organizations/:organization_id/dashboard',
      title: 'Dashboard',
      Icon: Squares2x2Icon,
    },
    {
      route: '/app/organizations/:organization_id/waiting_room',
      title: 'Open Encounters',
      Icon: ClockIcon,
    },
    {
      route: '/app/employees',
      active_routes: ['/app/organizations/:organization_id/employees'],
      title: 'Employees',
      Icon: IdentificationIcon,
    },
    { route: '/app/health_workers', title: 'Health Workers', Icon: UserGroupIcon },
    { route: '/app/patients', title: 'Patients', Icon: UsersIcon },
    { route: '/app/organizations', title: 'Organizations', Icon: HospitalIcon },
    { route: '/app/calendar', title: 'Calendar', Icon: CalendarDaysIcon },
    {
      route: '/app/messaging',
      active_routes: ['/app/organizations/:organization_id/messaging'],
      title: 'Messaging',
      Icon: ChatBubbleLeftRightIcon,
      unread_messages,
    },
    {
      route: '/app/organizations/:organization_id/inventory',
      title: 'Inventory',
      Icon: ArchiveBoxIcon,
    },
    {
      route: '/app/analysis',
      title: 'Analysis',
      Icon: PresentationChartBarIcon,
    },
    {
      route: '/app/medical_literature',
      title: 'Medical Literature',
      Icon: AcademicCapIcon,
    },
    {
      route: '/tutorial',
      title: 'Tutorial',
      Icon: LightBulbIcon,
    },
    {
      route: '/app/notifications',
      title: 'Notifications',
      Icon: BellIcon,
      count: health_worker_notification_count,
      notification_priority: health_worker_notification_priority,
    },
    { route: '/app/logout', title: 'Log Out', Icon: ArrowRightOnRectangleIcon },
  ]
}
