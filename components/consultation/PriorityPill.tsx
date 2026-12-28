import type { OrderPriority } from '../../shared/consultation/orders.ts'
import { priorityColors } from '../../shared/priorities.ts'
import cls from '../../util/cls.ts'

export function PriorityPill({ priority }: { priority: OrderPriority }) {
  const { bg, text } = priorityColors(priority)
  return <span className={cls('block w-max rounded-[60px] px-4 py-0.5 text-xs font-medium leading-5', bg, text)}>{priority}</span>
}
