import type { TrxOrDbOrQueryCreator } from '../../types.ts'
import { base, identity } from './_base.ts'
import { IS_A } from '../../shared/snomed_concepts.ts'
import { snomedConceptSelection } from './s_expression.ts'
import { Lang } from '../../shared/s_expression_schemas.ts'
import { ExpressionWrapper, sql } from 'kysely'
import { DB } from '../../db.d.ts'

type SearchTerms = {
  // deno-lint-ignore no-explicit-any
  snomed_concept: Lang['snomed_concept'] | ExpressionWrapper<DB, any, string>
}

/*
  The s_expression form of the relationship, as produced by the 'attribute' case of
  inverseSExpression. The root concept is omitted because every relationship selected
  here hangs off ATTRIBUTE, which is what the two-concept form parses back into.
*/
const attribute_s_expression = sql<string>`format(
  '(attribute (snomed_concept "%s" "%s") (snomed_concept "%s" "%s"))',
  rel_type.name,
  rel_type.category,
  rel_dest.name,
  rel_dest.category
)`

// A concrete value is stored as "#25"; its s_expression gives the bare number
const concrete_value_s_expression = sql<string>`format(
  '(attribute (snomed_concept "%s" "%s") %s)',
  rel_type.name,
  rel_type.category,
  substr(snomed_relationship_concrete_values.value, 2)
)`

/*
  Every attribute of the concept, with the relationship group it is in. Group 0 holds what is
  true of the concept as a whole. Each other group holds attributes that belong together: one
  ingredient of a drug with its strength, or one morphology of a disorder with its site.
*/
function attributesWithGroup(trx: TrxOrDbOrQueryCreator, { snomed_concept }: SearchTerms) {
  const relationships = trx
    .selectFrom('snomed_relationship')
    .innerJoin(
      'snomed_inferred_canonical_name_and_category as rel_type',
      'rel_type.id',
      'snomed_relationship.type_id',
    )
    .innerJoin(
      'snomed_inferred_canonical_name_and_category as rel_dest',
      'rel_dest.id',
      'snomed_relationship.destination_id',
    )
    .where('snomed_relationship.source_id', ...snomedConceptSelection(trx, snomed_concept))
    .where('snomed_relationship.active', '=', true)
    .where('snomed_relationship.type_id', '!=', IS_A.id)
    .select([
      sql<number>`snomed_relationship.relationship_group::int`.as('relationship_group'),
      attribute_s_expression.as('s_expression'),
    ])

  const concrete_values = trx
    .selectFrom('snomed_relationship_concrete_values')
    .innerJoin(
      'snomed_inferred_canonical_name_and_category as rel_type',
      'rel_type.id',
      'snomed_relationship_concrete_values.type_id',
    )
    .where('snomed_relationship_concrete_values.source_id', ...snomedConceptSelection(trx, snomed_concept))
    .where('snomed_relationship_concrete_values.active', '=', true)
    // Numbers. SNOMED allows text too, which no concept we read has
    .where('snomed_relationship_concrete_values.value', 'like', '#%')
    .select([
      sql<number>`snomed_relationship_concrete_values.relationship_group::int`.as('relationship_group'),
      concrete_value_s_expression.as('s_expression'),
    ])

  return relationships.unionAll(concrete_values)
}

export type PredefinedAttributeGroup = { relationship_group: number; s_expressions: string[] }

// One row per relationship group, in group order. Ordering by the s_expression orders by the attribute's name, then its value.
function baseQuery(trx: TrxOrDbOrQueryCreator, terms: SearchTerms) {
  return trx
    .selectFrom(attributesWithGroup(trx, terms).as('attributes'))
    .select([
      'attributes.relationship_group',
      sql<string[]>`array_agg(distinct attributes.s_expression order by attributes.s_expression)`.as('s_expressions'),
    ])
    .groupBy('attributes.relationship_group')
    .orderBy('attributes.relationship_group')
}

/*
  Every attribute in any group, each once. For asking about one attribute at a time, as in "which
  finding sites does this have?", which any group answers. It loses which attributes belong
  together, so it cannot say which site goes with which morphology, or which strength with which
  ingredient. Sorted in SQL, as the generated *_modifiers.ts files are.
*/
function attributesInAnyGroup(trx: TrxOrDbOrQueryCreator, terms: SearchTerms) {
  return trx
    .selectFrom(attributesWithGroup(trx, terms).as('attributes'))
    .select('attributes.s_expression')
    .distinct()
    .orderBy('attributes.s_expression')
}

export const snomed_predefined_attributes = base({
  top_level_table: 'snomed_relationship',
  baseQuery,
  formatResult: identity,
  attributesInAnyGroup,
  async sExpressions(trx: TrxOrDbOrQueryCreator, terms: SearchTerms): Promise<string[]> {
    const rows = await attributesInAnyGroup(trx, terms).execute()
    return rows.map(({ s_expression }) => s_expression)
  },
})
