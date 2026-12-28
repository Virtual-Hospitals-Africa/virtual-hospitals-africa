import z from 'zod'
import type { Priority } from '../priorities.ts'

export const ORDER_TYPES = ['regime', 'laboratory', 'diagnostic_test'] as const
export type OrderType = typeof ORDER_TYPES[number]

export const ORDER_PRIORITIES = ['Non-urgent', 'Urgent', 'Very urgent', 'Emergency'] as const satisfies readonly Priority[]
export type OrderPriority = typeof ORDER_PRIORITIES[number]

export const ORDER_TYPE_LABELS: Record<OrderType, { label: string; search_title: string; search_placeholder: string; note: string }> = {
  regime: {
    label: 'Regime / therapy',
    search_title: 'Order regime / therapy',
    search_placeholder: 'Search regimes and therapies',
    note: 'Instructions',
  },
  laboratory: {
    label: 'Laboratory',
    search_title: 'Order laboratory test',
    search_placeholder: 'Search laboratory tests',
    note: 'Note for the laboratory',
  },
  diagnostic_test: {
    label: 'Diagnostic test',
    search_title: 'Order diagnostic test',
    search_placeholder: 'Search diagnostic tests',
    note: 'Clinical question',
  },
}

export const OrderSchema = z.object({
  // One of these: what is newly ordered, or the order being edited
  orderable_id: z.string().uuid().nullish(),
  order_id: z.string().uuid().nullish(),
  note: z.string().nullish(),
  specimen: z.string().nullish(),
  priority: z.enum(ORDER_PRIORITIES).nullish(),
  body_site: z.string().nullish(),
  duration_days: z.coerce.number().int().positive().nullish(),
})

export type OrderPostBody = z.infer<typeof OrderSchema>

// What can be ordered
export type Orderable = {
  id: string
  type: OrderType
  name: string
  description: string
  specimens: string[]
  body_site: string | null
}

export type OrderDetails = {
  note: string | null
  specimen: string | null
  priority: OrderPriority | null
  body_site: string | null
  duration_days: number | null
}

export type ConsultationOrder = OrderDetails & {
  id: string
  orderable: Orderable
  ordered: {
    by: string
    organization_name: string
    at: string
  }
}

export type OrderToEnter = OrderDetails & {
  orderable_id: string | null
  order_id: string | null
  orderable: Orderable
}

export function toOrder(orderable: Orderable): OrderToEnter {
  return {
    orderable_id: orderable.id,
    order_id: null,
    orderable,
    note: null,
    specimen: orderable.specimens.length === 1 ? orderable.specimens.at(0) ?? null : null,
    priority: null,
    body_site: orderable.body_site,
    duration_days: null,
  }
}

export function orderBeingEdited({ id, orderable, note, specimen, priority, body_site, duration_days }: ConsultationOrder): OrderToEnter {
  return { orderable_id: null, order_id: id, orderable, note, specimen, priority, body_site, duration_days }
}
