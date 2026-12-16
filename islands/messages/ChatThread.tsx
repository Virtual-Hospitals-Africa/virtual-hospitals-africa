import { ComponentChildren, JSX } from 'preact'
import Avatar from '../../components/library/Avatar.tsx'
import { RenderedMessage, RenderedMessageThreadWithAllMessages, RenderedPatient } from '../../types.ts'
import { ArrowUpRightIcon, FlagIcon, UserIcon } from '../../components/library/icons/heroicons/outline.tsx'
import cls from '../../util/cls.ts'
import { initials } from '../../util/initials.ts'
import { useSignal } from '@preact/signals'
import PriorityBadge from '../../components/PriorityBadge.tsx'

// TODO support system messages
function SingleMessage({ message, thread }: {
  message: RenderedMessage
  thread: RenderedMessageThreadWithAllMessages
}) {
  const { is_me } = message.sender
  return (
    // Your own messages sit on the right, with your avatar outermost
    <div className={cls('flex items-start gap-3', is_me && 'flex-row-reverse')}>
      <a href={message.sender.href} className='shrink-0'>
        <Avatar
          src={message.sender.avatar_url}
          initials={initials(message.sender.display)}
        />
      </a>
      <div
        className={cls(
          'relative max-w-[70%] rounded-xl px-4 py-2 text-sm shadow',
          is_me ? 'bg-indigo-500 text-white' : 'bg-white',
        )}
      >
        <div className='whitespace-pre-wrap break-words'>{message.body}</div>
        {message.id === thread.last_message_read_by_everyone_else_id && (
          <div className='absolute right-0 -bottom-5 text-xs text-gray-500'>
            Seen
          </div>
        )}
      </div>
    </div>
  )
}

// Labelled like a Notion page property, so the value reads as what the thread is about
function ThreadProperty({ icon, label, children }: {
  icon: JSX.Element
  label: string
  children: ComponentChildren
}) {
  return (
    <div className='flex min-h-9 items-center gap-2'>
      <span className='flex w-24 shrink-0 items-center gap-1.5 text-sm text-gray-500'>
        {icon}
        {label}
      </span>
      {children}
    </div>
  )
}

// A link to the patient's record, styled as a chip so it reads as a record rather than plain text
function PatientChip({ patient, href }: { patient: RenderedPatient; href?: string }) {
  const name = patient.name ?? 'Unnamed patient'
  const Tag = href ? 'a' : 'span'
  return (
    <Tag
      href={href}
      className={cls(
        'inline-flex items-center gap-2 rounded-md border border-gray-200 bg-white px-2 py-1 text-sm',
        href && 'hover:bg-gray-50',
      )}
    >
      <Avatar src={patient.avatar_url} initials={initials(name)} size='sm' />
      <span className='font-medium text-gray-900'>{name}</span>
      {patient.description && <span className='text-gray-500'>{patient.description}</span>}
      {href && <ArrowUpRightIcon className='size-3.5 text-gray-400' />}
    </Tag>
  )
}

function MessageSendForm({ onSubmit }: {
  onSubmit(message: string): void
}) {
  return (
    <form
      id='message-send-form'
      method='POST'
      className='flex flex-row items-center h-16 rounded-xl bg-white w-full px-4'
      onSubmit={(event) => {
        const message = event.currentTarget.elements.namedItem(
          'message',
        ) as HTMLInputElement
        onSubmit(message.value)
        setTimeout(() => {
          ;(document.getElementById('message-send-form') as HTMLFormElement)
            .reset()
        }, 0)
      }}
    >
      <div>
        <button
          type='button'
          className='flex items-center justify-center text-gray-400 hover:text-gray-600'
        >
          <svg
            className='w-5 h-5'
            fill='none'
            stroke='currentColor'
            viewBox='0 0 24 24'
            xmlns='http://www.w3.org/2000/svg'
          >
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth={2}
              d='M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13'
            />
          </svg>
        </button>
      </div>
      <div className='flex-grow ml-4'>
        <div className='relative w-full'>
          <input
            type='text'
            name='message'
            className='flex w-full border rounded-xl focus:outline-none focus:border-indigo-300 pl-4 h-10'
            value={undefined}
            required
          />
          <button
            type='button'
            className='absolute flex items-center justify-center h-full w-12 right-0 top-0 text-gray-400 hover:text-gray-600'
          >
            <svg
              className='w-6 h-6'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
              xmlns='http://www.w3.org/2000/svg'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
              />
            </svg>
          </button>
        </div>
      </div>
      <div className='ml-4'>
        <button
          type='submit'
          className='flex items-center justify-center bg-indigo-500 hover:bg-indigo-600 rounded-xl text-white px-4 py-1 flex-shrink-0'
        >
          <span>Send</span>
          <span className='ml-2'>
            <svg
              className='w-4 h-4 transform rotate-45 -mt-px'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
              xmlns='http://www.w3.org/2000/svg'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M12 19l9 2-9-18-9 18 9-2zm0 0v-8'
              />
            </svg>
          </span>
        </button>
      </div>
    </form>
  )
}

export function ChatThread(
  { thread, patient, patient_href }: {
    thread: RenderedMessageThreadWithAllMessages
    patient?: RenderedPatient
    patient_href?: string
  },
) {
  const messages = useSignal(thread.messages)

  return (
    <div className='flex h-screen antialiased text-gray-800'>
      <div className='flex flex-row h-full w-full overflow-x-hidden'>
        <div className='flex flex-col flex-auto h-full p-6'>
          <div id='thread-subject' className='flex flex-col gap-1 pb-4'>
            <ThreadProperty icon={<UserIcon className='size-4' />} label='Patient'>
              {patient ? <PatientChip patient={patient} href={patient_href} /> : <span className='text-sm text-gray-400'>None</span>}
            </ThreadProperty>
            <ThreadProperty icon={<FlagIcon className='size-4' />} label='Priority'>
              <PriorityBadge priority={thread.priority} />
            </ThreadProperty>
          </div>
          <div className='flex flex-col flex-auto flex-shrink-0 rounded-2xl bg-gray-100 h-full p-4'>
            <div className='flex flex-col h-full overflow-x-auto mb-4'>
              <div className='flex flex-col h-full'>
                <div className='flex flex-col gap-6 p-3'>
                  {messages.value.map((message) => (
                    <SingleMessage
                      key={message.id}
                      message={message}
                      thread={thread}
                    />
                  ))}
                </div>
              </div>
            </div>
            <MessageSendForm
              onSubmit={(message: string) => {
                messages.value = [
                  {
                    read_by_me_at: null,
                    created_at: new Date(),
                    updated_at: new Date(),
                    thread_id: thread.id,
                    id: `new-${messages.value.length}`,
                    body: message,
                    read_by_others: [],
                    sender: thread.participants.find((p) => p.is_me)!,
                  },
                  ...messages.value,
                ]
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
