import { sql } from 'kysely'
import { IdSelectable, TrxOrDbOrQueryCreator } from '../../types.ts'
import { base, identity } from './_base.ts'
import { SnomedCategory } from '../../db.d.ts'
import { idSelection } from '../helpers.ts'
import { ASSOCIATED_FINDING, CHRONIC, CLINICAL_COURSE, FINDING_CONTEXT, KNOWN_ABSENT } from '../../shared/snomed_concepts.ts'

type SearchTerms = {
  snomed_concept_id?: IdSelectable
  search?: string
  chronic?: boolean
  category?: SnomedCategory
}

export const FINDING_LIKE_CATEGORIES: SnomedCategory[] = [
  'finding' as const,
  'disorder' as const,
  'morphologic abnormality' as const,
  'situation' as const,
  'event' as const,
]

function baseQuery(trx: TrxOrDbOrQueryCreator, terms: SearchTerms) {
  // A concept a rule asks about, as a finding or as a condition, or any of its descendants
  const has_rule_boost = sql<boolean>`(
    exists (
      select 1
      from snomed_concept_active_descendants_realized adr
      join due_to_findings df on df.specific_snomed_concept_id = adr.ancestor_id
      where adr.descendant_id = snomed_inferred_canonical_name_and_category.id
    )
    or exists (
      select 1
      from snomed_concept_active_descendants_realized adr
      join due_to_conditions dc on dc.specific_snomed_concept_id = adr.ancestor_id
      where adr.descendant_id = snomed_inferred_canonical_name_and_category.id
    )
  )`

  const best_similarity = terms.search
    ? sql<number>`
    max(similarity(${terms.search}, term)) - (case
      when snomed_inferred_canonical_name_and_category.category = 'morphologic abnormality'
        then 0.9
      when snomed_inferred_canonical_name_and_category.category = 'event'
        then 0.7
      else 0
    end) + (case when ${has_rule_boost} then 0.4 else 0 end)
  `
    : sql<number>`(case when ${has_rule_boost} then 0.4 else 0 end)`

  let query = trx
    .selectFrom('snomed_concept_finding_like')
    .innerJoin(
      'snomed_inferred_canonical_name_and_category',
      'snomed_inferred_canonical_name_and_category.id',
      'snomed_concept_finding_like.id',
    )
    .leftJoin(
      'snomed_inferred_canonical_name_and_category as preferred_category_of_same_name',
      (join) =>
        FINDING_LIKE_CATEGORIES
          ? join.on((eb) =>
            eb.or(
              FINDING_LIKE_CATEGORIES!.slice(1).flatMap((category, i) => {
                const higher_ranking_categories = FINDING_LIKE_CATEGORIES!.slice(0, i + 1)
                return higher_ranking_categories.map((higher_ranking_category) =>
                  eb.and([
                    eb('preferred_category_of_same_name.name', '=', eb.ref('snomed_inferred_canonical_name_and_category.name')),
                    eb('snomed_inferred_canonical_name_and_category.category', '=', category),
                    eb('preferred_category_of_same_name.category', '=', higher_ranking_category),
                  ])
                )
              }),
            )
          )
          : join.on(sql<boolean>`false`),
    )
    .leftJoin(
      'snomed_relationship as associated_finding_relationship',
      (join) =>
        join
          .on('snomed_inferred_canonical_name_and_category.category', '=', 'situation')
          .onRef('associated_finding_relationship.source_id', '=', 'snomed_inferred_canonical_name_and_category.id')
          .on('associated_finding_relationship.type_id', '=', ASSOCIATED_FINDING.id)
          .on('associated_finding_relationship.active', '=', true),
    )
    .leftJoin('snomed_inferred_canonical_name_and_category as associated_finding', 'associated_finding.id', 'associated_finding_relationship.destination_id')
    .where('preferred_category_of_same_name.id', 'is', null)
    .where((eb) =>
      eb.not(eb.exists(
        eb.selectFrom('snomed_relationship')
          .whereRef('source_id', '=', 'snomed_inferred_canonical_name_and_category.id')
          .where('snomed_relationship.type_id', '=', FINDING_CONTEXT.id)
          .where('snomed_relationship.destination_id', '=', KNOWN_ABSENT.id)
          .where('snomed_relationship.active', '=', true),
      ))
    )
    .select((eb) => [
      eb.fn.coalesce('associated_finding.id', 'snomed_inferred_canonical_name_and_category.id').as('id'),
      eb.fn.coalesce('associated_finding.name', 'snomed_inferred_canonical_name_and_category.name').as('name'),
      eb.fn.coalesce('associated_finding.category', 'snomed_inferred_canonical_name_and_category.category').as('category'),
      best_similarity.as('best_similarity'),
    ])
    .groupBy(['snomed_concept_finding_like.id', 'snomed_inferred_canonical_name_and_category.id', 'associated_finding.id'])

  if (terms.snomed_concept_id) {
    query = query.where(
      'snomed_concept_finding_like.id',
      ...idSelection(terms.snomed_concept_id),
    )
  }

  if (terms.search) {
    query = query
      .where(sql<boolean>`${terms.search} <% term`)
      // By the selected column rather than its expression: the expression carries the search as
      // fresh bind parameters, so Postgres would not recognize it as the one already selected and
      // would compute the similarity and the rule boost a second time for every concept
      .orderBy('best_similarity', 'desc')
  }

  if (terms.category) {
    query = query.where('snomed_inferred_canonical_name_and_category.category', '=', terms.category)
  }

  if (terms.chronic) {
    query = query
      .innerJoin('snomed_relationship', 'snomed_relationship.source_id', 'snomed_inferred_canonical_name_and_category.id')
      .where('snomed_relationship.type_id', '=', CLINICAL_COURSE.id)
      .where('snomed_relationship.destination_id', '=', CHRONIC.id)
      .where('snomed_relationship.active', '=', true)
  }

  return query
}

export const snomed_concept_finding_like = base({
  top_level_table: 'snomed_concept_finding_like',
  baseQuery,
  formatResult: identity,
})
