import { Client } from 'pg'
import { z } from 'zod'
import { opts } from '../db.ts'

// What the database announces about messaging, each to the employments it concerns (see the notify_* triggers)
const CHANNELS = {
  // A message was sent in a thread
  message_inserted: z.object({ id: z.uuid(), thread_id: z.uuid(), employment_ids: z.array(z.uuid()) }),
  // Someone read a message, or marked it unread
  message_reads_changed: z.object({ thread_id: z.uuid(), employment_ids: z.array(z.uuid()) }),
  // Something that decides a patient's priority changed, so threads about them may show another
  patient_threads_changed: z.object({ patient_id: z.uuid(), employment_ids: z.array(z.uuid()) }),
}

type Channel = keyof typeof CHANNELS

export type MessagingNotice =
  | { type: 'message_inserted'; id: string; thread_id: string }
  | { type: 'message_reads_changed'; thread_id: string }
  | { type: 'patient_threads_changed'; patient_id: string }

export type MessageSubscriber = {
  // Heard from any app server, about the subscriber's own threads
  onNotice(notice: MessagingNotice): void
  // The connection listening closed, so nothing more will arrive here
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

function isChannel(channel: string | undefined): channel is Channel {
  return !!channel && channel in CHANNELS
}

function noticeFrom(channel: Channel, payload: unknown): { notice: MessagingNotice; employment_ids: string[] } {
  switch (channel) {
    case 'message_inserted': {
      const { id, thread_id, employment_ids } = CHANNELS.message_inserted.parse(payload)
      return { notice: { type: channel, id, thread_id }, employment_ids }
    }
    case 'message_reads_changed': {
      const { thread_id, employment_ids } = CHANNELS.message_reads_changed.parse(payload)
      return { notice: { type: channel, thread_id }, employment_ids }
    }
    case 'patient_threads_changed': {
      const { patient_id, employment_ids } = CHANNELS.patient_threads_changed.parse(payload)
      return { notice: { type: channel, patient_id }, employment_ids }
    }
  }
}

// One connection per app server LISTENs for everything, and hands each notice to the pages of those it concerns
async function createMessagePubSub(): Promise<MessagePubSub> {
  const by_employment_id = new Map<string, Set<MessageSubscriber>>()
  const client = new Client(opts || {})
  await client.connect()
  for (const channel of Object.keys(CHANNELS)) await client.query(`LISTEN ${channel}`)

  client.on('notification', (event: { channel?: string; payload?: string }) => {
    if (!isChannel(event.channel)) return
    let heard: ReturnType<typeof noticeFrom>
    try {
      heard = noticeFrom(event.channel, JSON.parse(event.payload ?? 'null'))
    } catch (error) {
      // Thrown here it would take down the server, as nothing above catches it
      console.error('unreadable messaging notice', { event, error })
      return
    }
    const { notice, employment_ids } = heard
    // A page open for someone with several employments concerned hears it once
    const subscribers = new Set(employment_ids.flatMap((employment_id) => [...by_employment_id.get(employment_id) ?? []]))
    for (const subscriber of subscribers) {
      try {
        subscriber.onNotice(notice)
      } catch (error) {
        console.error('message subscriber threw', { notice, error })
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
    const subscribers = new Set([...by_employment_id.values()].flatMap((set) => [...set]))
    by_employment_id.clear()
    for (const subscriber of subscribers) subscriber.onLost()
  }
  client.on('error', onLost)
  client.on('end', () => onLost())

  return {
    subscribe(employment_ids, subscriber) {
      for (const employment_id of employment_ids) {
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
