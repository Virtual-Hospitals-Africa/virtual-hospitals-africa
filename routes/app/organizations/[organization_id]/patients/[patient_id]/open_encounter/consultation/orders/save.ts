import { postHandler } from '../../../../../../../../../backend/postHandler.ts'
import { orders } from '../../../../../../../../../db/models/dummy/orders.ts'
import { OrderPostBody, OrderSchema } from '../../../../../../../../../shared/consultation/orders.ts'
import { OpenEncounterWorkflowPostContext } from '../../../../../../../../../types.ts'
import { warning } from '../../../../../../../../../util/alerts.ts'
import { assertOr400 } from '../../../../../../../../../util/assertOr.ts'
import redirect from '../../../../../../../../../util/redirect.ts'

async function orderableOf(ctx: OpenEncounterWorkflowPostContext, { order_id, orderable_id }: OrderPostBody) {
  const { trx, patient_encounter_id } = ctx.state
  if (order_id) {
    const order = await orders.getById(trx, { patient_encounter_id, id: order_id })
    return order && order.orderable
  }
  return orderable_id ? await orders.getOrderable(trx, { id: orderable_id }) : null
}

export const handler = postHandler(
  OrderSchema,
  async (ctx: OpenEncounterWorkflowPostContext, form_values) => {
    const orderable = await orderableOf(ctx, form_values)
    assertOr400(orderable, 'No such order')

    const { type, name, specimens } = orderable
    const { specimen, priority, body_site, duration_days } = form_values
    if (type === 'laboratory') {
      assertOr400(specimen && specimens.includes(specimen), `${name} is not done on ${specimen}`)
      assertOr400(priority, 'Missing priority')
    }
    if (type === 'diagnostic_test') assertOr400(body_site, 'Missing body site')
    if (type === 'regime') assertOr400(duration_days, 'Missing duration')

    return redirect(warning('Sample data only, so this order was not saved', `${ctx.state.open_encounter_pathname}/consultation/orders`))
  },
)
