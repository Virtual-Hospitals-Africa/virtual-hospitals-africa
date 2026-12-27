import { ExpressionBuilder, ExpressionWrapper, sql } from 'kysely'
import { assert } from 'std/assert/assert.ts'
import type { MedicinalProductBrand, SingleScheduleDose, TrxOrDbOrQueryCreator } from '../../types.ts'
import type { DB } from '../../db.d.ts'
import { base } from './_base.ts'
import { snomed_inferred_canonical_name_and_category } from './snomed_inferred_canonical_name_and_category.ts'
import { asText, jsonArrayFrom, jsonObjectFrom } from '../helpers.ts'
import { SERVER_COUNTRY } from './countries.ts'
import { HAS_BASIC_DOSE_FORM, HAS_MANUFACTURED_DOSE_FORM } from '../../shared/snomed_concepts.ts'
import { packDisplay, packDoseDisplay, strengthsDisplay, unitDisplay } from '../../shared/medications.ts'
import type { MedicationPer } from '../../shared/s_expression_schemas.ts'
import capitalize from '../../util/capitalize.ts'

/*
  What a dose in mL may be described as when that is what it is supplied in, with the unit a dose
  counted in it has, as SNOMED spells it where it has one. Any other description ("SUSPENSION",
  "DOSE") says only how much its strength is stated for, not what it comes in.
*/
const CONTAINER_UNITS: Record<string, string> = {
  'VIAL': 'vial',
  'SINGLE DOSE VIAL': 'vial',
  'AMPOULE': 'ampule',
  'PRE-FILLED SYRINGE': 'syringe',
  'SYRINGE': 'syringe',
  'CARTRIDGE': 'cartridge',
  'RESPULE': 'respule',
  'SACHET': 'sachet',
  'BAG': 'bag',
  'BOTTLE': 'bottle',
}

type SearchTerms = {
  // The medicinal product whose brands to give, by id or by its full name
  // deno-lint-ignore no-explicit-any
  medicinal_product_id?: string | ExpressionWrapper<any, any, string>
  medicinal_product_name?: string
  registration?: {
    country: string
    number: string
  }
  all_countries?: boolean
  // Only those not found to be a clinical drug, whose strengths SNOMED may not have: see withRegisteredStrengths
  without_clinical_drug?: boolean
}

// Every registration of the brands sought, with what tells them apart
function registrations(
  trx: TrxOrDbOrQueryCreator,
  { medicinal_product_id, medicinal_product_name, all_countries, registration, without_clinical_drug }: SearchTerms,
) {
  const isAvailable = (country: string, registration_number: string | null) => (eb: ExpressionBuilder<DB, 'medications'>) =>
    eb.exists(
      eb.selectFrom('medication_availabilities')
        .whereRef('medication_availabilities.medication_id', '=', 'medications.id')
        .where('medication_availabilities.country', '=', country)
        .$if(!!registration_number, (qb) => qb.where('medication_availabilities.registration_number', '=', registration_number))
        .select(sql.lit(1).as('available')),
    )

  return trx
    .selectFrom('medications')
    .innerJoin('snomed_medicinal_product_generics as brand_of', 'brand_of.id', 'medications.snomed_concept_id')
    .$if(!all_countries && !registration, (qb) => qb.where(isAvailable(SERVER_COUNTRY, null)))
    .$if(!!registration, (qb) => qb.where(isAvailable(registration!.country, registration!.number)))
    .$if(!!without_clinical_drug, (qb) => qb.where('medications.clinical_drug_id', 'is', null))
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
      asText(eb, 'medications.clinical_drug_id').as('clinical_drug_id'),
      // One, but for a pack of several kinds of dose
      jsonArrayFrom(
        eb.selectFrom('medication_doses')
          .whereRef('medication_doses.medication_id', '=', 'medications.id')
          .select((eb_dose) => [
            // Only told apart from the others of a pack, so that brands alike but for how their one dose is described are the same
            eb_dose.case()
              .when(eb_dose.fn.countAll<number>().over(), '>', 1)
              .then(eb_dose.ref('medication_doses.description'))
              .end()
              .as('description'),
            jsonArrayFrom(
              eb_dose.selectFrom('medication_ingredients')
                .innerJoin('snomed_inferred_canonical_name_and_category as basis', 'basis.id', 'medication_ingredients.basis_of_strength_substance_id')
                .innerJoin('snomed_inferred_canonical_name_and_category as numerator_unit', 'numerator_unit.id', 'medication_ingredients.numerator_unit_id')
                .innerJoin(
                  'snomed_inferred_canonical_name_and_category as denominator_unit',
                  'denominator_unit.id',
                  'medication_ingredients.denominator_unit_id',
                )
                .whereRef('medication_ingredients.medication_dose_id', '=', 'medication_doses.id')
                .select((eb_ingredient) => [
                  'basis.name as substance',
                  'basis.category as substance_category',
                  // Without trailing zeros, so that equal strengths are spelled alike
                  eb_ingredient.fn<string>('trim_scale', ['medication_ingredients.numerator_value']).as('numerator_value'),
                  'numerator_unit.name as numerator_unit',
                  eb_ingredient.fn<string>('trim_scale', ['medication_ingredients.denominator_value']).as('denominator_value'),
                  'denominator_unit.name as denominator_unit',
                  'denominator_unit.category as denominator_unit_category',
                ])
                .orderBy('basis.name'),
            ).as('strengths'),
          ])
          .orderBy('medication_doses.order'),
      ).as('doses'),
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
      // Only when its one dose is a container of a known volume
      jsonObjectFrom(
        eb.selectFrom('medication_doses')
          .whereRef('medication_doses.medication_id', '=', 'medications.id')
          .having((eb_dose) =>
            eb_dose.and([
              eb_dose.fn<boolean>('bool_and', [
                eb_dose.and([
                  eb_dose('medication_doses.units', 'is not distinct from', 'ML'),
                  eb_dose('medication_doses.description', 'in', Object.keys(CONTAINER_UNITS)),
                ]),
              ]),
              eb_dose(eb_dose.fn.countAll(), '=', 1),
            ])
          )
          .select((eb_dose) => [
            eb_dose.fn.min('medication_doses.description').as('description'),
            // Without trailing zeros, so that equal volumes are spelled alike
            eb_dose.fn<string>('trim_scale', [eb_dose.fn.min('medication_doses.value')]).as('milliliters'),
          ]),
      ).as('container'),
    ])
}

/*
  The brands a medicinal product is sold as. The medications table holds manufactured (brand)
  medications, each linked to its medicinal product, with a row for each registration of a brand.

  Each brand is given once for each form, strength and container volume it is registered in. Of its
  registrations alike in those, the one known to be a clinical drug, when one is, is the one given.

  Unless all_countries is set, only brands with a medication_availabilities row in SERVER_COUNTRY.
*/
function baseQuery(trx: TrxOrDbOrQueryCreator, search_terms: SearchTerms) {
  const doses = sql<string>`medications.doses::text`
  const container = sql<string | null>`medications.container::text`
  return trx
    .selectFrom(registrations(trx, search_terms).as('medications'))
    .distinctOn(['medications.trade_name', doses, 'medications.form', container])
    .select([
      'medications.id as medication_id',
      'medications.trade_name as name',
      'medications.form',
      'medications.doses',
      'medications.container',
      'medications.clinical_drug_id',
    ])
    .orderBy('medications.trade_name')
    .orderBy(doses)
    .orderBy('medications.form')
    .orderBy(container)
    .orderBy('medications.clinical_drug_id', (order) => order.asc().nullsLast())
    .orderBy('medications.id')
}

type BrandRow = Awaited<ReturnType<ReturnType<typeof baseQuery>['executeTakeFirstOrThrow']>>

// The strengths of one dose of a brand, with what they are per and so what it is dosed in
function registeredDose({ strengths }: BrandRow['doses'][number]): SingleScheduleDose & Pick<MedicinalProductBrand, 'dosage_units'> {
  const [first] = strengths
  assert(first, 'A dose has a strength of each ingredient')

  // Per one of a unit of presentation ("Tablet"), else per an amount ("Milliliter") or a time ("hour")
  const counted = first.denominator_unit_category === 'unit of presentation'
  const timed = first.denominator_unit.toLowerCase() === 'hour'
  const value = Number(first.denominator_value)
  const per: MedicationPer = counted
    ? null
    : timed
    ? { type: 'time', time: { value, units: 'hour' } }
    : { type: 'amount', amount: { value, units: unitDisplay(first.denominator_unit) } }
  return {
    type: 'single',
    strengths: strengths.map(({ substance, substance_category, numerator_value, numerator_unit }) => ({
      value: Number(numerator_value),
      units: unitDisplay(numerator_unit),
      ingredient: { atom: 'snomed_concept', name: substance, category: substance_category },
    })),
    per,
    dosage_units: counted ? first.denominator_unit.toLowerCase() : timed ? null : unitDisplay(first.denominator_unit),
  }
}

// What a brand is dosed in, null when the doses of a pack differ in it
function registeredDoses({ doses }: BrandRow): Pick<MedicinalProductBrand, 'doses' | 'dosage_units'> {
  const [first, ...others] = doses.map((dose) => ({ ...registeredDose(dose), description: dose.description }))
  assert(first, 'A brand has a dose')
  const { type, strengths, per, dosage_units } = first
  if (!others.length) return { doses: { type, strengths, per }, dosage_units }
  return {
    doses: {
      type: 'multi',
      per,
      doses: [first, ...others].map(({ description, strengths }) => {
        assert(description, 'Each dose of a pack is described')
        const dose = { description: capitalize(description, { just_first: true }), strengths }
        return { ...dose, detail: packDoseDisplay(dose, per) }
      }),
    },
    dosage_units: others.every((other) => other.dosage_units === dosage_units) ? dosage_units : null,
  }
}

function containerOf({ container }: BrandRow): MedicinalProductBrand['container'] {
  return container && {
    units: CONTAINER_UNITS[container.description],
    volume: { value: Number(container.milliliters), units: 'mL' },
  }
}

/*
  The detail is what a brand's registration is, telling them apart: "Amlodipine 5 mg tablet",
  "Amoxicillin 25 mg/mL suspension", "Amoxicillin 875 mg + clavulanic acid 125 mg tablet",
  "Amoxicillin 400 mg + clavulanic acid 57 mg per mL suspension". That of a pack is each of its
  doses: "125 mg capsule, 80 mg capsule".
*/
function formatResult(row: BrandRow): MedicinalProductBrand {
  const { medication_id, name, form, clinical_drug_id } = row
  const { doses, dosage_units } = registeredDoses(row)
  const detail = doses.type === 'multi' ? packDisplay(doses.doses.map((dose) => dose.detail)) : `${strengthsDisplay(doses)} ${form}`
  return { medication_id, name, detail, clinical_drug_id, form, doses, dosage_units, container: containerOf(row) }
}

export const snomed_concept_medicinal_product_brands = base({
  top_level_table: 'medications',
  baseQuery,
  formatResult,
})
