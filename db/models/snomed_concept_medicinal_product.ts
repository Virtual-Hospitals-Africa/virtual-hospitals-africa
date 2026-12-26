import { ExpressionBuilder, sql } from 'kysely'
import type { RenderedSnomedConcept, TrxOrDbOrQueryCreator } from '../../types.ts'
import type { DB } from '../../db.d.ts'
import { base } from './_base.ts'
import { asText, isSimilarWord, jsonArrayFrom, wordSimilarity } from '../helpers.ts'
import { SERVER_COUNTRY } from './countries.ts'
import { assertOr400 } from '../../util/assertOr.ts'
import { HAS_ACTIVE_INGREDIENT, HAS_BASIC_DOSE_FORM, HAS_MANUFACTURED_DOSE_FORM } from '../../shared/snomed_concepts.ts'
import { ingredientStrengthsDisplay, unitDisplay } from '../../shared/medications.ts'
import type { MedicationPer } from '../../shared/s_expression_schemas.ts'
import sortBy from '../../util/sortBy.ts'
import { uniqBy } from '../../util/uniqBy.ts'

type SearchTerms = {
  search?: string
  all_countries?: boolean
}

// A result of searching for a medication a patient might be taking: either a medicinal product
// named by its active ingredients, or a manufactured (brand) medication of one.
// See db/models/snomed_concept_medicinal_product.ts
export type MedicinalProductSearchResult = {
  id: string
  // The full name as in "Product containing only ..."
  name: string
  // How we display it as in "Amoxicillin"
  display: string
  // The active ingredients, when name is the brand name
  ingredients: RenderedSnomedConcept[]
  brands: {
    medication_id: string
    name: string
    // What it is, with each ingredient's strength, and its form, as in "Amoxicillin 50 mg + clavulanic acid 12.5 mg per mL suspension"
    detail: string
  }[]
}

/*
  Searches the medications a patient might say they are taking.

  Always returns the SNOMED medicinal product, once, never a brand. A medicinal product is named for
  its active ingredients ("Product containing only cetirizine"), so a product matches when the
  search matches the name of a substance it contains only.

  The medications table holds manufactured (brand) medications, each linked to its medicinal
  product. A product also matches when the search matches the trade name of one of its brands.
  Its brands[] are then:
    - all of its brands, when the medicine itself matched
    - only the brands that matched, when the medicine did not (the search was only for a brand)
  A trade name is listed once for each form and strength it is registered in.

  Unless all_countries is set, only brands with a medication_availabilities row in SERVER_COUNTRY
  count, both for matching a product by its trade name and for listing its brands[].

  Both kinds of match are found by one trigram search of snomed_medicinal_product_search_terms,
  which db/seed/defs/32_snomed_medicinal_product_generics.ts fills with each product's ingredient
  names and its brands' trade names, by country.
*/
function baseQuery(trx: TrxOrDbOrQueryCreator, { search, all_countries }: SearchTerms) {
  assertOr400(!search || search.trim().length >= 2, 'Must be searching for a term of at least 2 characters')
  const term = search?.trim()

  // Unless searching all countries, only the brands registered for sale in the server's country
  const brandIsAvailable = (eb: ExpressionBuilder<DB, 'medications'>) =>
    all_countries ? eb.lit(true) : eb.exists(
      eb.selectFrom('medication_availabilities')
        .whereRef('medication_availabilities.medication_id', '=', 'medications.id')
        .where('medication_availabilities.country', '=', SERVER_COUNTRY)
        .select(sql.lit(1).as('available')),
    )

  const tradeNameMatches = (eb: ExpressionBuilder<DB, 'medications'>) => term ? isSimilarWord(eb.ref('medications.trade_name'), term) : sql<boolean>`false`

  // The medicine itself matched, rather than only one of its brands. Without a search, every product counts as matching.
  const ingredient_matched = sql<boolean>`coalesce(${sql.ref('matches.ingredient_matched')}, true)`

  return trx
    // The products with a term matching the search: one of their ingredients, or one of their available brands
    .with('matches', (qb) =>
      qb.selectFrom('snomed_medicinal_product_search_terms as search_term')
        .where((eb) => term ? isSimilarWord(eb.ref('search_term.term'), term) : eb.lit(false))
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
          eb.fn.max(wordSimilarity(eb.ref('search_term.term'), term ?? 'N/A')).as('similarity'),
          sql<boolean>`bool_or(search_term.kind = 'ingredient')`.as('ingredient_matched'),
        ]))
    .selectFrom('snomed_medicinal_product_generics as generic')
    .innerJoin('snomed_inferred_canonical_name_and_category as product', 'product.id', 'generic.id')
    .leftJoin('matches', 'matches.generic_id', 'generic.id')
    .$if(!!term, (qb) => qb.where('matches.generic_id', 'is not', null))
    .select((eb) => [
      asText(eb, 'generic.id').as('id'),
      'product.name',
      'generic.display',
      eb.fn.coalesce('matches.similarity', eb.lit(0)).as('similarity'),
      eb.selectFrom('snomed_relationship as ingredient_count')
        .whereRef('ingredient_count.source_id', '=', 'generic.id')
        .where('ingredient_count.type_id', '=', HAS_ACTIVE_INGREDIENT.id)
        .where('ingredient_count.active', '=', true)
        .select((eb_count) => eb_count.cast<number>(eb_count.fn.countAll(), 'integer').as('count'))
        .as('ingredient_count'),
      jsonArrayFrom(
        eb.selectFrom('snomed_relationship as has_active_ingredient')
          .innerJoin('snomed_inferred_canonical_name_and_category as substance', 'substance.id', 'has_active_ingredient.destination_id')
          .whereRef('has_active_ingredient.source_id', '=', 'generic.id')
          .where('has_active_ingredient.type_id', '=', HAS_ACTIVE_INGREDIENT.id)
          .where('has_active_ingredient.active', '=', true)
          .select((eb_ingredient) => [
            asText(eb_ingredient, 'substance.id').as('snomed_concept_id'),
            'substance.name',
            'substance.category',
          ])
          .orderBy('substance.name'),
      ).as('ingredients'),
      // All the brands when the medicine matched, otherwise only the brands that did
      jsonArrayFrom(
        eb.selectFrom('medications')
          .whereRef('medications.snomed_concept_id', '=', 'generic.id')
          .where(brandIsAvailable)
          .where((eb_brand) => eb_brand.or([ingredient_matched, tradeNameMatches(eb_brand)]))
          .select((eb_brand) => [
            'medications.id as medication_id',
            'medications.trade_name as name',
            'medications.form',
            jsonArrayFrom(
              eb_brand.selectFrom('medication_ingredients')
                .innerJoin('snomed_inferred_canonical_name_and_category as basis', 'basis.id', 'medication_ingredients.basis_of_strength_substance_id')
                .leftJoin('snomed_inferred_canonical_name_and_category as numerator_unit', 'numerator_unit.id', 'medication_ingredients.numerator_unit_id')
                .leftJoin(
                  'snomed_inferred_canonical_name_and_category as denominator_unit',
                  'denominator_unit.id',
                  'medication_ingredients.denominator_unit_id',
                )
                .whereRef('medication_ingredients.medication_id', '=', 'medications.id')
                .select([
                  'basis.name as substance',
                  'medication_ingredients.numerator_value',
                  'numerator_unit.name as numerator_unit',
                  'medication_ingredients.denominator_value',
                  'denominator_unit.name as denominator_unit',
                ])
                .orderBy('basis.name'),
            ).as('strengths'),
            eb_brand('medications.clinical_drug_id', 'is not', null).as('clinical_drug_known'),
            // The basic dose form of the clinical drug it is
            eb_brand.selectFrom('snomed_relationship as manufactured_dose_form')
              .innerJoin(
                'snomed_relationship as basic_dose_form',
                (join) =>
                  join.onRef('basic_dose_form.source_id', '=', 'manufactured_dose_form.destination_id')
                    .on('basic_dose_form.type_id', '=', HAS_BASIC_DOSE_FORM.id)
                    .on('basic_dose_form.active', '=', true),
              )
              .innerJoin('snomed_inferred_canonical_name_and_category as form', 'form.id', 'basic_dose_form.destination_id')
              .whereRef('manufactured_dose_form.source_id', '=', 'medications.clinical_drug_id')
              .where('manufactured_dose_form.type_id', '=', HAS_MANUFACTURED_DOSE_FORM.id)
              .where('manufactured_dose_form.active', '=', true)
              .select('form.name')
              .limit(1)
              .as('basic_dose_form'),
          ])
          .orderBy('medications.trade_name')
          .orderBy('medications.id'),
      ).as('brands'),
    ])
    .orderBy('similarity', 'desc')
    // The fewest ingredients first
    .orderBy('ingredient_count', 'asc')
    .orderBy('product.name', 'asc')
    .orderBy('generic.id', 'asc')
}

type SearchRow = Awaited<ReturnType<ReturnType<typeof baseQuery>['executeTakeFirstOrThrow']>>

type BrandRow = SearchRow['brands'][number]

// Units a strength is per, rather than per unit of presentation ("Tablet")
const MEASURES = new Set(['milliliter', 'gram', 'milligram', 'liter'])

/*
  What a brand's registration is, telling them apart: "Amlodipine 5 mg tablet",
  "Amoxicillin 25 mg/mL suspension", "Amoxicillin 875 mg + clavulanic acid 125 mg tablet",
  "Amoxicillin 400 mg + clavulanic acid 57 mg per mL suspension". Without a strength for every
  ingredient, just the medicinal product and form ("Amoxicillin + clavulanic acid suspension").
  The form is the clinical drug's when it is known, otherwise the form the brand is registered in.
*/
function brandDetail(display: string, { form, strengths, basic_dose_form }: BrandRow): string {
  const stated = strengths.flatMap(({ substance, numerator_value, numerator_unit, denominator_value, denominator_unit }) =>
    numerator_value != null && numerator_unit && denominator_value != null && denominator_unit
      ? [{
        name: substance,
        strength: { value: Number(numerator_value), units: unitDisplay(numerator_unit) },
        denominator_value: Number(denominator_value),
        denominator_unit,
      }]
      : []
  )
  const [first] = stated
  const denominator_units = first?.denominator_unit.toLowerCase()
  const per: MedicationPer = !first || !(MEASURES.has(denominator_units) || first.denominator_value !== 1)
    ? null
    : denominator_units === 'hour'
    ? { type: 'time', time: { value: first.denominator_value, units: 'hour' } }
    : { type: 'amount', amount: { value: first.denominator_value, units: unitDisplay(first.denominator_unit) } }
  const strength = first && stated.length === strengths.length ? ingredientStrengthsDisplay(stated, per) : display
  return `${strength} ${(basic_dose_form ?? form).toLowerCase()}`
}

/*
  A brand is listed once for each form and strength it is registered in. Of its registrations
  alike in those, the one known most precisely is the one listed.
*/
function formatResult({ brands, ...row }: SearchRow): MedicinalProductSearchResult {
  const precision = ({ clinical_drug_known }: BrandRow) => clinical_drug_known ? 0 : 1
  const described = sortBy(brands, precision).map((brand) => ({ ...brand, detail: brandDetail(row.display, brand) }))
  return {
    ...row,
    brands: sortBy(
      uniqBy(described, ({ name, detail }) => `${name}|${detail}`),
      ({ name, detail }) => `${name}|${detail}`,
    ).map(({ medication_id, name, detail }) => ({ medication_id, name, detail })),
  }
}

export const snomed_concept_medicinal_product = base({
  top_level_table: 'generic' as unknown as 'snomed_concept',
  baseQuery,
  formatResult,
})
