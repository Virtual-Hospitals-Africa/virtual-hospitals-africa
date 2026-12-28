import { OrderDetails } from '../../../../../../../../../components/consultation/Orders.tsx'
import { BackLink } from '../../../../../../../../../components/consultation/StepHeading.tsx'
import { StepButton } from '../../../../../../../../../components/consultation/StepButton.tsx'
import { orders } from '../../../../../../../../../db/models/dummy/orders.ts'
import { OpenEncounterWorkflowGetContext } from '../../../../../../../../../types.ts'
import { assertOr404 } from '../../../../../../../../../util/assertOr.ts'
import { getRequiredUUIDParam } from '../../../../../../../../../util/getParam.ts'
import { OpenEncounterWorkflowPage } from '../../_middleware.tsx'

export default OpenEncounterWorkflowPage(
  async function OrderPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    const { trx, patient_encounter_id, open_encounter_pathname } = ctx.state
    const id = getRequiredUUIDParam(ctx, 'order_id')
    const order = await orders.getById(trx, { patient_encounter_id, id })
    assertOr404(order, `No order ${id} was made during this encounter`)
    const orders_route = `${open_encounter_pathname}/consultation/orders`

    return {
      buttons: <StepButton id='edit-order' href={`${orders_route}?edit=${id}`}>Edit</StepButton>,
      children: (
        <div className='flex flex-col gap-3'>
          <BackLink href={orders_route}>Orders</BackLink>
          <OrderDetails order={order} />
        </div>
      ),
    }
  },
)
