import { Priority, priorityColors } from '../../shared/priorities.ts'
import cls from '../../util/cls.ts'

// How many of something are unread, in the color of the highest priority among them
export function PriorityCountBubble({ count, priority, className }: {
  count: number
  priority: Priority | null
  className?: string
}) {
  if (!count) return null
  const colors = priorityColors(priority)
  return (
    <span
      className={cls(
        'inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-xs font-medium',
        colors.bg,
        colors.text,
        className,
      )}
      aria-label={`${count} unread${priority ? `, ${priority}` : ''}`}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}
