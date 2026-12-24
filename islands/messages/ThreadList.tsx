import { JSX } from 'preact'
import { useSignal } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import { announceUnreadCount, onMessagingEvent } from '../../util/messaging_events.ts'
import cls from '../../util/cls.ts'
import { RenderedMessageThreadWithMostRecentMessage } from '../../types.ts'
import { Button } from '../../components/library/Button.tsx'
import { ArchiveBoxIcon, EnvelopeIcon, EnvelopeOpenIcon, InboxArrowDownIcon, PlusIcon } from '../../components/library/icons/heroicons/outline.tsx'
import PriorityBadge from '../../components/PriorityBadge.tsx'
import Avatar from '../../components/library/Avatar.tsx'
import { initials } from '../../util/initials.ts'

type ThreadListView = 'inbox' | 'archived'

type ThreadListProps = {
  threads: RenderedMessageThreadWithMostRecentMessage[]
  new_thread_href: string
  // The inbox, or the threads you archived
  view: ThreadListView
}

// function MessageContent(content: string): JSX.Element {
//   return (
//     <article className='py-3 px-2 bg-white'>
//       {content}
//     </article>
//   )
// }

type InboxAction = 'archive' | 'unarchive' | 'mark_read' | 'mark_unread'

const READ_BUTTONS: { action: InboxAction; title: string; icon: JSX.Element }[] = [
  { action: 'mark_read', title: 'Mark read', icon: <EnvelopeOpenIcon className='h-4 w-4' /> },
  { action: 'mark_unread', title: 'Mark unread', icon: <EnvelopeIcon className='h-4 w-4' /> },
]

// In the inbox a thread can be archived; once archived, it can be moved back
const VIEW_BUTTONS: Record<ThreadListView, { action: InboxAction; title: string; icon: JSX.Element }[]> = {
  inbox: [{ action: 'archive', title: 'Archive', icon: <ArchiveBoxIcon className='h-4 w-4' /> }, ...READ_BUTTONS],
  archived: [{ action: 'unarchive', title: 'Move to inbox', icon: <InboxArrowDownIcon className='h-4 w-4' /> }, ...READ_BUTTONS],
}

const VIEW_TABS: { view: ThreadListView; label: string; href: string }[] = [
  { view: 'inbox', label: 'Inbox', href: '/app/messaging' },
  { view: 'archived', label: 'Archived', href: '/app/messaging?view=archived' },
]

function ViewTabs({ view }: { view: ThreadListView }): JSX.Element {
  return (
    <nav className='flex gap-6 border-b px-2' aria-label='Messages'>
      {VIEW_TABS.map((tab) => (
        <a
          key={tab.view}
          id={`messages-tab-${tab.view}`}
          href={tab.href}
          aria-current={tab.view === view ? 'page' : undefined}
          className={cls(
            '-mb-px border-b-2 py-2 text-sm font-medium',
            tab.view === view ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700',
          )}
        >
          {tab.label}
        </a>
      ))}
    </nav>
  )
}

// Act on the selected threads. Without a selection there is nothing to act on.
function MessageControllers({ view, disabled, act }: { view: ThreadListView; disabled: boolean; act(action: InboxAction): void }): JSX.Element {
  return (
    <div className='flex items-center'>
      <span className='bg-gray-300 h-6 w-[.5px] mx-3'></span>
      <div className='flex items-center space-x-2'>
        {VIEW_BUTTONS[view].map(({ action, title, icon }) => (
          <button
            key={action}
            id={`inbox-${action}`}
            type='button'
            disabled={disabled}
            onClick={() => act(action)}
            // Labelled in words: an envelope alone doesn't say whether it marks read or unread
            className='inline-flex items-center gap-1.5 text-sm font-medium text-gray-700 px-2.5 py-1 border border-gray-300 rounded-lg shadow hover:bg-gray-200 transition duration-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent'
          >
            {icon}
            {title}
          </button>
        ))}
      </div>
    </div>
  )
}

type SingleMessageProps = {
  thread: RenderedMessageThreadWithMostRecentMessage
  isSelected: boolean
  toggleSelection(): void
}

// The people you're talking with. In a thread with only yourself, that's you.
function otherParticipants({ participants }: RenderedMessageThreadWithMostRecentMessage) {
  const others = participants.filter((participant) => !participant.is_me)
  return others.length ? others : participants.filter((participant) => participant.is_me)
}

// The time for today's messages, the date for older ones
function sentAt(at: Date): string {
  const date = new Date(at)
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

function SingleThread({
  thread,
  isSelected,
  toggleSelection,
}: SingleMessageProps): JSX.Element {
  const { most_recent_message, patient, priority } = thread
  // Messages you write are read by you as you send them, so only marking one unread makes it so
  const unread = !most_recent_message.read_by_me_at
  const others = otherParticipants(thread)
  // The first person you're talking with stands for the thread
  const [first_other] = others
  const with_name = others.every(({ is_me }) => is_me) ? 'You' : others.map(({ display }) => display).join(', ')
  return (
    <a href={`/app/messaging/threads/${thread.id}`} className={cls('thread-row block', unread && 'unread')}>
      <div className='flex items-center gap-3 border-b px-2 py-2.5 hover:bg-gray-100'>
        <input
          onInput={toggleSelection}
          checked={isSelected}
          type='checkbox'
          className='border-gray-300 text-indigo-600 focus:ring-indigo-600 w-4 h-4 border-1 rounded-sm'
        />
        {first_other && <Avatar size='lg' src={first_other.avatar_url} initials={initials(first_other.display)} className='thread-avatar' />}
        <div className='min-w-0 flex-1'>
          <div className='flex items-baseline justify-between gap-3'>
            <span className={cls('thread-with truncate text-gray-900', unread ? 'font-bold' : 'font-medium')}>
              {with_name}
            </span>
            <span className={cls('flex shrink-0 items-center gap-1.5 text-xs', unread ? 'font-semibold text-indigo-600' : 'text-gray-500')}>
              {sentAt(most_recent_message.created_at)}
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
              {most_recent_message.sender.is_me && <span className='text-gray-500'>You:</span>}
              {most_recent_message.sender.is_me && ' '}
              {most_recent_message.body_text}
            </span>
            {priority && <PriorityBadge priority={priority} />}
          </div>
        </div>
      </div>
    </a>
  )
}

export default function ThreadList(
  { threads: initial_threads, new_thread_href, view }: ThreadListProps,
): JSX.Element {
  const threads = useSignal(initial_threads)
  const selected_ids = useSignal<Set<string>>(new Set())
  const all_selected = !!threads.value.length && threads.value.every(({ id }) => selected_ids.value.has(id))

  // A message in a thread brings it to the top of the inbox, and out of the archived threads.
  // A thread changed otherwise, as by its patient's priority, is shown afresh where it is.
  useEffect(() =>
    onMessagingEvent((event) => {
      if (event.type === 'message') {
        const others = threads.value.filter(({ id }) => id !== event.thread.id)
        threads.value = view === 'inbox'
          ? [event.thread, ...others].sort((a, b) =>
            new Date(b.most_recent_message.created_at).getTime() - new Date(a.most_recent_message.created_at).getTime()
          )
          : others
      }
      if (event.type === 'thread_changed') {
        threads.value = threads.value.map((thread) => thread.id === event.thread.id ? event.thread : thread)
      }
    }), [])

  async function act(action: InboxAction) {
    const thread_ids = [...selected_ids.value]
    const form = new FormData()
    form.set('action', action)
    form.set('thread_ids', JSON.stringify(thread_ids))
    const response = await fetch('/app/messaging/inbox', { method: 'POST', body: form, headers: { accept: 'application/json' } })
    // Whatever went wrong, the page as the server has it is the truth
    if (!response.ok) return location.reload()
    const { unread_count }: { unread_count: number } = await response.json()
    announceUnreadCount(unread_count)

    const acted_on = (thread: RenderedMessageThreadWithMostRecentMessage) => thread_ids.includes(thread.id)
    const read_by_me_at = action === 'mark_read' ? new Date() : null
    // Archived or moved back, the threads leave this list for the other
    threads.value = action === 'archive' || action === 'unarchive'
      ? threads.value.filter((thread) => !acted_on(thread))
      : threads.value.map((thread) => acted_on(thread) ? { ...thread, most_recent_message: { ...thread.most_recent_message, read_by_me_at } } : thread)
    selected_ids.value = new Set()
  }

  return (
    <>
      <ViewTabs view={view} />
      <div className='h-16 px-2 flex items-center justify-between border-b'>
        <div className='flex items-center'>
          <input
            checked={all_selected}
            type='checkbox'
            aria-label='Select all'
            className='border-gray-300 text-indigo-600 focus:ring-indigo-600 w-4 h-4 border-1 rounded-sm'
            onInput={() => selected_ids.value = new Set(all_selected ? [] : threads.value.map(({ id }) => id))}
          />
          <MessageControllers view={view} disabled={!selected_ids.value.size} act={act} />
        </div>
        <Button
          href={new_thread_href}
          title='New message'
          aria-label='New message'
          className='!px-2'
        >
          <PlusIcon className='h-5 w-5' />
        </Button>
      </div>
      {!threads.value.length && (
        <p className='px-2 py-10 text-center text-sm text-gray-500'>
          {view === 'archived' ? 'No archived conversations' : 'No conversations yet'}
        </p>
      )}
      {threads.value.map((thread) => (
        <SingleThread
          key={thread.id}
          thread={thread}
          isSelected={selected_ids.value.has(thread.id)}
          toggleSelection={() => {
            const new_selected = new Set(selected_ids.value)
            new_selected.has(thread.id) ? new_selected.delete(thread.id) : new_selected.add(thread.id)
            selected_ids.value = new_selected
          }}
        />
      ))}
    </>
  )
}
