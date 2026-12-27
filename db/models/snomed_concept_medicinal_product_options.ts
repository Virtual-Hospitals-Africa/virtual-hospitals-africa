import { ExpressionBuilder, ExpressionWrapper, ReferenceExpression, sql } from 'kysely'
import type { ClinicalDrugOption, MedicinalProductOptionIngredient, TrxOrDbOrQueryCreator } from '../../types.ts'
import type { DB, SnomedCategory, SnomedInferredCanonicalNameAndCategory, SnomedRelationship } from '../../db.d.ts'
import { base } from './_base.ts'
import { snomed_inferred_canonical_name_and_category } from './snomed_inferred_canonical_name_and_category.ts'
import { asText, jsonArrayFrom, jsonObjectFrom } from '../helpers.ts'
import {
  HAS_BASIC_DOSE_FORM,
  HAS_BASIS_OF_STRENGTH_SUBSTANCE,
  HAS_CONCENTRATION_STRENGTH_DENOMINATOR_UNIT,
  HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE,
  HAS_CONCENTRATION_STRENGTH_NUMERATOR_UNIT,
  HAS_CONCENTRATION_STRENGTH_NUMERATOR_VALUE,
  HAS_DOSE_FORM_INTENDED_SITE,
  HAS_MANUFACTURED_DOSE_FORM,
  HAS_PRECISE_ACTIVE_INGREDIENT,
  HAS_PRESENTATION_STRENGTH_DENOMINATOR_UNIT,
  HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE,
  HAS_PRESENTATION_STRENGTH_NUMERATOR_UNIT,
  HAS_PRESENTATION_STRENGTH_NUMERATOR_VALUE,
  HAS_UNIT_OF_PRESENTATION,
} from '../../shared/snomed_concepts.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { positive_decimal, positive_integer } from '../../util/validators.ts'
import assertHasProperty from '../../util/assertHasProperty.ts'
import { unitDisplay } from '../../shared/medications.ts'
import type { Lang, MedicationPer } from '../../shared/s_expression_schemas.ts'
import { snomedConceptSelection } from './s_expression.ts'

type SearchTerms = {
  // The medicinal product whose clinical drugs to give, by id or by its full name
  medicinal_product_id?: string
  medicinal_product_name?: string
  // Or the concept of any medication: a medicinal product, a form of one, or a clinical drug, which is its own only option
  // deno-lint-ignore no-explicit-any
  snomed_concept?: Lang['snomed_concept'] | ExpressionWrapper<DB, any, string>
}

// SNOMED concrete values are spelled "#500"
function concreteNumber(value: string) {
  return positive_decimal.parse(value.replace(/^#/, '')).toNumber()
}

type ClinicalDrugTables = DB & { clinical_drug: SnomedInferredCanonicalNameAndCategory }
type ClinicalDrugEB = ExpressionBuilder<ClinicalDrugTables, 'clinical_drug'>
type IngredientEB = ExpressionBuilder<ClinicalDrugTables & { ingredient: SnomedRelationship }, 'clinical_drug' | 'ingredient'>

// The dose form the clinical drug is manufactured in
function manufacturedDoseForm(eb: ClinicalDrugEB) {
  return eb.selectFrom('snomed_relationship as manufactured_dose_form')
    .innerJoin('snomed_inferred_canonical_name_and_category as dose_form', 'dose_form.id', 'manufactured_dose_form.destination_id')
    .whereRef('manufactured_dose_form.source_id', '=', 'clinical_drug.id')
    .where('manufactured_dose_form.type_id', '=', HAS_MANUFACTURED_DOSE_FORM.id)
    .where('manufactured_dose_form.active', '=', true)
    .select(['dose_form.name', 'dose_form.category'])
    .limit(1)
}

/*
  Each value of an attribute (basic dose form, intended site) of that dose form. A dose form may be
  for several sites: "Conventional release ear and eye drops" are both Ocular and Otic.
*/
function doseFormAttributes(eb: ClinicalDrugEB, attribute: { id: string }) {
  return eb.selectFrom('snomed_relationship as manufactured_dose_form')
    .innerJoin('snomed_relationship as dose_form_attribute', (join) =>
      join.onRef('dose_form_attribute.source_id', '=', 'manufactured_dose_form.destination_id')
        .on('dose_form_attribute.type_id', '=', attribute.id)
        .on('dose_form_attribute.active', '=', true))
    .innerJoin('snomed_inferred_canonical_name_and_category as value_concept', 'value_concept.id', 'dose_form_attribute.destination_id')
    .whereRef('manufactured_dose_form.source_id', '=', 'clinical_drug.id')
    .where('manufactured_dose_form.type_id', '=', HAS_MANUFACTURED_DOSE_FORM.id)
    .where('manufactured_dose_form.active', '=', true)
    .select(['value_concept.name', 'value_concept.category'])
    .distinct()
    .orderBy('value_concept.name')
}

// The number in the ingredient's relationship group for one side of its strength
function strengthValue(eb: IngredientEB, attribute: { id: string }) {
  return eb.selectFrom('snomed_relationship_concrete_values as concrete')
    .whereRef('concrete.source_id', '=', 'clinical_drug.id')
    .whereRef('concrete.relationship_group', '=', 'ingredient.relationship_group')
    .where('concrete.type_id', '=', attribute.id)
    .where('concrete.active', '=', true)
    .select('concrete.value')
    .limit(1)
}

// The unit in the ingredient's relationship group for one side of its strength
function strengthUnit(eb: IngredientEB, attribute: { id: string }) {
  return eb.selectFrom('snomed_relationship as unit_relationship')
    .innerJoin('snomed_inferred_canonical_name_and_category as unit', 'unit.id', 'unit_relationship.destination_id')
    .whereRef('unit_relationship.source_id', '=', 'clinical_drug.id')
    .whereRef('unit_relationship.relationship_group', '=', 'ingredient.relationship_group')
    .where('unit_relationship.type_id', '=', attribute.id)
    .where('unit_relationship.active', '=', true)
    .limit(1)
}

/*
  The concept whose clinical drugs are a medication's options: the clinical drug its brand was found
  to be, which is its own only option, else the concept of the medication.
*/
export function clinicalDrugOrElse<Tables, Selecting extends keyof Tables>(
  eb: ExpressionBuilder<Tables, Selecting>,
  clinical_drug_id: ReferenceExpression<Tables, Selecting>,
  snomed_concept_id: ReferenceExpression<Tables, Selecting>,
) {
  // deno-lint-ignore no-explicit-any
  return eb.fn.coalesce(eb.cast(clinical_drug_id, 'bigint'), snomed_concept_id as any) as unknown as ExpressionWrapper<DB, any, string>
}

/*
  The forms, routes and strengths a medicinal product comes in. A medicinal product only says
  what its active ingredients are; the clinical drugs descended from it each say precisely which
  dose form, at what strength. When every clinical drug agrees on a form, route or strength, it
  is implied by the medicinal product and need not be asked or recorded.

  Each row is a clinical drug, so getById takes a clinical drug's id.
*/
function baseQuery(trx: TrxOrDbOrQueryCreator, { medicinal_product_id, medicinal_product_name, snomed_concept }: SearchTerms) {
  return trx
    .selectFrom('snomed_inferred_canonical_name_and_category as clinical_drug')
    .where('clinical_drug.category', '=', 'clinical drug')
    .$if(!!medicinal_product_id || !!medicinal_product_name, (qb) =>
      qb.where((eb) =>
        eb.exists(
          eb.selectFrom('snomed_concept_active_descendants_realized as descendants')
            .whereRef('descendants.descendant_id', '=', 'clinical_drug.id')
            .where(
              'descendants.ancestor_id',
              '=',
              medicinal_product_id ?? snomed_inferred_canonical_name_and_category.selectSingleId(trx, {
                name: medicinal_product_name!,
                category: 'medicinal product',
              }),
            )
            .select(sql.lit(1).as('descends')),
        )
      ))
    // A concept is among its own descendants
    .$if(!!snomed_concept, (qb) =>
      qb.where(
        'clinical_drug.id',
        'in',
        trx.selectFrom('snomed_concept_active_descendants_realized as covered')
          .where('covered.ancestor_id', ...snomedConceptSelection(trx, snomed_concept!))
          .select('covered.descendant_id'),
      ))
    .select((eb) => [
      asText(eb, 'clinical_drug.id').as('clinical_drug_id'),
      'clinical_drug.name as clinical_drug_name',
      jsonObjectFrom(manufacturedDoseForm(eb)).as('manufactured_dose_form'),
      jsonArrayFrom(doseFormAttributes(eb, HAS_BASIC_DOSE_FORM)).as('forms'),
      jsonArrayFrom(doseFormAttributes(eb, HAS_DOSE_FORM_INTENDED_SITE)).as('routes'),
      // Between the medicinal product and this clinical drug, as in "Product containing only amoxicillin in oral dose form"
      jsonObjectFrom(
        eb.selectFrom('snomed_concept_active_descendants_realized as form_ancestors')
          .innerJoin(
            'snomed_inferred_canonical_name_and_category as medicinal_product_form',
            (join) =>
              join.onRef('medicinal_product_form.id', '=', 'form_ancestors.ancestor_id')
                .on('medicinal_product_form.category', '=', 'medicinal product form'),
          )
          .whereRef('form_ancestors.descendant_id', '=', 'clinical_drug.id')
          .where('medicinal_product_form.name', 'like', 'Product containing only %')
          .select((eb_form) => [
            asText(eb_form, 'medicinal_product_form.id').as('snomed_concept_id'),
            'medicinal_product_form.name',
            'medicinal_product_form.category',
          ])
          .orderBy('medicinal_product_form.name')
          .limit(1),
      ).as('medicinal_product_form'),
      eb.selectFrom('snomed_relationship as has_unit_of_presentation')
        .innerJoin('snomed_inferred_canonical_name_and_category as unit_of_presentation', 'unit_of_presentation.id', 'has_unit_of_presentation.destination_id')
        .whereRef('has_unit_of_presentation.source_id', '=', 'clinical_drug.id')
        .where('has_unit_of_presentation.type_id', '=', HAS_UNIT_OF_PRESENTATION.id)
        .where('has_unit_of_presentation.active', '=', true)
        .select('unit_of_presentation.name')
        .limit(1)
        .as('unit_of_presentation'),
      // Presentation strength (per tablet) is preferred to concentration strength (per mL) when a clinical drug has both
      jsonArrayFrom(
        eb.selectFrom('snomed_relationship as ingredient')
          .innerJoin('snomed_inferred_canonical_name_and_category as substance', 'substance.id', 'ingredient.destination_id')
          .whereRef('ingredient.source_id', '=', 'clinical_drug.id')
          .where('ingredient.type_id', '=', HAS_PRECISE_ACTIVE_INGREDIENT.id)
          .where('ingredient.active', '=', true)
          .select((eb_ingredient) => [
            asText(eb_ingredient, 'substance.id').as('substance_id'),
            'substance.name as substance_name',
            'substance.category as substance_category',
            // What the strength is of, as clavulanic acid for clavulanate potassium
            jsonObjectFrom(strengthUnit(eb_ingredient, HAS_BASIS_OF_STRENGTH_SUBSTANCE).select(['unit.name', 'unit.category'])).as(
              'basis_of_strength',
            ),
            eb_ingredient.fn.coalesce(
              strengthValue(eb_ingredient, HAS_PRESENTATION_STRENGTH_NUMERATOR_VALUE),
              strengthValue(eb_ingredient, HAS_CONCENTRATION_STRENGTH_NUMERATOR_VALUE),
            ).as('numerator_value'),
            eb_ingredient.fn.coalesce(
              strengthUnit(eb_ingredient, HAS_PRESENTATION_STRENGTH_NUMERATOR_UNIT).select('unit.name'),
              strengthUnit(eb_ingredient, HAS_CONCENTRATION_STRENGTH_NUMERATOR_UNIT).select('unit.name'),
            ).as('numerator_unit'),
            eb_ingredient.fn.coalesce(
              strengthValue(eb_ingredient, HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE),
              strengthValue(eb_ingredient, HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE),
            ).as('denominator_value'),
            eb_ingredient.fn.coalesce(
              strengthUnit(eb_ingredient, HAS_PRESENTATION_STRENGTH_DENOMINATOR_UNIT).select('unit.name'),
              strengthUnit(eb_ingredient, HAS_CONCENTRATION_STRENGTH_DENOMINATOR_UNIT).select('unit.name'),
            ).as('denominator_unit'),
            eb_ingredient.fn.coalesce(
              strengthUnit(eb_ingredient, HAS_PRESENTATION_STRENGTH_DENOMINATOR_UNIT).select('unit.category'),
              strengthUnit(eb_ingredient, HAS_CONCENTRATION_STRENGTH_DENOMINATOR_UNIT).select('unit.category'),
            ).as('denominator_unit_category'),
          ])
          .orderBy('substance.name'),
      ).as('ingredients'),
    ])
    .orderBy('clinical_drug.name')
}

const RATE_DENOMINATOR_UNITS = new Set(['hour'])

type OptionRow = Awaited<ReturnType<ReturnType<typeof baseQuery>['executeTakeFirstOrThrow']>>

type CompleteIngredient = {
  substance_id: string
  substance_name: string
  substance_category: SnomedCategory
  basis_of_strength: { name: string; category: SnomedCategory } | null
  numerator_value: string
  numerator_unit: string
  denominator_value: string
  denominator_unit: string
  denominator_unit_category: SnomedCategory
}

/*
  "500 milligram / 1 Tablet" is a strength of 500mg, taken a tablet at a time.
  "50 milligram / 1 Milliliter" is a strength of 50mg/mL, taken a mL at a time.
*/
function formatResult(row: OptionRow): ClinicalDrugOption {
  const ingredients = row.ingredients.map((ingredient): CompleteIngredient => {
    assertHasProperty(ingredient, 'numerator_value')
    assertHasProperty(ingredient, 'numerator_unit')
    assertHasProperty(ingredient, 'denominator_value')
    assertHasProperty(ingredient, 'denominator_unit')
    assertHasProperty(ingredient, 'denominator_unit_category')
    return ingredient
  })
  // Dosed by measure (mL, g) when strength is a concentration, but not by time when it is a release rate,
  // as in a patch's "2.5 milligram / 24 hour": that is dosed by the patch
  const liquid = ingredients.find((ingredient) =>
    ingredient.denominator_unit_category !== 'unit of presentation' && !RATE_DENOMINATOR_UNITS.has(ingredient.denominator_unit.toLowerCase())
  )
  const dosage_units = liquid ? unitDisplay(liquid.denominator_unit) : row.unit_of_presentation?.toLowerCase() ?? null

  const [first_ingredient, ...other_ingredients] = ingredients
  const first_ingredient_denominator_units = first_ingredient.denominator_unit
  const first_ingredient_denominator_value = concreteNumber(first_ingredient.denominator_value)
  // A release rate is per any number of hours, 1 included. Any other strength is per one of what it is dosed in.
  if (!RATE_DENOMINATOR_UNITS.has(first_ingredient_denominator_units.toLowerCase())) {
    assertEquals(first_ingredient_denominator_value, 1)
    const counted = first_ingredient.denominator_unit_category === 'unit of presentation'
    assertEquals(counted ? first_ingredient_denominator_units.toLowerCase() : unitDisplay(first_ingredient_denominator_units), dosage_units)
  }

  for (const other_ingredient of other_ingredients) {
    const other_ingredient_denominator_units = other_ingredient.denominator_unit
    const other_ingredient_denominator_value = concreteNumber(other_ingredient.denominator_value)
    assertEquals(first_ingredient_denominator_units, other_ingredient_denominator_units)
    assertEquals(first_ingredient_denominator_value, other_ingredient_denominator_value)
  }

  return {
    clinical_drug: {
      snomed_concept_id: row.clinical_drug_id,
      name: row.clinical_drug_name,
      category: 'clinical drug',
    },
    medicinal_product_form: row.medicinal_product_form,
    manufactured_dose_form: row.manufactured_dose_form,
    form: row.forms.length === 1 ? row.forms[0] : null,
    routes: row.routes,
    ingredients: ingredients.map((ingredient): MedicinalProductOptionIngredient => ({
      snomed_concept_id: ingredient.substance_id,
      name: ingredient.substance_name,
      category: ingredient.substance_category,
      strength_of: ingredient.basis_of_strength ?? { name: ingredient.substance_name, category: ingredient.substance_category },
      strength: {
        value: concreteNumber(ingredient.numerator_value),
        units: unitDisplay(ingredient.numerator_unit),
      },
    })),
    dosage_units,
    per: perOf(first_ingredient, first_ingredient_denominator_value),
  }
}

// What every ingredient's strength is per, which the assertions above say they agree on
function perOf(ingredient: CompleteIngredient, value: number): MedicationPer {
  if (ingredient.denominator_unit_category === 'unit of presentation') return null
  const time_units = ingredient.denominator_unit.toLowerCase()
  return time_units === 'hour'
    ? { type: 'time', time: { value: positive_integer.parse(value), units: time_units } }
    : { type: 'amount', amount: { value, units: unitDisplay(ingredient.denominator_unit) } }
}

export const snomed_concept_medicinal_product_options = base({
  top_level_table: 'clinical_drug' as unknown as 'snomed_concept',
  baseQuery,
  formatResult,
})
