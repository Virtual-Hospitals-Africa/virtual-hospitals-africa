import { Client } from 'pg'
import { assert } from 'std/assert/assert.ts'
import { opts } from '../db.ts'
import assertHasProperty from '../../util/assertHasProperty.ts'
import { isUUID } from '../../util/uuid.ts'

const CHANNEL = 'message_inserted'

export type SentMessage = { id: string; thread_id: string }

export type MessageSubscriber = {
  // A message was sent in one of the subscriber's threads, by anyone, from any app server
  onMessage(message: SentMessage): void
  // The connection listening for messages closed, so nothing more will arrive here
  onLost(): void
}

type MessagePubSub = {
  subscribe(employment_ids: string[], subscriber: MessageSubscriber): void
  unsubscribe(employment_ids: string[], subscriber: MessageSubscriber): void
  shutdown(): Promise<void>
}

// Kept on globalThis so a module reloaded in development doesn't open a second connection
const GLOBAL_KEY = '__vha_messagePubSub__'
const global_scope = globalThis as unknown as Record<typeof GLOBAL_KEY, Promise<MessagePubSub> | undefined>

// One connection per app server LISTENs for every message, and hands each to the pages its participants have open here
async function createMessagePubSub(): Promise<MessagePubSub> {
  const by_employment_id = new Map<string, Set<MessageSubscriber>>()
  const client = new Client(opts || {})
  await client.connect()
  await client.query(`LISTEN ${CHANNEL}`)

  client.on('notification', (event: { channel?: string; payload?: string }) => {
    if (event.channel !== CHANNEL) return
    assert(event.payload)
    const message = JSON.parse(event.payload)
    assertHasProperty(message, 'id')
    assertHasProperty(message, 'thread_id')
    assertHasProperty(message, 'employment_ids')
    assert(isUUID(message.id))
    assert(isUUID(message.thread_id))
    assert(Array.isArray(message.employment_ids))
    // A page open for someone with several employments in the thread hears of it once
    const subscribers = new Set<MessageSubscriber>(message.employment_ids.flatMap((employment_id: string) => [...by_employment_id.get(employment_id) ?? []]))
    for (const subscriber of subscribers) {
      try {
        subscriber.onMessage({ id: message.id, thread_id: message.thread_id })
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
    const subscribers = [...by_employment_id.values()].flatMap((set) => [...set])
    by_employment_id.clear()
    for (const subscriber of subscribers) subscriber.onLost()
  }
  client.on('error', onLost)
  client.on('end', () => onLost())

  return {
    subscribe(employment_ids, subscriber) {
      for (const employment_id of employment_ids) {
        assert(isUUID(employment_id))
        if (!by_employment_id.has(employment_id)) by_employment_id.set(employment_id, new Set())
        by_employment_id.get(employment_id)!.add(subscriber)
      }
    },
    unsubscribe(employment_ids, subscriber) {
      for (const employment_id of employment_ids) {
        const subscribers = by_employment_id.get(employment_id)
        subscribers?.delete(subscriber)
        if (!subscribers?.size) by_employment_id.delete(employment_id)
      }
    },
    async shutdown() {
      lost = true
      by_employment_id.clear()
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
