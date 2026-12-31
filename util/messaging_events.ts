import type { MessagingEvent, UnreadSummary } from '../types.ts'

// One connection per page, shared by everything on it that shows messages: the Messaging link's bubble,
// the inbox, and the open thread. Opened by the bubble, which every logged-in page has.
//
// A page isn't always a new document: static/scripts/general.js submits forms with fetch and swaps the response's
// body into the document, and modules such as this one carry on from the page before. So the connection and
// its listeners belong to the body they were made for, and a new body connects afresh.

type Listener = (event: MessagingEvent) => void

let connection: { source: EventSource; page: HTMLElement } | undefined
let listeners: { listener: Listener; page: HTMLElement }[] = []
// What has arrived, for an island that starts listening after its first events, capped as a page can stay open for days
let heard: MessagingEvent[] = []
const HEARD_LIMIT = 100

function hear(event: MessagingEvent) {
  heard.push(event)
  if (heard.length > HEARD_LIMIT) heard.shift()
  // Islands of a page swapped away never unmount, so they're dropped here instead
  listeners = listeners.filter(({ page }) => page === document.body)
  for (const { listener } of listeners) listener(event)
}

// The page's thread, which the server sends in full
function openThreadId(): string | undefined {
  return location.pathname.match(/^\/app\/messaging\/threads\/([0-9a-f-]{36})$/)?.[1]
}

// Picks up after the newest message in the viewer's threads when the page was rendered
export function connectMessagingEvents(after: string | null) {
  if (typeof EventSource === 'undefined') return
  if (connection?.page === document.body) return
  connection?.source.close()
  heard = []

  const params = new URLSearchParams()
  if (after) params.set('after', after)
  const open_thread_id = openThreadId()
  if (open_thread_id) params.set('open_thread_id', open_thread_id)
  const source = new EventSource(`/app/messaging/events?${params}`)
  // Only the page's own connection is heard, not one closing from the page before
  source.onmessage = (message) => connection?.source === source && hear(JSON.parse(message.data))
  connection = { source, page: document.body }
}

export function onMessagingEvent(listener: Listener): () => void {
  const page = document.body
  // What this page's connection has already heard, should it have opened before this island listened
  if (connection?.page === page) { for (const event of heard) listener(event) }
  const entry = { listener, page }
  listeners.push(entry)
  return () => listeners = listeners.filter((other) => other !== entry)
}

// Whether the viewer is looking at this page, rather than at another tab or window with this one left open
function isLookedAt(): boolean {
  return document.visibilityState === 'visible' && document.hasFocus()
}

// A message for the viewer in the thread they're looking at, which is read as it arrives, so never counts as unread
export function isReadOnArrival(event: MessagingEvent): boolean {
  return event.type === 'message' && !!event.in_open_thread && !event.in_open_thread.message.read_by_me_at && isLookedAt()
}

// Marks the page's thread read as messages arrive in it, or once the viewer comes back to the page
export function readThreadWhenLookedAt(thread_id: string): () => void {
  const page = document.body
  let has_unread = false

  async function read() {
    // Islands of a page swapped away never unmount, and mustn't read a thread no longer shown
    if (document.body !== page) return stop()
    if (!has_unread || !isLookedAt()) return
    has_unread = false
    const form = new FormData()
    form.set('action', 'mark_read')
    form.set('thread_ids', JSON.stringify([thread_id]))
    const response = await fetch('/app/messaging/inbox', { method: 'POST', body: form, headers: { accept: 'application/json' } }).catch(() => null)
    if (!response?.ok) {
      // Tried again with the next message, or when the viewer next comes back
      has_unread = true
      return
    }
    const unread: UnreadSummary = await response.json()
    if (document.body === page) announceUnread(unread)
  }

  const stop_listening = onMessagingEvent((event) => {
    if (event.type !== 'message' || !event.in_open_thread || event.in_open_thread.message.read_by_me_at) return
    has_unread = true
    read()
  })
  function stop() {
    stop_listening()
    globalThis.removeEventListener('focus', read)
    document.removeEventListener('visibilitychange', read)
  }
  globalThis.addEventListener('focus', read)
  document.addEventListener('visibilitychange', read)
  return stop
}

// A change made on this page, such as marking threads read, told to the rest of it
export function announceUnread({ unread_count, highest_priority }: UnreadSummary) {
  hear({ type: 'unread', unread_count, highest_priority })
}
