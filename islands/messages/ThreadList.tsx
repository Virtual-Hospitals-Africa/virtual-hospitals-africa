import { JSX } from 'preact'
import { useSignal } from '@preact/signals'
import cls from '../../util/cls.ts'
import { RenderedMessageThreadWithMostRecentMessage } from '../../types.ts'
import { Button } from '../../components/library/Button.tsx'
import { PlusIcon } from '../../components/library/icons/heroicons/outline.tsx'
import PriorityBadge from '../../components/PriorityBadge.tsx'
import Avatar from '../../components/library/Avatar.tsx'
import { initials } from '../../util/initials.ts'

type ThreadListProps = {
  threads: RenderedMessageThreadWithMostRecentMessage[]
  new_thread_href: string
}

// function MessageContent(content: string): JSX.Element {
//   return (
//     <article className='py-3 px-2 bg-white'>
//       {content}
//     </article>
//   )
// }

function MessageControllers(): JSX.Element {
  return (
    <div className='flex items-center'>
      <span className='bg-gray-300 h-6 w-[.5px] mx-3'></span>
      <div className='flex items-center space-x-2'>
        <button
          type='button'
          title='Delete'
          className='text-gray-700 px-2 py-1 border border-gray-300 rounded-lg shadow hover:bg-gray-200 transition duration-100'
        >
          <svg
            xmlns='http://www.w3.org/2000/svg'
            className='h-5 w-5'
            fill='none'
            viewBox='0 0 24 24'
            stroke='currentColor'
          >
            <path
              stroke-linecap='round'
              stroke-linejoin='round'
              stroke-width='2'
              d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16'
            >
            </path>
          </svg>
        </button>
        <button
          type='button'
          title='Mark As Read'
          className='text-gray-700 px-2 py-1 border border-gray-300 rounded-lg shadow hover:bg-gray-200 transition duration-100'
        >
          <svg
            xmlns='http://www.w3.org/2000/svg'
            className='h-5 w-5'
            fill='none'
            viewBox='0 0 24 24'
            stroke='currentColor'
          >
            <path
              stroke-linecap='round'
              stroke-linejoin='round'
              stroke-width='2'
              d='M3 19v-8.93a2 2 0 01.89-1.664l7-4.666a2 2 0 012.22 0l7 4.666A2 2 0 0121 10.07V19M3 19a2 2 0 002 2h14a2 2 0 002-2M3 19l6.75-4.5M21 19l-6.75-4.5M3 10l6.75 4.5M21 10l-6.75 4.5m0 0l-1.14.76a2 2 0 01-2.22 0l-1.14-.76'
            >
            </path>
          </svg>
        </button>
        <button
          type='button'
          title='Mark As Unread'
          className='text-gray-700 px-2 py-1 border border-gray-300 rounded-lg shadow hover:bg-gray-200 transition duration-100'
        >
          <svg
            xmlns='http://www.w3.org/2000/svg'
            className='h-5 w-5'
            fill='none'
            viewBox='0 0 24 24'
            stroke='currentColor'
          >
            <path
              stroke-linecap='round'
              stroke-linejoin='round'
              stroke-width='2'
              d='M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z'
            >
            </path>
          </svg>
        </button>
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
  const others = otherParticipants(thread)
  // The first person you're talking with stands for the thread
  const [first_other] = others
  const with_name = others.every(({ is_me }) => is_me) ? 'You' : others.map(({ display }) => display).join(', ')
  return (
    <a href={`/app/messaging/threads/${thread.id}`} className='thread-row block'>
      <div
        className={cls(
          'flex items-center gap-3 border-b px-2 py-2.5 hover:bg-gray-100',
          most_recent_message.read_by_me_at && 'bg-gray-50',
        )}
      >
        <input
          onInput={toggleSelection}
          checked={isSelected}
          type='checkbox'
          className='border-gray-300 text-indigo-600 focus:ring-indigo-600 w-4 h-4 border-1 rounded-sm'
        />
        {first_other && <Avatar size='lg' src={first_other.avatar_url} initials={initials(first_other.display)} className='thread-avatar' />}
        <div className='min-w-0 flex-1'>
          <div className='flex items-baseline justify-between gap-3'>
            <span className='thread-with truncate font-medium text-gray-900'>
              {with_name}
            </span>
            <span className='shrink-0 text-xs text-gray-500'>{sentAt(most_recent_message.created_at)}</span>
          </div>
          <div className='mt-0.5 flex items-center gap-2'>
            {patient && (
              // Labelled, so the patient isn't mistaken for someone in the conversation
              <span className='thread-patient inline-flex max-w-64 shrink-0 items-center gap-1 rounded-full bg-indigo-50 px-2 py-px text-xs text-indigo-700'>
                <span className='text-indigo-500'>Patient:</span>
                <span className='truncate font-medium'>{patient.name ?? 'Unnamed patient'}</span>
              </span>
            )}
            <span className='thread-preview min-w-0 flex-1 truncate text-sm text-gray-600'>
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
  { threads, new_thread_href }: ThreadListProps,
): JSX.Element {
  const is_select_all = useSignal<boolean>(false)
  const selected = useSignal<Set<RenderedMessageThreadWithMostRecentMessage>>(
    new Set(),
  )

  return (
    <>
      <div className='h-16 px-2 flex items-center justify-between border-b'>
        <div className='flex items-center'>
          <input
            checked={is_select_all.value}
            type='checkbox'
            className='border-gray-300 text-indigo-600 focus:ring-indigo-600 w-4 h-4 border-1 rounded-sm'
            onInput={() => {
              const is_selected_all = is_select_all.value
              is_select_all.value = !is_selected_all
              selected.value = new Set(is_selected_all ? [] : threads)
            }}
          />
          <MessageControllers />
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
      {threads.map((thread) => (
        <SingleThread
          key={thread.id}
          thread={thread}
          isSelected={selected.value.has(thread)}
          toggleSelection={() => {
            const new_selected = new Set(selected.value)
            selected.value.has(thread) ? new_selected.delete(thread) : new_selected.add(thread)
            selected.value = new_selected
            is_select_all.value = selected.value.size === threads.length
          }}
        />
      ))}
    </>
  )
}
