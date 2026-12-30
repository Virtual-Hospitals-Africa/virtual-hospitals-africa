import { useSignal } from '@preact/signals'
import type { OrderPriority } from '../../shared/consultation/orders.ts'
import { PriorityRadios } from './PriorityRadios.tsx'

export default function PrioritySelection() {
  const priority = useSignal<OrderPriority | null>(null)
  return <PriorityRadios value={priority.value} onSelect={(option) => priority.value = option} />
}
