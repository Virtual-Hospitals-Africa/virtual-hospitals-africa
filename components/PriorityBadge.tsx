import Badge, { BadgeProps } from './library/Badge.tsx'
import cls from '../util/cls.ts'
import { Priority, priorityColors } from '../shared/priorities.ts'
import { nobreak } from '../util/nobreak.ts'

export default function PriorityBadge({ priority, size }: { priority: Priority | null; size?: BadgeProps['size'] }) {
  const colors = priorityColors(priority)
  return (
    <Badge
      content={nobreak(priority ?? 'Undetermined')}
      size={size}
      classNames={cls(colors.bg, colors.text)}
    />
  )
}
