import PriorityBadge from '../../components/PriorityBadge.tsx'
import { ORDER_PRIORITIES, OrderPriority } from '../../shared/consultation/orders.ts'
import { PillRadios } from '../form/inputs/pill_radios.tsx'

export function PriorityRadios({ value, onSelect }: { value: OrderPriority | null; onSelect(priority: OrderPriority): void }) {
  return (
    <PillRadios
      legend='Priority'
      name='priority'
      options={ORDER_PRIORITIES}
      value={value}
      onSelect={onSelect}
      renderPill={(option) => <PriorityBadge priority={option} size='sm' />}
    />
  )
}
