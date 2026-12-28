import { OrderList } from '../../../../../../../../components/consultation/Orders.tsx'
import { StepHeading } from '../../../../../../../../components/consultation/StepHeading.tsx'
import { orders } from '../../../../../../../../db/models/dummy/orders.ts'
import AddOrder from '../../../../../../../../islands/consultation/AddOrder.tsx'
import { ConsultationOrder, orderBeingEdited } from '../../../../../../../../shared/consultation/orders.ts'
import type { OpenEncounterWorkflowGetContext, OpenEncounterWorkflowPostContext } from '../../../../../../../../types.ts'
import { assertOr404 } from '../../../../../../../../util/assertOr.ts'
import { completeAndProceedToNextStep, OpenEncounterWorkflowPage } from '../_middleware.tsx'

export const handler = {
  // deno-lint-ignore require-await
  async POST(ctx: OpenEncounterWorkflowPostContext) {
    const completing_step = completeAndProceedToNextStep(ctx)
    return completing_step
  },
}

function orderToEdit(url: URL, encounter_orders: ConsultationOrder[]) {
  const id = url.searchParams.get('edit')
  if (!id) return null
  const order = encounter_orders.find((order) => order.id === id)
  assertOr404(order, `No order ${id} was made during this encounter`)
  return orderBeingEdited(order)
}

export default OpenEncounterWorkflowPage(
  async function OrdersPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    const { trx, patient_encounter_id, open_encounter_pathname } = ctx.state
    const encounter_orders = await orders.findAll(trx, { patient_encounter_id })
    const orders_route = `${open_encounter_pathname}/consultation/orders`

    return (
      <div className='flex flex-col gap-3'>
        <StepHeading title='Orders'>
          <AddOrder
            search_route='/app/dummy/orders'
            orders_route={orders_route}
            save_route={`${orders_route}/save`}
            editing={orderToEdit(ctx.url, encounter_orders)}
          />
        </StepHeading>
        <OrderList orders={encounter_orders} orders_route={orders_route} />
      </div>
    )
  },
)
