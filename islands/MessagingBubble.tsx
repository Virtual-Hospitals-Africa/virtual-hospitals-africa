import { useEffect } from 'preact/hooks'
import { useSignal } from '@preact/signals'
import { PriorityCountBubble } from '../components/library/PriorityCountBubble.tsx'
import type { UnreadMessages, UnreadSummary } from '../types.ts'
import { connectMessagingEvents, isReadOnArrival, onMessagingEvent } from '../util/messaging_events.ts'
import cls from '../util/cls.ts'

// How many messages are unread and how urgent they are, kept live. It opens the page's connection for messages.
export function MessagingBubble({ after, className, ...initial }: UnreadMessages & { className?: string }) {
  const unread = useSignal<UnreadSummary>(initial)

  useEffect(() => {
    connectMessagingEvents(after)
    return onMessagingEvent((event) => {
      if (isReadOnArrival(event)) return
      if (event.type === 'unread' || event.type === 'message') unread.value = event
    })
  }, [])

  return (
    <PriorityCountBubble
      count={unread.value.unread_count}
      priority={unread.value.highest_priority}
      className={cls('messaging-unread-count', className)}
    />
  )
}
