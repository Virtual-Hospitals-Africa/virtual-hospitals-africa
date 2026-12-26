import { ExpressionBuilder, ExpressionWrapper, sql } from 'kysely'
import type { MedicinalProductBrand, TrxOrDbOrQueryCreator } from '../../types.ts'
import type { DB } from '../../db.d.ts'
import { base } from './_base.ts'
import { snomed_inferred_canonical_name_and_category } from './snomed_inferred_canonical_name_and_category.ts'
import { asText, jsonArrayFrom } from '../helpers.ts'
import { SERVER_COUNTRY } from './countries.ts'
import { HAS_BASIC_DOSE_FORM, HAS_MANUFACTURED_DOSE_FORM } from '../../shared/snomed_concepts.ts'
import { ingredientStrengthsDisplay, unitDisplay } from '../../shared/medications.ts'
import type { MedicationPer } from '../../shared/s_expression_schemas.ts'

type SearchTerms = {
  // The medicinal product whose brands to give, by id or by its full name
  // deno-lint-ignore no-explicit-any
  medicinal_product_id?: string | ExpressionWrapper<any, any, string>
  medicinal_product_name?: string
  all_countries?: boolean
}

// Every registration of the brands sought, with what tells them apart
function registrations(trx: TrxOrDbOrQueryCreator, { medicinal_product_id, medicinal_product_name, all_countries }: SearchTerms) {
  const isAvailable = (eb: ExpressionBuilder<DB, 'medications'>) =>
    eb.exists(
      eb.selectFrom('medication_availabilities')
        .whereRef('medication_availabilities.medication_id', '=', 'medications.id')
        .where('medication_availabilities.country', '=', SERVER_COUNTRY)
        .select(sql.lit(1).as('available')),
    )

  return trx
    .selectFrom('medications')
    .innerJoin('snomed_medicinal_product_generics as brand_of', 'brand_of.id', 'medications.snomed_concept_id')
    .$if(!all_countries, (qb) => qb.where(isAvailable))
    .$if(!!medicinal_product_id || !!medicinal_product_name, (qb) =>
      qb.where(
        'medications.snomed_concept_id',
        '=',
        medicinal_product_id ?? snomed_inferred_canonical_name_and_category.selectSingleId(trx, {
          name: medicinal_product_name!,
          category: 'medicinal product',
        }),
      ))
    .select((eb) => [
      'medications.id',
      'medications.trade_name',
      'brand_of.display',
      asText(eb, 'medications.clinical_drug_id').as('clinical_drug_id'),
      jsonArrayFrom(
        eb.selectFrom('medication_ingredients')
          .innerJoin('snomed_inferred_canonical_name_and_category as basis', 'basis.id', 'medication_ingredients.basis_of_strength_substance_id')
          .leftJoin('snomed_inferred_canonical_name_and_category as numerator_unit', 'numerator_unit.id', 'medication_ingredients.numerator_unit_id')
          .leftJoin(
            'snomed_inferred_canonical_name_and_category as denominator_unit',
            'denominator_unit.id',
            'medication_ingredients.denominator_unit_id',
          )
          .whereRef('medication_ingredients.medication_id', '=', 'medications.id')
          .select((eb_ingredient) => [
            'basis.name as substance',
            // Without trailing zeros, so that equal strengths are spelled alike
            eb_ingredient.fn<string | null>('trim_scale', ['medication_ingredients.numerator_value']).as('numerator_value'),
            'numerator_unit.name as numerator_unit',
            eb_ingredient.fn<string | null>('trim_scale', ['medication_ingredients.denominator_value']).as('denominator_value'),
            'denominator_unit.name as denominator_unit',
          ])
          .orderBy('basis.name'),
      ).as('strengths'),
      // The basic dose form of the clinical drug it is, otherwise the form it is registered in
      eb.fn<string>('lower', [
        eb.fn.coalesce(
          eb.selectFrom('snomed_relationship as manufactured_dose_form')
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
            .limit(1),
          'medications.form',
        ),
      ]).as('form'),
    ])
}

/*
  The brands a medicinal product is sold as. The medications table holds manufactured (brand)
  medications, each linked to its medicinal product, with a row for each registration of a brand.

  Each brand is given once for each form and strength it is registered in. Of its registrations
  alike in those, the one known to be a clinical drug, when one is, is the one given.

  Unless all_countries is set, only brands with a medication_availabilities row in SERVER_COUNTRY.
*/
function baseQuery(trx: TrxOrDbOrQueryCreator, search_terms: SearchTerms) {
  const strengths = sql<string>`medications.strengths::text`
  return trx
    .selectFrom(registrations(trx, search_terms).as('medications'))
    .distinctOn(['medications.trade_name', strengths, 'medications.form'])
    .select([
      'medications.id as medication_id',
      'medications.trade_name as name',
      'medications.display',
      'medications.form',
      'medications.strengths',
      'medications.clinical_drug_id',
    ])
    .orderBy('medications.trade_name')
    .orderBy(strengths)
    .orderBy('medications.form')
    .orderBy('medications.clinical_drug_id', (order) => order.asc().nullsLast())
    .orderBy('medications.id')
}

type BrandRow = Awaited<ReturnType<ReturnType<typeof baseQuery>['executeTakeFirstOrThrow']>>

// Units a strength is per, rather than per unit of presentation ("Tablet")
const MEASURES = new Set(['milliliter', 'gram', 'milligram', 'liter'])

/*
  What a brand's registration is, telling them apart: "Amlodipine 5 mg tablet",
  "Amoxicillin 25 mg/mL suspension", "Amoxicillin 875 mg + clavulanic acid 125 mg tablet",
  "Amoxicillin 400 mg + clavulanic acid 57 mg per mL suspension". Without a strength for every
  ingredient, just the medicinal product and form ("Amoxicillin + clavulanic acid suspension").
*/
function brandDetail({ display, form, strengths }: BrandRow): Pick<MedicinalProductBrand, 'detail' | 'strength_stated'> {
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
  const strength_stated = !!first && stated.length === strengths.length
  return {
    detail: `${strength_stated ? ingredientStrengthsDisplay(stated, per) : display} ${form}`,
    strength_stated,
  }
}

function formatResult(row: BrandRow): MedicinalProductBrand {
  return {
    medication_id: row.medication_id,
    name: row.name,
    ...brandDetail(row),
    clinical_drug_id: row.clinical_drug_id,
  }
}

export const snomed_concept_medicinal_product_brands = base({
  top_level_table: 'medications',
  baseQuery,
  formatResult,
})
