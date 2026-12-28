import { useSignal } from '@preact/signals'
import { PillRadios } from '../../components/consultation/PillRadios.tsx'
import { PriorityPill } from '../../components/consultation/PriorityPill.tsx'
import { ORDER_PRIORITIES, OrderPriority } from '../../shared/consultation/orders.ts'

export default function PrioritySelection() {
  const priority = useSignal<OrderPriority | null>(null)
  return (
    <PillRadios
      legend='Priority'
      name='priority'
      options={ORDER_PRIORITIES}
      value={priority.value}
      onSelect={(option) => priority.value = option}
      renderPill={(option) => <PriorityPill priority={option} />}
    />
  )
}
