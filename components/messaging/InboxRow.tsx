import { ComponentChildren } from 'preact'
import Avatar from '../library/Avatar.tsx'
import PriorityBadge from '../PriorityBadge.tsx'
import { INBOX_CHECKBOX_CLASS } from './InboxToolbar.tsx'
import cls from '../../util/cls.ts'
import { initials } from '../../util/initials.ts'
import { Maybe } from '../../types.ts'
import { Priority } from '../../shared/priorities.ts'

// The time for today's, the date for older ones
function shortTime(at: Date): string {
  const date = new Date(at)
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

// A conversation or a draft in the inbox. Rendered in an island, so its time is in the reader's timezone.
export function InboxRow({ href, className, is_selected, toggleSelection, person, with_name, at, patient, preview, priority, unread = false }: {
  href: string
  className: string
  is_selected: boolean
  toggleSelection(): void
  // Stands for everyone in it
  person?: { display: string; avatar_url?: Maybe<string> }
  with_name: ComponentChildren
  at: Date
  patient: { name: string | null } | null
  preview: ComponentChildren
  priority: Priority | null
  unread?: boolean
}) {
  return (
    <a href={href} className={cls(className, 'block', unread && 'unread')}>
      <div className='flex items-center gap-3 border-b px-2 py-2.5 hover:bg-gray-100'>
        <input onInput={toggleSelection} checked={is_selected} type='checkbox' aria-label='Select' className={INBOX_CHECKBOX_CLASS} />
        <Avatar size='lg' src={person?.avatar_url} initials={person && initials(person.display)} className='thread-avatar' />
        <div className='min-w-0 flex-1'>
          <div className='flex items-baseline justify-between gap-3'>
            <span className={cls('thread-with truncate text-gray-900', unread ? 'font-bold' : 'font-medium')}>
              {with_name}
            </span>
            <span className={cls('flex shrink-0 items-center gap-1.5 text-xs', unread ? 'font-semibold text-indigo-600' : 'text-gray-500')}>
              {shortTime(at)}
              {unread && <span className='size-2 rounded-full bg-indigo-600' aria-label='Unread' />}
            </span>
          </div>
          <div className='mt-0.5 flex items-center gap-2'>
            {patient && (
              // Labelled, so the patient isn't mistaken for someone in the conversation
              <span className='thread-patient inline-flex max-w-64 shrink-0 items-center gap-1 rounded-full bg-indigo-50 px-2 py-px text-xs text-indigo-700'>
                <span className='text-indigo-500'>Patient:</span>
                <span className='truncate font-medium'>{patient.name ?? 'Unnamed patient'}</span>
              </span>
            )}
            <span className={cls('thread-preview min-w-0 flex-1 truncate text-sm', unread ? 'font-medium text-gray-900' : 'text-gray-600')}>
              {preview}
            </span>
            {priority && <PriorityBadge priority={priority} />}
          </div>
        </div>
      </div>
    </a>
  )
}
