import { LoggedInHealthWorkerContext, MessagingEvent } from '../../../types.ts'
import { message_threads } from '../../../db/models/message_threads.ts'
import { message_pub_sub, type MessageSubscriber, type SentMessage } from '../../../db/models/message_pub_sub.ts'
import { linkedRecords } from '../../../backend/message_contents.ts'
import { assertOr400 } from '../../../util/assertOr.ts'
import { isUUID } from '../../../util/uuid.ts'

// Proxies close a connection that stays quiet too long
const KEEP_ALIVE_MS = 25 * 1000

/**
 * Server-sent events for one page: each message sent in the viewer's threads, for the inbox and the Messaging
 * link's bubble, and in full for the thread the page shows (?open_thread_id=), which the viewer reads as it arrives.
 * The page passes the newest message it knew of when rendered as ?after=, and EventSource sends Last-Event-ID
 * when it reconnects, so messages sent while it wasn't listening arrive too.
 */
export const handler = {
  async GET(ctx: LoggedInHealthWorkerContext) {
    const { trx, health_worker } = ctx.state
    const employee_ids = health_worker.organizations.map((e) => e.employment_id)
    assertOr400(employee_ids.length, 'Must complete onboarding first')

    const open_thread_id = ctx.url.searchParams.get('open_thread_id')
    // Only a participant may follow a thread, which this checks
    if (open_thread_id) {
      assertOr400(isUUID(open_thread_id), 'open_thread_id must be a UUID')
      await message_threads.getOneForHealthWorker(trx, health_worker, open_thread_id)
    }
    let after = ctx.req.headers.get('Last-Event-ID') || ctx.url.searchParams.get('after')
    if (after) assertOr400(isUUID(after), 'after must be a message id')

    const pub_sub = await message_pub_sub.connect()
    const encoder = new TextEncoder()
    let subscriber: MessageSubscriber | undefined
    let keep_alive: ReturnType<typeof setInterval> | undefined

    // What the page should hear of these messages, all sent in the viewer's threads
    async function eventsFor(sent: SentMessage[]): Promise<{ id: string; event: MessagingEvent }[]> {
      const in_open_thread = sent.filter(({ thread_id }) => thread_id === open_thread_id)
      // The viewer is looking at the thread, so has read what arrives in it
      if (in_open_thread.length) await message_threads.markRead(trx, { thread_ids: [open_thread_id!], employee_ids })

      const [threads, unread_count, open_thread] = await Promise.all([
        message_threads.getForHealthWorker(trx, health_worker, { archived: 'any', thread_ids: [...new Set(sent.map(({ thread_id }) => thread_id))] }),
        message_threads.countUnread(trx, { employee_ids }),
        in_open_thread.length ? message_threads.getOneForHealthWorker(trx, health_worker, open_thread_id!) : null,
      ])
      const open_messages = open_thread?.messages.filter(({ id }) => in_open_thread.some((sent) => sent.id === id)) ?? []
      const linked_records = open_thread && open_messages.length
        ? await linkedRecords(trx, { contents_of_messages: open_messages.map(({ body }) => body), employment_id: open_thread.my_employment_id })
        : {}

      return sent.flatMap(({ id, thread_id }) => {
        const thread = threads.find((thread) => thread.id === thread_id)
        if (!thread) return []
        const message = open_messages.find((message) => message.id === id)
        return [{
          id,
          event: { type: 'message', unread_count, thread, in_open_thread: message && { message, linked_records } },
        }]
      })
    }

    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false
        const close = () => {
          if (closed) return
          closed = true
          pub_sub.unsubscribe(employee_ids, subscriber!)
          clearInterval(keep_alive)
          try {
            controller.close()
          } catch {
            // Already closed by the browser going away
          }
        }
        const send = (event: MessagingEvent, id?: string) =>
          !closed && controller.enqueue(encoder.encode(`${id ? `id: ${id}\n` : ''}data: ${JSON.stringify(event)}\n\n`))

        // Sends what was sent since the newest message the page has, one look at a time so none is sent twice
        let sending = Promise.resolve()
        const sendNew = (notified?: SentMessage) =>
          sending = sending.then(async () => {
            if (closed) return
            const sent = after ? await message_threads.messagesSince(trx, { employee_ids, after_message_id: after }) : notified ? [notified] : []
            if (!sent.length) return
            after = sent.at(-1)!.id
            for (const { id, event } of await eventsFor(sent)) send(event, id)
          }).catch((error) => {
            console.error('messaging events failed', { error })
            close()
          })

        subscriber = { onMessage: sendNew, onLost: close }
        pub_sub.subscribe(employee_ids, subscriber)
        keep_alive = setInterval(() => !closed && controller.enqueue(encoder.encode(': keep-alive\n\n')), KEEP_ALIVE_MS)
        ctx.req.signal.addEventListener('abort', close)

        // The count as it stands now, as the page may have been rendered a while ago, then whatever was sent since
        sending = message_threads.countUnread(trx, { employee_ids })
          .then((unread_count) => void send({ type: 'unread', unread_count }))
        sendNew()
      },
      cancel() {
        if (subscriber) pub_sub.unsubscribe(employee_ids, subscriber)
        clearInterval(keep_alive)
      },
    })

    return new Response(body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        // Stops nginx holding the stream back
        'X-Accel-Buffering': 'no',
      },
    })
  },
}
