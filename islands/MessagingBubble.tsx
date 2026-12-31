import { useEffect } from 'preact/hooks'
import { useSignal } from '@preact/signals'
import { connectMessagingEvents, isReadOnArrival, onMessagingEvent } from '../util/messaging_events.ts'
import cls from '../util/cls.ts'

// How many inbox conversations have something unread, kept live. It opens the page's connection for messages.
export function MessagingBubble({ count, after, className }: {
  count: number
  // The newest message in the viewer's threads when the page was rendered
  after: string | null
  className?: string
}) {
  const unread_count = useSignal(count)

  useEffect(() => {
    connectMessagingEvents(after)
    return onMessagingEvent((event) => {
      if (isReadOnArrival(event)) return
      if (event.type === 'unread' || event.type === 'message') unread_count.value = event.unread_count
    })
  }, [])

  if (!unread_count.value) return null

  return (
    <span
      className={cls(
        'messaging-unread-count inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-xs font-medium bg-indigo-600 text-white',
        className,
      )}
      aria-label={`${unread_count.value} unread`}
    >
      {unread_count.value > 99 ? '99+' : unread_count.value}
    </span>
  )
}
