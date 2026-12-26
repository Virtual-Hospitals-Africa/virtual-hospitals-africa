import { equal } from 'std/assert/equal.ts'
import type { MedicinalProductBrand, MedicinalProductOption } from '../types.ts'
import { DURATION_UNITS, FREQUENCY_UNITS, ingredientStrengthsDisplay, isPrescriptionFrequency } from './medications.ts'
import type { Lang, MedicationPer, MedicationStrength, SnomedConcept, TakingMedicationSchedule } from './s_expression_schemas.ts'

export type DurationUnit = typeof DURATION_UNITS[number]
export type FrequencyUnit = typeof FREQUENCY_UNITS[number]

// The frequency chosen when it is none a prescription is written for, but every so many units
export const CUSTOM_FREQUENCY = 'custom'

/*
  Strengths as one string, each with the substance it is the strength of: "Amoxicillin 120mg + Clavulanic acid 8.58mg".
  Conventional and liposomal amphotericin B both come as 50mg, and are not the same choice.
*/
export function strengthsKey(strengths: MedicationStrength[] | null): string {
  return (strengths ?? []).map(({ ingredient, value, units }) => `${ingredient.name} ${value}${units}`).join(' + ')
}

function perKey(per: MedicationPer): string {
  return per ? JSON.stringify(per) : ''
}

/*
  What a medication records as its strength: that of each ingredient, in the options' ingredient
  order, each named as the substance it is the strength of. Null when the option has no ingredients.
*/
function strengthsOf(option: MedicinalProductOption): MedicationStrength[] | null {
  if (!option.ingredients.length) return null
  return option.ingredients.map(({ strength, strength_of }) => ({ ...strength, ingredient: asConcept(strength_of) }))
}

/*
  A strength the options come in, with each ingredient named and what it is per:
  "Amoxicillin 120 mg + clavulanic acid 8.58 mg per mL", as strengthsKey doesn't say what it is per
*/
export function strengthDisplay(options: MedicinalProductOption[], strengths: MedicationStrength[]): string {
  const key = strengthsKey(strengths)
  const option = options.find((candidate) => strengthsKey(strengthsOf(candidate)) === key)
  return option ? ingredientStrengthsDisplay(option.ingredients.map(({ strength_of, strength }) => ({ name: strength_of.name, strength })), option.per) : key
}

function distinct<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    const item_key = key(item)
    if (seen.has(item_key)) return false
    seen.add(item_key)
    return true
  })
}

function present<T>(item: T | null): item is T {
  return item !== null
}

function only<T>(items: T[]): T | null {
  return items.length === 1 ? items[0] : null
}

function asConcept({ name, category }: SnomedConcept): Lang['snomed_concept'] {
  return { atom: 'snomed_concept', name, category }
}

export type MedicationChoices = {
  // What there is to choose between. A list of one is no choice: it is implied.
  forms: SnomedConcept[]
  routes: SnomedConcept[]
  strengths: MedicationStrength[][]
  // What is in effect: the one implied, else the one chosen, else null
  form: SnomedConcept | null
  route: SnomedConcept | null
  strength: MedicationStrength[] | null
  // What a dose may be counted in ("tablet", "mL"), given what is in effect. One is no choice: it is implied.
  dosage_units: string[]
}

type Chosen = {
  form: string | null
  route: string | null
  // As strengthsKey gives
  strength: string | null
}

// What a dose is counted in when SNOMED has no clinical drug to say
const UNSPECIFIED_DOSAGE_UNITS = 'dose'

/*
  The units a dose of a medication that is one of these options may be in. The dose form alone does
  not say: a cream is dosed in g or mL, and a powder for injection by the vial, ampule or syringe.
  Each clinical drug does, so it is asked of those the medication may still be.
*/
export function dosageUnitsOf(options: MedicinalProductOption[]): string[] {
  const dosage_units = distinct(options.map((option) => option.dosage_units).filter(present), (units) => units)
  return dosage_units.length ? dosage_units : [UNSPECIFIED_DOSAGE_UNITS]
}

// The only units there are, else those chosen so long as they are still among them
export function dosageUnitsInEffect(dosage_units: string[], chosen: string | null): string | null {
  return only(dosage_units) ?? dosage_units.find((units) => units === chosen) ?? null
}

/*
  A medicinal product comes in the forms, routes and strengths of the clinical drugs descended
  from it (its options). Each choice narrows the next: the routes on offer are those of the
  form in effect, and the strengths those of the form and route in effect. Where only one remains
  there is nothing to ask: it is implied by the medicinal product and what was already chosen.
*/
export function medicationChoices(options: MedicinalProductOption[], chosen: Chosen): MedicationChoices {
  const forms = distinct(options.map((option) => option.form).filter(present), (form) => form.name)
  const form = only(forms) ?? forms.find((candidate) => candidate.name === chosen.form) ?? null
  const of_form = form ? options.filter((option) => option.form?.name === form.name) : options

  const routes = distinct(of_form.map((option) => option.route).filter(present), (route) => route.name)
  const route = only(routes) ?? routes.find((candidate) => candidate.name === chosen.route) ?? null
  const of_route = route ? of_form.filter((option) => option.route?.name === route.name) : of_form

  const strengths = distinct(of_route.map(strengthsOf).filter(present), strengthsKey)
  const strength = only(strengths) ?? strengths.find((candidate) => strengthsKey(candidate) === chosen.strength) ?? null
  const of_strength = strength ? of_route.filter((option) => strengthsKey(strengthsOf(option)) === strengthsKey(strength)) : of_route

  return {
    forms,
    routes,
    strengths,
    form,
    route,
    strength,
    dosage_units: dosageUnitsOf(of_strength),
  }
}

// What a medication says about its form, route and strengths, beyond its concept
type Specifics = {
  form: SnomedConcept | null
  route: SnomedConcept | null
  strengths: MedicationStrength[] | null
}

// The options that are of the form, route and strengths given, and whose strengths are per what is given
export function matching(
  options: MedicinalProductOption[],
  { form, route, strengths, per }: Specifics & { per?: MedicationPer },
): MedicinalProductOption[] {
  return options.filter((option) =>
    (!form || option.form?.name === form.name) &&
    (!route || option.route?.name === route.name) &&
    (!strengths || strengthsKey(strengthsOf(option)) === strengthsKey(strengths)) &&
    (!per || equal(option.per, per))
  )
}

// The form, route, strengths and what they are per that every option agrees on, each null where they differ or there are no options
export function agreed(options: MedicinalProductOption[]): Specifics & { per: MedicationPer } {
  const forms = distinct(options.map((option) => option.form), (form) => form?.name ?? '')
  const routes = distinct(options.map((option) => option.route), (route) => route?.name ?? '')
  const strengths = distinct(options.map(strengthsOf), strengthsKey)
  const pers = distinct(options.map((option) => option.per), perKey)
  return {
    form: only(forms) ?? null,
    route: only(routes) ?? null,
    strengths: only(strengths) ?? null,
    per: only(pers) ?? null,
  }
}

// The clinical drug a brand is, among the options of its medicinal product, or all of them when it is not known to be one
export function optionsOfBrand(options: MedicinalProductOption[], brand: MedicinalProductBrand | null): MedicinalProductOption[] {
  const of_brand = options.filter((option) => option.clinical_drug.snomed_concept_id === brand?.clinical_drug_id)
  return of_brand.length ? of_brand : options
}

// The brands that may be of the form, route and strengths given: all but those known to be of others
export function brandsMatching(brands: MedicinalProductBrand[], options: MedicinalProductOption[], in_effect: Specifics): MedicinalProductBrand[] {
  if (!options.length) return brands
  return brands.filter((brand) => matching(optionsOfBrand(options, brand), in_effect).length)
}

// The options a medication's concept covers: the one clinical drug, those of the medicinal product form, or all of them
function optionsUnder(snomed_concept: Lang['medication']['snomed_concept'], options: MedicinalProductOption[]): MedicinalProductOption[] {
  switch (snomed_concept.category) {
    case 'clinical drug':
      return options.filter((option) => option.clinical_drug.name === snomed_concept.name)
    case 'medicinal product form':
      return options.filter((option) => option.medicinal_product_form?.name === snomed_concept.name)
    case 'medicinal product':
      return options
  }
}

/*
  The medication as specifically as the form, route and strengths in effect pin it down. When
  they leave one option, it is that clinical drug. When the options left are all of one medicinal
  product form ("... in oral dose form"), it is that. Otherwise it is the medicinal product picked.
  The form, route and strengths are then recorded only where the concept does not already say
  them, that is where the options it covers differ.
*/
export function mostSpecificMedication(
  options: MedicinalProductOption[],
  { medicinal_product_name, medication_id, ...in_effect }: Specifics & {
    // The medicinal product picked in the search, as in "Product containing only amoxicillin"
    medicinal_product_name: string
    medication_id: string | null
  },
): Lang['medication'] {
  const remaining = matching(options, in_effect)
  const clinical_drug = only(remaining)?.clinical_drug
  const medicinal_product_form = remaining.length ? only(distinct(remaining.map((option) => option.medicinal_product_form), (form) => form?.name ?? '')) : null

  const snomed_concept: Lang['medication']['snomed_concept'] = clinical_drug
    ? { atom: 'snomed_concept', name: clinical_drug.name, category: 'clinical drug' }
    : medicinal_product_form
    ? { atom: 'snomed_concept', name: medicinal_product_form.name, category: 'medicinal product form' }
    : { atom: 'snomed_concept', name: medicinal_product_name, category: 'medicinal product' }

  const implied = agreed(optionsUnder(snomed_concept, options))
  const strengths = implied.strengths ? null : in_effect.strengths
  return {
    atom: 'medication',
    snomed_concept,
    form: in_effect.form && !implied.form ? asConcept(in_effect.form) : null,
    route: in_effect.route && !implied.route ? asConcept(in_effect.route) : null,
    strengths,
    // Recorded with the strengths it is of, as the options with them say
    per: strengths ? agreed(remaining).per : null,
    medication_id,
  }
}

/*
  The medication with the form, route and strengths it does not record filled in, where every option
  it may be agrees on them. The options are those its concept covers.
*/
export function fillImplied(medication: Lang['medication'], options: MedicinalProductOption[]): Lang['medication'] {
  const implied = agreed(matching(options, medication))
  const form = medication.form ?? implied.form
  const route = medication.route ?? implied.route
  return {
    ...medication,
    form: form && asConcept(form),
    route: route && asConcept(route),
    strengths: medication.strengths ?? implied.strengths,
    per: medication.strengths ? medication.per : implied.per,
  }
}

/*
  The inverse of mostSpecificMedication, to describe a medication in full: as the medicinal product,
  with the form, route and strengths its concept and what it records imply filled back in. Without
  its options a medication is left as recorded.
*/
export function withImplied(
  medication: Lang['medication'],
  options: MedicinalProductOption[],
  medicinal_product_name: string,
): Lang['medication'] {
  const under = optionsUnder(medication.snomed_concept, options)
  if (!under.length) return medication
  return {
    ...fillImplied(medication, under),
    snomed_concept: { atom: 'snomed_concept', name: medicinal_product_name, category: 'medicinal product' },
  }
}

// One schedule as entered in its inputs, each blank when not given
export type EnteredSchedule = {
  dosage: string
  // As dosageUnitsInEffect gives, null until chosen where there is a choice
  dosage_units: string | null
  // A PrescriptionFrequency, as in "bd", or CUSTOM_FREQUENCY
  frequency: string
  // How many of its units a custom frequency is every
  frequency_every: string
  frequency_every_units: FrequencyUnit
  // YYYY-MM-DD
  start: string
  // The last day it is taken, YYYY-MM-DD, blank when it is taken indefinitely
  end: string
}

const YYYY_MM_DD = /^\d{4}-\d{2}-\d{2}$/

const DAY_MS = 24 * 60 * 60 * 1000

/*
  How long a medication is taken from its start to its end, both days included, in the largest
  units it is a whole number of: from 1 to 7 December is 1 week, from 15 January to 14 April is
  3 months, from 1 to 10 December is 10 days. Null unless the end is on or after the start.
*/
export function durationBetween(start: string, end: string): { value: number; units: DurationUnit } | null {
  if (!YYYY_MM_DD.test(start) || !YYYY_MM_DD.test(end)) return null
  const from = new Date(`${start}T00:00:00Z`)
  // The day after the last, so that the last is included
  const until = new Date(`${end}T00:00:00Z`)
  until.setUTCDate(until.getUTCDate() + 1)
  const days = Math.round((until.getTime() - from.getTime()) / DAY_MS)
  if (!(days > 0)) return null
  if (until.getUTCDate() === from.getUTCDate()) {
    const months = (until.getUTCFullYear() - from.getUTCFullYear()) * 12 + until.getUTCMonth() - from.getUTCMonth()
    return months % 12 ? { value: months, units: 'month' } : { value: months / 12, units: 'year' }
  }
  return days % 7 ? { value: days, units: 'day' } : { value: days / 7, units: 'week' }
}

// A positive whole number entered, or null
function positiveWholeNumber(entered: string): number | null {
  const trimmed = entered.trim()
  return /^\d+$/.test(trimmed) && parseInt(trimmed) > 0 ? parseInt(trimmed) : null
}

function enteredFrequency({ frequency, frequency_every, frequency_every_units }: EnteredSchedule): TakingMedicationSchedule['frequency'] {
  if (isPrescriptionFrequency(frequency)) return frequency
  const every = frequency === CUSTOM_FREQUENCY ? positiveWholeNumber(frequency_every) : null
  return every ? { every: { value: every, units: frequency_every_units } } : null
}

// The schedule entered, or null when nothing was
export function enteredSchedule(entered: EnteredSchedule): TakingMedicationSchedule | null {
  const dosage_value = parseFloat(entered.dosage)
  const schedule: TakingMedicationSchedule = {
    dosage: dosage_value > 0 && entered.dosage_units ? { value: dosage_value, units: entered.dosage_units } : null,
    frequency: enteredFrequency(entered),
    duration: durationBetween(entered.start, entered.end),
    start: YYYY_MM_DD.test(entered.start) ? entered.start : null,
  }
  return schedule.dosage || schedule.frequency || schedule.duration || schedule.start ? schedule : null
}
