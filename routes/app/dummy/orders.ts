import { orders } from '../../../db/models/dummy/orders.ts'
import { jsonSearchHandler } from '../../../util/jsonSearchHandler.ts'

export const handler = jsonSearchHandler(orders)
