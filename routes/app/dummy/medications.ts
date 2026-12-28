import { prescriptions } from '../../../db/models/dummy/prescriptions.ts'
import { jsonSearchHandler } from '../../../util/jsonSearchHandler.ts'

export const handler = jsonSearchHandler(prescriptions)
