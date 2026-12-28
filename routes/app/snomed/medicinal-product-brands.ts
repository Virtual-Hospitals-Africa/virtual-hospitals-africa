import type { LoggedInHealthWorkerContext } from '../../../types.ts'
import { snomed_concept_medicinal_product_brands } from '../../../db/models/snomed_concept_medicinal_product_brands.ts'
import { snomed_concept_medicinal_product_options } from '../../../db/models/snomed_concept_medicinal_product_options.ts'
import { assertOr400 } from '../../../util/assertOr.ts'
import compact from '../../../util/compact.ts'
import { json } from '../../../util/responses.ts'
import uniq from '../../../util/uniq.ts'

/*
  The brands a medicinal product is sold as, given either its snomed_concept_id or its name,
  each listed once for each form, strength and container volume it is registered in. With them are
  the clinical drugs they were found to be, a few of which are of another medicinal product.
*/
export const handler = {
  async GET(ctx: LoggedInHealthWorkerContext) {
    const snomed_concept_id = ctx.url.searchParams.get('snomed_concept_id')
    const name = ctx.url.searchParams.get('name')
    assertOr400(snomed_concept_id || name, 'Must provide the snomed_concept_id or name of a medicinal product')
    assertOr400(!snomed_concept_id || /^\d+$/.test(snomed_concept_id), 'snomed_concept_id must be a SNOMED concept id')

    const brands = await snomed_concept_medicinal_product_brands.findAll(
      ctx.state.trx,
      snomed_concept_id ? { medicinal_product_id: snomed_concept_id } : { medicinal_product_name: name! },
    )
    const clinical_drug_ids = uniq(compact(brands.map((brand) => brand.clinical_drug_id)))
    const clinical_drugs = clinical_drug_ids.length ? await snomed_concept_medicinal_product_options.getByIds(ctx.state.trx, clinical_drug_ids) : []
    return json({ brands, clinical_drugs })
  },
}
