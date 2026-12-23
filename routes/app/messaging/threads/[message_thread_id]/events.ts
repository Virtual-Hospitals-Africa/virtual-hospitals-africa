import { LoggedInHealthWorkerContext, ThreadEvent } from '../../../../../types.ts'
import { message_threads } from '../../../../../db/models/message_threads.ts'
import { message_pub_sub, type MessageSubscriber } from '../../../../../db/models/message_pub_sub.ts'
import { getRequiredUUIDParam } from '../../../../../util/getParam.ts'
import { linkedRecords } from '../../../../../backend/message_contents.ts'

// Proxies close a connection that stays quiet too long
const KEEP_ALIVE_MS = 25 * 1000

/**
 * Server-sent events for a thread open in the browser: each message sent in it, rendered for the reader.
 * The browser passes the newest message it has as ?after=, and EventSource sends Last-Event-ID when it reconnects,
 * so messages sent while it was away arrive too.
 */
export const handler = {
  async GET(ctx: LoggedInHealthWorkerContext) {
    const thread_id = getRequiredUUIDParam(ctx, 'message_thread_id')
    const { trx, health_worker } = ctx.state
    const employee_ids = health_worker.organizations.map((e) => e.employment_id)

    // Only a participant may listen, which this checks
    const thread = await message_threads.getOneForHealthWorker(trx, health_worker, thread_id)
    let after = ctx.req.headers.get('Last-Event-ID') || ctx.url.searchParams.get('after') ||
      thread.messages.at(0)?.id

    const pub_sub = await message_pub_sub.connect()
    const encoder = new TextEncoder()
    let subscriber: MessageSubscriber | undefined
    let keep_alive: ReturnType<typeof setInterval> | undefined

    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false
        const close = () => {
          if (closed) return
          closed = true
          pub_sub.unsubscribe(thread_id, subscriber!)
          clearInterval(keep_alive)
          try {
            controller.close()
          } catch {
            // Already closed by the browser going away
          }
        }

        // Sends what was sent since the last message this browser has, one look at a time so none is sent twice
        let sending = Promise.resolve()
        const sendNew = () =>
          sending = sending.then(async () => {
            if (closed) return
            const { messages, my_employment_id } = await message_threads.getOneForHealthWorker(trx, health_worker, thread_id)
            // Newest first; a cursor this thread doesn't have means the browser has nothing to catch up on
            const after_index = messages.findIndex((message) => message.id === after)
            const new_messages = (after_index === -1 ? [] : messages.slice(0, after_index)).reverse()
            after = messages.at(0)?.id ?? after
            if (!new_messages.length || closed) return

            // The reader is looking at the thread, so has read what arrives in it
            await message_threads.markRead(trx, { thread_ids: [thread_id], employee_ids })
            const linked_records = await linkedRecords(trx, {
              contents_of_messages: new_messages.map(({ body }) => body),
              employment_id: my_employment_id,
            })
            for (const message of new_messages) {
              const event: ThreadEvent = { message, linked_records }
              controller.enqueue(encoder.encode(`id: ${message.id}\ndata: ${JSON.stringify(event)}\n\n`))
            }
          }).catch((error) => {
            console.error('thread events failed', { thread_id, error })
            close()
          })

        subscriber = { onMessage: sendNew, onLost: close }
        pub_sub.subscribe(thread_id, subscriber)
        keep_alive = setInterval(() => !closed && controller.enqueue(encoder.encode(': keep-alive\n\n')), KEEP_ALIVE_MS)
        ctx.req.signal.addEventListener('abort', close)

        // Comments open the stream at once, then catch up on anything sent between the page loading and now
        controller.enqueue(encoder.encode(': connected\n\n'))
        sendNew()
      },
      cancel() {
        if (subscriber) pub_sub.unsubscribe(thread_id, subscriber)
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
