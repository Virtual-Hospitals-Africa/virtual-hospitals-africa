import { ConsultationOrder, ORDER_TYPE_LABELS } from '../../shared/consultation/orders.ts'
import compact from '../../util/compact.ts'
import { EmptyState } from '../library/EmptyState.tsx'
import { DetailLines, DetailsPanel } from '../library/DetailsPanel.tsx'
import { RecordRow, RecordRows } from '../library/RecordRow.tsx'

export function orderSummary({ orderable: { type }, note, priority }: ConsultationOrder) {
  return compact([ORDER_TYPE_LABELS[type].label, type === 'regime' ? note : priority]).join(' · ')
}

export function OrderList({ orders, orders_route }: { orders: ConsultationOrder[]; orders_route: string }) {
  if (!orders.length) return <EmptyState header='No orders yet' />
  return (
    <RecordRows>
      {orders.map((order) => <RecordRow key={order.id} href={`${orders_route}/${order.id}`} title={order.orderable.name} subtitle={orderSummary(order)} />)}
    </RecordRows>
  )
}

export function OrderDetails({ order }: { order: ConsultationOrder }) {
  const { orderable, ordered, specimen, body_site, priority, note, duration_days } = order
  const { label, note: note_label } = ORDER_TYPE_LABELS[orderable.type]
  return (
    <DetailsPanel title={orderable.name} done='Ordered' during='Orders' {...ordered} in_page>
      <DetailLines
        lines={[
          { label: 'Type', value: label },
          { label: 'Specimen', value: specimen },
          { label: 'Body site', value: body_site },
          { label: 'Priority', value: priority },
          { label: note_label, value: note },
          { label: 'Duration', value: duration_days && `${duration_days} days` },
        ]}
      />
    </DetailsPanel>
  )
}
