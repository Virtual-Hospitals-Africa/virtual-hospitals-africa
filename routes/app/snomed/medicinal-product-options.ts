import type { LoggedInHealthWorkerContext } from '../../../types.ts'
import { snomed_concept_medicinal_product_options } from '../../../db/models/snomed_concept_medicinal_product_options.ts'
import { assertOr400 } from '../../../util/assertOr.ts'
import { json } from '../../../util/responses.ts'
import { isUUID } from '../../../util/uuid.ts'

/*
  The forms, routes and strengths a medicinal product comes in, given either its
  snomed_concept_id or its name (which is what a medication's s-expression carries).
  Given the medication_id of one of its brands, those that brand comes in.
*/
export const handler = {
  async GET(ctx: LoggedInHealthWorkerContext) {
    const snomed_concept_id = ctx.url.searchParams.get('snomed_concept_id')
    const name = ctx.url.searchParams.get('name')
    const medication_id = ctx.url.searchParams.get('medication_id') ?? undefined
    assertOr400(snomed_concept_id || name, 'Must provide the snomed_concept_id or name of a medicinal product')
    assertOr400(!snomed_concept_id || /^\d+$/.test(snomed_concept_id), 'snomed_concept_id must be a SNOMED concept id')
    assertOr400(!medication_id || isUUID(medication_id), 'medication_id must be a uuid')

    const options = await snomed_concept_medicinal_product_options.findAll(
      ctx.state.trx,
      snomed_concept_id ? { medicinal_product_id: snomed_concept_id, medication_id } : { medicinal_product_name: name!, medication_id },
    )
    return json({ options })
  },
}
