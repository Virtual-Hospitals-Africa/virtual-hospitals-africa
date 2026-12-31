import { useEffect } from 'preact/hooks'
import { useSignal } from '@preact/signals'
import { PriorityCountBubble } from '../components/library/PriorityCountBubble.tsx'
import type { Priority } from '../shared/priorities.ts'

export function NotificationBubble(props: { count: number; priority: Priority | null }) {
  const count = useSignal(props.count)
  const priority = useSignal<Priority | null>(props.priority)

  useEffect(() => {
    function listener(event: Event) {
      if (!(event instanceof CustomEvent)) return
      if (event.detail?.type !== 'notification_summary') return
      count.value = event.detail.unread_count
      priority.value = event.detail.highest_priority
    }
    self.addEventListener('notification', listener)
    return () => {
      self.removeEventListener('notification', listener)
    }
  }, [])

  return <PriorityCountBubble count={count.value} priority={priority.value} className='count ml-auto' />
}
