import { Expression, sql } from 'kysely'
import type {
  MedicinalProductDetails,
  MedicinalProductOfMedication,
  MedicinalProductOption,
  MedicinalProductSearchResult,
  RenderedSnomedConcept,
  TrxOrDbOrQueryCreator,
} from '../../types.ts'
import type { Lang } from '../../shared/s_expression_schemas.ts'
import { withRegisteredStrengths } from '../../shared/medication_options.ts'
import { base } from './_base.ts'
import { asText, isSimilarWord, jsonArrayFrom, wordSimilarity } from '../helpers.ts'
import { SERVER_COUNTRY } from './countries.ts'
import { snomed_concept_medicinal_product_brands } from './snomed_concept_medicinal_product_brands.ts'
import { clinicalDrugOrElse, snomed_concept_medicinal_product_options } from './snomed_concept_medicinal_product_options.ts'
import { snomed_inferred_canonical_name_and_category } from './snomed_inferred_canonical_name_and_category.ts'
import { assertOr400, assertOr404 } from '../../util/assertOr.ts'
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
          .select((eb_brand) => [eb_brand.fn.toJson('brand').as('brand'), 'brand.name', 'brand.medication_id', 'brand.clinical_drug_id'])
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
      jsonArrayFrom(
        snomed_concept_medicinal_product_options.baseQuery(trx, {
          snomed_concept: clinicalDrugOrElse(eb, 'sold_as.clinical_drug_id', 'generic.id'),
        }),
      ).as('options'),
      // Those whose strengths are options too, when no brand was picked
      jsonArrayFrom(
        snomed_concept_medicinal_product_brands
          .baseQuery(trx, { medicinal_product_id: eb.ref('generic.id'), without_clinical_drug: true })
          .where(eb.ref('sold_as.medication_id'), 'is', null),
      ).as('brands_without_clinical_drug'),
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

function formatResult({ medicinal_product_id, medicinal_product_name, display, brand, ...row }: SearchRow): MedicinalProductSearchResult {
  const options = withRegisteredStrengths(
    row.options.map(snomed_concept_medicinal_product_options.formatResult),
    row.brands_without_clinical_drug.map(snomed_concept_medicinal_product_brands.formatResult),
  )
  const snomed_concept: RenderedSnomedConcept = {
    snomed_concept_id: medicinal_product_id,
    name: medicinal_product_name,
    category: 'medicinal product',
  }
  if (!brand) return { type: 'medicinal product', id: medicinal_product_id, name: display, snomed_concept, options, brand }
  return {
    type: 'brand',
    id: brand.medication_id,
    name: `${display} sold as ${brand.name}`,
    snomed_concept,
    options,
    brand: snomed_concept_medicinal_product_brands.formatResult(brand),
  }
}

/*
  What a medication already chosen may be, by its concept and brand, as a search result says of one
  being picked. The options of a brand found to be a clinical drug are only that one. A 400 when
  the brand is not of the medication: its concept can only be the brand's medicinal product or
  that clinical drug.
*/
async function detailsOf(
  trx: TrxOrDbOrQueryCreator,
  { snomed_concept, medication_id }: Pick<Lang['medication'], 'snomed_concept' | 'medication_id'>,
): Promise<MedicinalProductDetails> {
  const brand = medication_id ? await snomed_concept_medicinal_product_brands.getByIdOptional(trx, medication_id, { all_countries: true }) : null
  assertOr400(!medication_id || brand, `No medication ${medication_id}`)
  if (brand) assertOr400(await isBrandOf(trx, { medication_id: brand.medication_id, snomed_concept }), `${brand.name} is not a brand of ${snomed_concept.name}`)
  if (brand?.clinical_drug_id) return { options: [await snomed_concept_medicinal_product_options.getById(trx, brand.clinical_drug_id)], brand }

  const clinical_drugs = await snomed_concept_medicinal_product_options.findAll(trx, { snomed_concept })
  if (brand || snomed_concept.category !== 'medicinal product') return { options: clinical_drugs, brand }
  return { options: await withStrengthsOfBrands(trx, clinical_drugs, { medicinal_product_name: snomed_concept.name }), brand }
}

// All a medicinal product comes in, given its clinical drugs: those, and the strengths only its brands are registered in
async function withStrengthsOfBrands(
  trx: TrxOrDbOrQueryCreator,
  clinical_drugs: MedicinalProductOption[],
  medicinal_product: { medicinal_product_id: string } | { medicinal_product_name: string },
): Promise<MedicinalProductOption[]> {
  const brands = await snomed_concept_medicinal_product_brands.findAll(trx, { ...medicinal_product, without_clinical_drug: true })
  return withRegisteredStrengths(clinical_drugs, brands)
}

async function isBrandOf(
  trx: TrxOrDbOrQueryCreator,
  { medication_id, snomed_concept }: { medication_id: string; snomed_concept: Lang['snomed_concept'] },
): Promise<boolean> {
  const concept_id = snomed_inferred_canonical_name_and_category.selectSingleId(trx, snomed_concept)
  const brand_of_concept = await trx.selectFrom('medications')
    .where('medications.id', '=', medication_id)
    .where((eb) => eb.or([eb('medications.snomed_concept_id', '=', concept_id), eb('medications.clinical_drug_id', '=', concept_id)]))
    .select('medications.id')
    .executeTakeFirst()
  return !!brand_of_concept
}

/*
  The medicinal product to choose a medication already on record from again, as a search gives it,
  with what the medication is of it. A brand's is the one it is sold as. Otherwise a concept may be
  under several, as aminophylline is also a theophylline: its own if it is one, else the one of the
  fewest clinical drugs.
*/
async function productOf(
  trx: TrxOrDbOrQueryCreator,
  medication: Pick<Lang['medication'], 'snomed_concept' | 'medication_id'>,
): Promise<MedicinalProductOfMedication> {
  const details = await detailsOf(trx, medication)
  const concept_id = snomed_inferred_canonical_name_and_category.selectSingleId(trx, medication.snomed_concept)

  const generic = await trx.selectFrom('snomed_medicinal_product_generics as generic')
    .innerJoin('snomed_inferred_canonical_name_and_category as product', 'product.id', 'generic.id')
    .$if(!!details.brand, (qb) =>
      qb.where(
        'generic.id',
        '=',
        trx.selectFrom('medications').where('medications.id', '=', details.brand!.medication_id).select('medications.snomed_concept_id'),
      ))
    .$if(!details.brand, (qb) =>
      qb.where(
        'generic.id',
        'in',
        trx.selectFrom('snomed_concept_active_descendants_realized as covering')
          .where('covering.descendant_id', '=', concept_id)
          .select('covering.ancestor_id'),
      ))
    .select((eb) => [asText(eb, 'generic.id').as('id'), 'generic.display', 'product.name'])
    .orderBy((eb) => eb('generic.id', '=', concept_id), 'desc')
    .orderBy((eb) =>
      eb.selectFrom('snomed_concept_active_descendants_realized as covered')
        .innerJoin('snomed_inferred_canonical_name_and_category as clinical_drug', 'clinical_drug.id', 'covered.descendant_id')
        .whereRef('covered.ancestor_id', '=', 'generic.id')
        .where('clinical_drug.category', '=', 'clinical drug')
        .select((eb_count) => eb_count.fn.countAll().as('count'))
    )
    .orderBy('product.name')
    .limit(1)
    .executeTakeFirst()
  assertOr404(generic, `No medicinal product to choose ${medication.snomed_concept.name} from`)
  const clinical_drugs = await snomed_concept_medicinal_product_options.findAll(trx, { medicinal_product_id: generic.id })

  return {
    product: {
      type: 'medicinal product',
      id: generic.id,
      name: generic.display,
      snomed_concept: { snomed_concept_id: generic.id, name: generic.name, category: 'medicinal product' },
      options: await withStrengthsOfBrands(trx, clinical_drugs, { medicinal_product_id: generic.id }),
      brand: null,
    },
    details,
  }
}

export const snomed_concept_medicinal_product = base({
  top_level_table: 'generic' as unknown as 'snomed_concept',
  baseQuery,
  formatResult,
  detailsOf,
  productOf,
})
