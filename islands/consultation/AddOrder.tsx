import { useSignal } from '@preact/signals'
import { PillRadios } from '../../components/consultation/PillRadios.tsx'
import { PriorityPill } from '../../components/consultation/PriorityPill.tsx'
import { Button } from '../../components/library/Button.tsx'
import { CancelSave } from '../../components/library/modals/CancelSave.tsx'
import {
  ORDER_PRIORITIES,
  ORDER_TYPE_LABELS,
  ORDER_TYPES,
  Orderable,
  OrderPostBody,
  OrderToEnter,
  OrderType,
  toOrder,
} from '../../shared/consultation/orders.ts'
import { Select } from '../form/inputs/select.tsx'
import { TextInput } from '../form/inputs/text.tsx'
import { TextArea } from '../form/inputs/textarea.tsx'
import { StandardModal, StandardModalForm } from '../StandardModal.tsx'
import { SearchModal } from './SearchModal.tsx'
import { Sheet, SheetOption } from './Sheet.tsx'
import { useSave } from './useSave.ts'

type AddOrderProps = {
  search_route: string
  orders_route: string
  save_route: string
  editing: OrderToEnter | null
}

function OrderModalContents({ order, onSave, onCancel }: {
  order: OrderToEnter
  onSave(body: OrderPostBody): void
  onCancel(): void
}) {
  const { orderable_id, order_id, orderable: { type, name, specimens } } = order
  const specimen = useSignal(order.specimen ?? '')
  const priority = useSignal(order.priority)
  const body_site = useSignal(order.body_site ?? '')
  const duration_days = useSignal(order.duration_days ? String(order.duration_days) : '')
  const note = useSignal(order.note ?? '')

  return (
    <StandardModalForm
      id='order-form'
      title={`${order_id ? 'Edit' : 'Order'} ${name}`}
      onSubmit={() =>
        onSave({
          orderable_id,
          order_id,
          specimen: specimen.value || null,
          priority: priority.value,
          body_site: body_site.value || null,
          duration_days: duration_days.value ? Number(duration_days.value) : null,
          note: note.value || null,
        })}
      footer={<CancelSave save_id='order-modal-save' onCancel={onCancel} />}
    >
      {type === 'laboratory' && (
        <>
          <Select
            name={null}
            id='order-form-specimen'
            label='Specimen'
            required
            onChange={(event) => specimen.value = event.currentTarget.value}
          >
            <option value=''>Select</option>
            {specimens.map((option) => <option key={option} value={option} selected={option === specimen.value}>{option}</option>)}
          </Select>
          <PillRadios
            legend='Priority'
            name='priority'
            options={ORDER_PRIORITIES}
            value={priority.value}
            onSelect={(option) => priority.value = option}
            renderPill={(option) => <PriorityPill priority={option} />}
          />
        </>
      )}
      {type === 'diagnostic_test' && (
        <TextInput
          name={null}
          id='order-form-body-site'
          label='Body site'
          value={body_site.value}
          required
          onInput={(event) => body_site.value = event.currentTarget.value}
        />
      )}
      <TextArea
        name={null}
        label={ORDER_TYPE_LABELS[type].note}
        value={note.value}
        onInput={(event) => note.value = event.currentTarget.value}
      />
      {type === 'regime' && (
        <TextInput
          name={null}
          id='order-form-duration'
          label='Duration'
          inputmode='numeric'
          pattern='\d+'
          suffix='days'
          value={duration_days.value}
          required
          onInput={(event) => duration_days.value = event.currentTarget.value}
        />
      )}
    </StandardModalForm>
  )
}

export default function AddOrder({ search_route, orders_route, save_route, editing }: AddOrderProps) {
  const choosing_type = useSignal(false)
  // Kept as the search closes, so its title does not change on the way out
  const type = useSignal<OrderType>('laboratory')
  const searching = useSignal(false)
  const order = useSignal(editing)
  const save = useSave({
    then_visit: orders_route,
    onFailure() {
      order.value = null
    },
  })
  const { search_title, search_placeholder } = ORDER_TYPE_LABELS[type.value]

  return (
    <>
      <Button id='add-order' type='button' size='sm' className='px-4!' onClick={() => choosing_type.value = true}>+ Add</Button>
      <Sheet open={choosing_type.value} title='Add an order' onClose={() => choosing_type.value = false}>
        {ORDER_TYPES.map((order_type) => (
          <SheetOption
            key={order_type}
            id={`add-order-${order_type}`}
            title={ORDER_TYPE_LABELS[order_type].label}
            onSelect={() => {
              choosing_type.value = false
              type.value = order_type
              searching.value = true
            }}
          />
        ))}
      </Sheet>
      <SearchModal<Orderable>
        open={searching.value}
        title={search_title}
        placeholder={search_placeholder}
        search_route={`${search_route}?type=${type.value}`}
        onClose={() => searching.value = false}
        onSelect={(orderable) => {
          searching.value = false
          order.value = toOrder(orderable)
        }}
      />
      <StandardModal open={!!order.value} onClose={() => order.value = null}>
        {order.value && (
          <OrderModalContents
            order={order.value}
            onSave={(body) => save(save_route, body)}
            onCancel={() => order.value = null}
          />
        )}
      </StandardModal>
    </>
  )
}
