import { ComponentChildren, JSX } from 'preact'
import Avatar from '../../components/library/Avatar.tsx'
import { RenderedMessage, RenderedMessageThreadWithAllMessages } from '../../types.ts'
import { FlagIcon } from '../../components/library/icons/heroicons/outline.tsx'
import cls from '../../util/cls.ts'
import { initials } from '../../util/initials.ts'
import { useSignal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'
import PriorityBadge from '../../components/PriorityBadge.tsx'
import { MessagingPatientId } from '../../components/messaging/MessagingRecordPanel.tsx'
import { MessageBodyView } from '../../components/messaging/MessageBodyView.tsx'
import type { MessageMentionAttrs } from '../../shared/message_body.ts'
import { type LinkedRecord, messageContentsFromDocument } from '../../shared/message_contents.ts'
import { ReplyEditor, type SentReply } from '../messaging/drafts/MessageEditor.tsx'
import { onMessagingEvent, readThreadWhenLookedAt } from '../../util/messaging_events.ts'

// As in iMessage, a time is shown above a message that comes a while after the one before it,
// and messages one person sends in a row are grouped, with their avatar beside the last of them
const TIME_LABEL_AFTER_MS = 60 * 60 * 1000
const GROUP_WITHIN_MS = 5 * 60 * 1000

// A message sent from this page shows straight away, before the server has it, keeping what was written to retry with
type ShownMessage = RenderedMessage & { status?: 'sending' | 'sent' | 'failed'; reply?: SentReply }

type MessageRow = {
  message: ShownMessage
  time_label: string | null
  starts_group: boolean
  ends_group: boolean
}

function senderKey({ sender }: RenderedMessage): string {
  return sender.participant_id ?? 'system'
}

function timeLabel(at: Date): string {
  const time = at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const days_ago = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / (24 * 60 * 60 * 1000))
  if (days_ago === 0) return `Today ${time}`
  if (days_ago === 1) return `Yesterday ${time}`
  if (days_ago < 7) return `${at.toLocaleDateString([], { weekday: 'long' })} ${time}`
  return `${at.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}, ${time}`
}

function messageRows(messages: ShownMessage[]): MessageRow[] {
  const rows: MessageRow[] = []
  let previous: MessageRow | undefined
  for (const message of messages) {
    const at = new Date(message.created_at).getTime()
    const since_previous = previous ? at - new Date(previous.message.created_at).getTime() : Infinity
    const time_label = since_previous > TIME_LABEL_AFTER_MS ? timeLabel(new Date(message.created_at)) : null
    const continues_group = !!previous && !time_label && senderKey(previous.message) === senderKey(message) &&
      since_previous < GROUP_WITHIN_MS
    if (previous && !continues_group) previous.ends_group = true
    previous = { message, time_label, starts_group: !continues_group, ends_group: false }
    rows.push(previous)
  }
  if (previous) previous.ends_group = true
  return rows
}

// TODO support system messages
function SingleMessage({ row: { message, time_label, starts_group, ends_group }, linked_records, organization_id, retry }: {
  row: MessageRow
  linked_records: Record<string, LinkedRecord>
  organization_id?: string
  retry(): void
}) {
  const { is_me } = message.sender
  return (
    <div className={starts_group ? 'mt-4' : 'mt-1'}>
      {time_label && <div className='mt-2 mb-4 text-center text-xs font-medium text-gray-400'>{time_label}</div>}
      {/* Your own messages sit on the right, with your avatar outermost */}
      <div className={cls('flex items-end gap-3', is_me && 'flex-row-reverse')}>
        <a href={message.sender.href} className={cls('shrink-0', !ends_group && 'invisible')} aria-hidden={!ends_group}>
          <Avatar
            src={message.sender.avatar_url}
            initials={initials(message.sender.display)}
          />
        </a>
        <div className={cls('flex max-w-[70%] flex-col', is_me ? 'items-end' : 'items-start')}>
          <div
            className={cls(
              'rounded-2xl px-4 py-2 text-sm shadow-sm',
              is_me ? 'bg-indigo-500 text-white' : 'bg-white text-gray-900',
              message.status === 'sending' && 'opacity-70',
            )}
          >
            <MessageBodyView
              contents={message.body}
              linked_records={linked_records}
              organization_id={organization_id}
              tone={is_me ? 'on_dark' : 'on_light'}
            />
          </div>
          {message.status === 'sending' && <div className='mt-1 text-xs text-gray-400'>Sending…</div>}
          {message.status === 'failed' && (
            <button type='button' onClick={retry} className='mt-1 text-xs font-medium text-red-600 hover:underline'>
              Not sent. Tap to retry
            </button>
          )}
        </div>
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

function postReply(id: string, { body }: SentReply): Promise<boolean> {
  const form = new FormData()
  form.set('id', id)
  form.set('body', JSON.stringify(body))
  return fetch(location.pathname, { method: 'POST', body: form }).then((response) => response.ok, () => false)
}

export function ChatThread(
  { thread, mention_options = [], linked_records = {}, organization_id }: {
    thread: RenderedMessageThreadWithAllMessages
    // What a reply can @mention, from the patient's records
    mention_options?: MessageMentionAttrs[]
    // The records the thread's messages link to, as they stand now
    linked_records?: Record<string, LinkedRecord>
    // Where the reader works, for a thread about a patient, whose linked records open when clicked
    organization_id?: string
  },
) {
  // Records linked by messages that arrived live, as the server looked them up for this reader
  const live_records = useSignal<Record<string, LinkedRecord>>({})

  // A reply sent from this page links records from the mention options, before the server has looked them up
  const shown_records: Record<string, LinkedRecord> = {
    ...Object.fromEntries(mention_options.map(({ id, label }): [string, LinkedRecord] => [id, { visible: true, label, invalid_reason: null }])),
    ...linked_records,
    ...live_records.value,
  }

  // Oldest first, so the newest sits by the reply box as in a chat app
  const messages = useSignal<ShownMessage[]>([...thread.messages].reverse())

  // Messages sent in the thread arrive as they're sent, from anyone, including this reader in another tab.
  // One sent from this page arrives with the id it was shown with, and takes its place.
  useEffect(() =>
    onMessagingEvent((event) => {
      if (event.type !== 'message' || !event.in_open_thread) return
      const { message, linked_records } = event.in_open_thread
      live_records.value = { ...live_records.value, ...linked_records }
      const shown = messages.value.find(({ id }) => id === message.id)
      messages.value = shown
        ? messages.value.map((m) => m.id === message.id ? { ...message, status: 'sent', reply: m.reply } : m)
        : [...messages.value, message]
    }), [])

  useEffect(() => readThreadWhenLookedAt(thread.id), [])

  const scroller = useRef<HTMLDivElement>(null)
  const has_scrolled = useRef(false)

  // Opens on the newest message, and glides down to each one sent
  useEffect(() => {
    const element = scroller.current
    if (!element) return
    element.scrollTo({ top: element.scrollHeight, behavior: has_scrolled.current ? 'smooth' : 'auto' })
    has_scrolled.current = true
  }, [messages.value.length])

  function setStatus(id: string, status: ShownMessage['status']) {
    messages.value = messages.value.map((message) => message.id === id ? { ...message, status } : message)
  }

  // Shown straight away while it sends, and marked if it couldn't be, so it can be tried again
  async function send(reply: SentReply, id: string = crypto.randomUUID()) {
    if (messages.value.some((message) => message.id === id)) {
      setStatus(id, 'sending')
    } else {
      const now = new Date()
      messages.value = [
        ...messages.value,
        {
          read_by_me_at: null,
          created_at: now,
          updated_at: now,
          thread_id: thread.id,
          id,
          body: messageContentsFromDocument(reply.body),
          body_text: reply.body_text,
          reply,
          read_by_others: [],
          sender: thread.participants.find((p) => p.is_me)!,
          status: 'sending',
        },
      ]
    }
    const sent = await postReply(id, reply)
    // It may have arrived live while the response was on its way
    if (messages.value.find((message) => message.id === id)?.status !== 'sent') setStatus(id, sent ? 'sent' : 'failed')
  }

  return (
    <div className='flex min-h-0 flex-1 flex-col pb-4 text-gray-800 antialiased'>
      {
        /* A thread about a patient has their drawer beside it, which shows them and their live priority.
          A thread about no patient has only the priority its sender set. */
      }
      {!thread.patient_id && (
        <div id='thread-subject' className='flex shrink-0 flex-col gap-1 pb-3'>
          <ThreadProperty icon={<FlagIcon className='size-4' />} label='Priority'>
            <PriorityBadge priority={thread.priority} />
          </ThreadProperty>
        </div>
      )}
      <div className='flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-gray-50'>
        <div ref={scroller} className='min-h-0 flex-1 overflow-y-auto overscroll-contain'>
          <div id='thread-messages' className='flex flex-col px-4 pt-2 pb-4'>
            <MessagingPatientId.Provider value={thread.patient_id}>
              {messageRows(messages.value).map((row) => (
                <SingleMessage
                  key={row.message.id}
                  row={row}
                  linked_records={shown_records}
                  organization_id={organization_id}
                  retry={() => row.message.reply && send(row.message.reply, row.message.id)}
                />
              ))}
            </MessagingPatientId.Provider>
          </div>
        </div>
        <ReplyEditor mention_options={mention_options} onSend={(reply) => send(reply)} />
      </div>
    </div>
  )
}
