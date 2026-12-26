import { Expression, sql } from 'kysely'
import type { MedicinalProductSearchResult, RenderedSnomedConcept, TrxOrDbOrQueryCreator } from '../../types.ts'
import { base } from './_base.ts'
import { asText, isSimilarWord, wordSimilarity } from '../helpers.ts'
import { SERVER_COUNTRY } from './countries.ts'
import { snomed_concept_medicinal_product_brands } from './snomed_concept_medicinal_product_brands.ts'
import { assertOr400 } from '../../util/assertOr.ts'
import { HAS_ACTIVE_INGREDIENT } from '../../shared/snomed_concepts.ts'

type SearchTerms = {
  search: string
  all_countries?: boolean
}

/*
  How a product matches the search, best first. A term is named by the search when one of its
  words starts with it, as "amox" does amoxicillin. Otherwise it only resembles it, by trigrams.
*/
const MATCH = {
  ingredient_named: 1,
  brand_named: 2,
  ingredient_resembled: 3,
  brand_resembled: 4,
}

// The words of a name or search, so that "ADCO-AMOXYCILLIN" and "adco amoxycillin" are alike
function words(search: string): string[] {
  return search.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
}

// Whether the search starts at the start of one of the term's words
function isNamedBy(term: Expression<string>, search: string) {
  return sql<boolean>`(' ' || regexp_replace(${term}, '[^[:alnum:]]+', ' ', 'g')) ILIKE ${`% ${words(search).join(' ')}%`}`
}

/*
  Searches the medications a patient might say they are taking. Each result is one of:
    - a medicinal product, when the search matches the name of an active ingredient. A medicinal
      product is named for those it contains only ("Product containing only cetirizine").
    - a brand of a medicinal product, when it is the brand's trade name that matches. The search
      was for the brand, so the medicinal product is not a result by itself.
  A medicinal product matching both ways is whichever it matches better, see MATCH, which also
  orders the results. Brands only resembling the search are given just when nothing matches
  better, as when a brand is misspelled.

  Unless all_countries is set, only brands with a medication_availabilities row in SERVER_COUNTRY.

  Both kinds of match are found by one trigram search of snomed_medicinal_product_search_terms,
  which db/seed/defs/32_snomed_medicinal_product_generics.ts fills with each product's ingredient
  names and its brands' trade names, by country. Brands are then looked up only for the medicinal
  products matching by them.
*/
function baseQuery(trx: TrxOrDbOrQueryCreator, { search, all_countries }: SearchTerms) {
  const term = search?.trim()
  assertOr400(term?.length >= 2, 'Must be searching for a term of at least 2 characters')
  // An ingredient is still named when followed by more, as in "amoxicillin 500"
  const [first_word = ''] = words(term)

  return trx
    // The products with a term matching the search: one of their ingredients, or one of their available brands
    .with('matches', (qb) =>
      qb.selectFrom('snomed_medicinal_product_search_terms as search_term')
        .where((eb) => isSimilarWord(eb.ref('search_term.term'), term))
        .$if(!all_countries, (qb) =>
          qb.where((eb) =>
            eb.or([
              eb('search_term.kind', '=', 'ingredient'),
              eb('search_term.country', '=', SERVER_COUNTRY),
            ])
          ))
        .groupBy('search_term.generic_id')
        .select((eb) => [
          'search_term.generic_id',
          eb.fn.max(wordSimilarity(eb.ref('search_term.term'), term)).as('similarity'),
          eb.fn.min(
            eb.case()
              .when(eb.and([eb('search_term.kind', '=', 'ingredient'), isNamedBy(eb.ref('search_term.term'), first_word)]))
              .then(eb.lit(MATCH.ingredient_named))
              .when(eb.and([eb('search_term.kind', '=', 'brand'), isNamedBy(eb.ref('search_term.term'), term)]))
              .then(eb.lit(MATCH.brand_named))
              .when('search_term.kind', '=', 'ingredient')
              .then(eb.lit(MATCH.ingredient_resembled))
              .else(eb.lit(MATCH.brand_resembled))
              .end(),
          ).as('match'),
        ]))
    .selectFrom('matches')
    .innerJoin('snomed_medicinal_product_generics as generic', 'generic.id', 'matches.generic_id')
    .innerJoin('snomed_inferred_canonical_name_and_category as product', 'product.id', 'generic.id')
    // A row for each brand that matched, as closely as its product did, or one without a brand when the product itself matched
    .leftJoinLateral(
      (eb) => {
        const match = eb.ref('matches.match')
        const brands = snomed_concept_medicinal_product_brands
          .baseQuery(trx, { medicinal_product_id: eb.ref('generic.id'), all_countries })
          // On its own, so that no brands are read when the product itself matched
          .where(match, 'in', [MATCH.brand_named, MATCH.brand_resembled])
          .where((eb_brand) => {
            const trade_name = eb_brand.ref('medications.trade_name')
            return eb_brand.case()
              .when(match, '=', MATCH.brand_named)
              .then(isNamedBy(trade_name, term))
              .else(isSimilarWord(trade_name, term))
              .end()
          })
        // Made an object within the join, so that without a brand it is null as a whole
        return trx.selectFrom(brands.as('brand'))
          .select((eb_brand) => [eb_brand.fn.toJson('brand').as('brand'), 'brand.name', 'brand.medication_id'])
          .as('sold_as')
      },
      (join) => join.onTrue(),
    )
    .where((eb) =>
      eb.or([
        eb('matches.match', '<', MATCH.brand_resembled),
        eb.not(eb.exists(
          eb.selectFrom('matches as better').where('better.match', '<', MATCH.brand_resembled).select('better.generic_id'),
        )),
      ])
    )
    .select((eb) => [
      asText(eb, 'generic.id').as('medicinal_product_id'),
      'product.name as medicinal_product_name',
      'generic.display',
      'sold_as.brand',
    ])
    .orderBy('matches.match')
    .orderBy('matches.similarity', 'desc')
    // The fewest ingredients first
    .orderBy((eb) =>
      eb.selectFrom('snomed_relationship as has_active_ingredient')
        .whereRef('has_active_ingredient.source_id', '=', 'generic.id')
        .where('has_active_ingredient.type_id', '=', HAS_ACTIVE_INGREDIENT.id)
        .where('has_active_ingredient.active', '=', true)
        .select((eb_count) => eb_count.fn.countAll().as('count'))
    )
    .orderBy('product.name')
    .orderBy('generic.id')
    .orderBy('sold_as.name')
    .orderBy('sold_as.medication_id')
}

type SearchRow = Awaited<ReturnType<ReturnType<typeof baseQuery>['executeTakeFirstOrThrow']>>

function formatResult({ medicinal_product_id, medicinal_product_name, display, brand }: SearchRow): MedicinalProductSearchResult {
  const snomed_concept: RenderedSnomedConcept = {
    snomed_concept_id: medicinal_product_id,
    name: medicinal_product_name,
    category: 'medicinal product',
  }
  if (!brand) return { type: 'medicinal product', id: medicinal_product_id, name: display, snomed_concept }
  return {
    type: 'brand',
    id: brand.medication_id,
    name: `${display} sold as ${brand.name}`,
    snomed_concept,
    brand: snomed_concept_medicinal_product_brands.formatResult(brand),
  }
}

export const snomed_concept_medicinal_product = base({
  top_level_table: 'generic' as unknown as 'snomed_concept',
  baseQuery,
  formatResult,
})
