import { Client } from 'pg'
import { assert } from 'std/assert/assert.ts'
import { opts } from '../db.ts'
import assertHasProperty from '../../util/assertHasProperty.ts'
import { isUUID } from '../../util/uuid.ts'

const CHANNEL = 'message_inserted'

export type MessageSubscriber = {
  // A message was sent in the thread, by anyone, from any app server
  onMessage(message_id: string): void
  // The connection listening for messages closed, so nothing more will arrive here
  onLost(): void
}

type MessagePubSub = {
  subscribe(thread_id: string, subscriber: MessageSubscriber): void
  unsubscribe(thread_id: string, subscriber: MessageSubscriber): void
  shutdown(): Promise<void>
}

// Kept on globalThis so a module reloaded in development doesn't open a second connection
const GLOBAL_KEY = '__vha_messagePubSub__'
const global_scope = globalThis as unknown as Record<typeof GLOBAL_KEY, Promise<MessagePubSub> | undefined>

// One connection per app server LISTENs for every message, and hands each to the threads open on this server
async function createMessagePubSub(): Promise<MessagePubSub> {
  const by_thread_id = new Map<string, Set<MessageSubscriber>>()
  const client = new Client(opts || {})
  await client.connect()
  await client.query(`LISTEN ${CHANNEL}`)

  client.on('notification', (event: { channel?: string; payload?: string }) => {
    if (event.channel !== CHANNEL) return
    assert(event.payload)
    const message = JSON.parse(event.payload)
    assertHasProperty(message, 'id')
    assertHasProperty(message, 'thread_id')
    assert(isUUID(message.id))
    assert(isUUID(message.thread_id))
    for (const subscriber of by_thread_id.get(message.thread_id) ?? []) {
      try {
        subscriber.onMessage(message.id)
      } catch (error) {
        console.error('message subscriber threw', { message, error })
      }
    }
  })

  // The next subscriber connects afresh; those subscribed now are told, so their browsers reconnect
  let lost = false
  const onLost = (error?: unknown) => {
    if (lost) return
    lost = true
    if (error) console.error('message pub/sub connection lost', error)
    global_scope[GLOBAL_KEY] = undefined
    const subscribers = [...by_thread_id.values()].flatMap((set) => [...set])
    by_thread_id.clear()
    for (const subscriber of subscribers) subscriber.onLost()
  }
  client.on('error', onLost)
  client.on('end', () => onLost())

  return {
    subscribe(thread_id, subscriber) {
      assert(isUUID(thread_id))
      if (!by_thread_id.has(thread_id)) by_thread_id.set(thread_id, new Set())
      by_thread_id.get(thread_id)!.add(subscriber)
    },
    unsubscribe(thread_id, subscriber) {
      const subscribers = by_thread_id.get(thread_id)
      subscribers?.delete(subscriber)
      if (!subscribers?.size) by_thread_id.delete(thread_id)
    },
    async shutdown() {
      lost = true
      by_thread_id.clear()
      client.removeAllListeners()
      await client.end()
    },
  }
}

export const message_pub_sub = {
  connect(): Promise<MessagePubSub> {
    global_scope[GLOBAL_KEY] ||= createMessagePubSub().catch((error) => {
      global_scope[GLOBAL_KEY] = undefined
      throw error
    })
    return global_scope[GLOBAL_KEY]
  },
  async close() {
    if (!global_scope[GLOBAL_KEY]) return
    const pub_sub = await global_scope[GLOBAL_KEY]
    global_scope[GLOBAL_KEY] = undefined
    await pub_sub.shutdown()
  },
}
