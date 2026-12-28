import type { SnomedCategory } from '../../db.d.ts'
import type { TrxOrDbOrQueryCreator } from '../../types.ts'
import { base, identity } from './_base.ts'

type SearchTerms = {
  name: string
  category: SnomedCategory
}

// A name and category together identify one concept, so selectSingleId gives a concept's id as a subquery
export const snomed_inferred_canonical_name_and_category = base({
  top_level_table: 'snomed_inferred_canonical_name_and_category',
  baseQuery: (trx: TrxOrDbOrQueryCreator, { name, category }: SearchTerms) =>
    trx
      .selectFrom('snomed_inferred_canonical_name_and_category')
      .where('snomed_inferred_canonical_name_and_category.name', '=', name)
      .where('snomed_inferred_canonical_name_and_category.category', '=', category)
      .select([
        'snomed_inferred_canonical_name_and_category.id',
        'snomed_inferred_canonical_name_and_category.name',
        'snomed_inferred_canonical_name_and_category.category',
      ]),
  formatResult: identity,
})
