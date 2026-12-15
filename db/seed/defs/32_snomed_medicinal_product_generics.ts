import { sql } from 'kysely'
import { define } from '../define.ts'
import { asText } from '../../helpers.ts'
import { chunk } from '../../../util/chunk.ts'
import capitalize from '../../../util/capitalize.ts'
import { HAS_ACTIVE_INGREDIENT } from '../../../shared/snomed_concepts.ts'
import { activeIngredientsDisplay } from '../../models/snomed_concept_medicinal_product.ts'

/*
  One row per medicinal product named for exactly its active ingredients ("Product containing only cetirizine"),
  with the terms it can be searched by:
    - ingredient: its display ("Amoxicillin + clavulanic acid") and every active description of each of its active ingredients
    - brand: the trade name of each of its brands, once per country the brand is available in
*/
export default define(
  ['snomed_medicinal_product_generics', 'snomed_medicinal_product_search_terms'],
  async (trx) => {
    const products = await trx
      .selectFrom('snomed_inferred_canonical_name_and_category as product')
      .where('product.category', '=', 'medicinal product')
      .where('product.name', 'like', 'Product containing only %')
      .select((eb) => [asText(eb, 'product.id').as('id'), 'product.name'])
      .execute()

    const generics = products.map(({ id, name }) => ({
      id,
      display: capitalize(activeIngredientsDisplay(name), { just_first: true }),
    }))

    for (const batch of chunk(generics, 1000)) {
      await trx.insertInto('snomed_medicinal_product_generics').values(batch).execute()
    }

    await sql`
      INSERT INTO snomed_medicinal_product_search_terms (generic_id, term, kind, country)
      SELECT generic.id, generic.display, 'ingredient', NULL
        FROM snomed_medicinal_product_generics generic
      UNION
      SELECT has_active_ingredient.source_id, snomed_description.term, 'ingredient', NULL
        FROM snomed_medicinal_product_generics generic
        JOIN snomed_relationship has_active_ingredient
          ON has_active_ingredient.source_id = generic.id
         AND has_active_ingredient.type_id = ${HAS_ACTIVE_INGREDIENT.id}
         AND has_active_ingredient.active
        JOIN snomed_description
          ON snomed_description.concept_id = has_active_ingredient.destination_id
         AND snomed_description.active
      UNION
      SELECT medications.snomed_concept_id, medications.trade_name, 'brand', medication_availabilities.country
        FROM snomed_medicinal_product_generics generic
        JOIN medications ON medications.snomed_concept_id = generic.id
        JOIN medication_availabilities ON medication_availabilities.medication_id = medications.id
    `.execute(trx)
  },
)
