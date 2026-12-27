import compact from '../util/compact.ts'
import entries from '../util/entries.ts'
import type { SnomedCategory } from '../db.d.ts'
import type { ExactTimeSpecification, MedicationContainer, MedicinalProductBrand, MultiScheduleDose, SnomedConcept, TimeUnit } from '../types.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type { Lang, MedicationCategory, MedicationMeasurement, MedicationPer, MedicationStrength, TakingMedicationSchedule } from './s_expression_schemas.ts'
import {
  ALTERNATE_DAYS,
  AS_REQUIRED,
  BEDTIME,
  BEFORE_MEAL,
  DAILY,
  EVENING,
  EVERY_EIGHT_HOURS,
  EVERY_EVENING,
  EVERY_FIFTEEN_MINUTES,
  EVERY_FORTY_EIGHT_HOURS,
  EVERY_FOUR_HOURS,
  EVERY_MORNING,
  EVERY_SEVENTY_TWO_HOURS,
  EVERY_SIX_HOURS,
  EVERY_THIRTY_MINUTES,
  EVERY_THREE_HOURS,
  EVERY_TWELVE_HOURS,
  EVERY_TWENTY_FOUR_HOURS,
  EVERY_TWO_HOURS,
  FOUR_TIMES_DAILY,
  HOURLY,
  MORNING,
  NIGHT_TIME,
  ONCE_A_DAY_AT_BEDTIME,
  ONCE_A_WEEK,
  ONCE_DAILY,
  ONCE_MONTHLY,
  SPECIFIED_TIME,
  STAT,
  SUFFICIENT_DOSE_AMOUNT,
  THREE_TIMES_DAILY,
  THREE_TIMES_MONTHLY,
  THREE_TIMES_WEEKLY,
  TWICE_A_DAY,
  TWICE_MONTHLY,
  TWICE_WEEKLY,
} from './snomed_concepts.ts'

export const DOSAGES: [string, string][] = [
  ['¼', '0.25'],
  ['½', '0.5'],
  ['1', '1'],
  ['2', '2'],
  ['3', '3'],
  ['4', '4'],
  ['5', '5'],
  ['6', '6'],
  ['7', '7'],
  ['8', '8'],
  ['9', '9'],
  ['10', '10'],
]

export const PrescriptionFrequencies = {
  ac: 'before meals',
  am: 'morning',
  nocte: 'night',
  od: 'once a day',
  pm: 'afternoon or evening',
  q15: 'every 15 minutes',
  q30: 'every 30 minutes',
  q1h: 'every hour',
  q2h: 'every 2 hours',
  q3h: 'every 3 hours',
  q4h: 'every 4 hours',
  q6h: 'every 6 hours',
  q8h: 'every 8 hours',
  qd: 'every day',
  bd: '2 times daily',
  tds: '3 times a day',
  qid: '4 times a day',
  qod: 'alternate days',
  qmane: 'every morning',
  qn: 'every evening',
  q12h: 'every 12 hours',
  q24h: 'every 24 hours',
  q48h: 'every 48 hours',
  q72h: 'every 72 hours',
  hs: 'at bedtime',
  qhs: 'daily at bedtime',
  qw: 'once a week',
  bw: 'twice a week',
  tw: 'three times a week',
  qm: 'once a month',
  bm: 'twice a month',
  tm: 'three times a month',
  qs: 'sufficient enough quantity',
  stat: 'immediately, now',
  prn: 'when necessary',
  at: 'at the time specified',
}

export type PrescriptionFrequency = keyof typeof PrescriptionFrequencies

// The SNOMED concept a frequency is kept on record as
export const PRESCRIPTION_FREQUENCY_CONCEPTS: Record<
  PrescriptionFrequency,
  SnomedConcept
> = {
  ac: BEFORE_MEAL,
  am: MORNING,
  nocte: NIGHT_TIME,
  od: ONCE_DAILY,
  pm: EVENING,
  q15: EVERY_FIFTEEN_MINUTES,
  q30: EVERY_THIRTY_MINUTES,
  q1h: HOURLY,
  q2h: EVERY_TWO_HOURS,
  q3h: EVERY_THREE_HOURS,
  q4h: EVERY_FOUR_HOURS,
  q6h: EVERY_SIX_HOURS,
  q8h: EVERY_EIGHT_HOURS,
  qd: DAILY,
  bd: TWICE_A_DAY,
  tds: THREE_TIMES_DAILY,
  qid: FOUR_TIMES_DAILY,
  qod: ALTERNATE_DAYS,
  qmane: EVERY_MORNING,
  qn: EVERY_EVENING,
  q12h: EVERY_TWELVE_HOURS,
  q24h: EVERY_TWENTY_FOUR_HOURS,
  q48h: EVERY_FORTY_EIGHT_HOURS,
  q72h: EVERY_SEVENTY_TWO_HOURS,
  hs: BEDTIME,
  qhs: ONCE_A_DAY_AT_BEDTIME,
  qw: ONCE_A_WEEK,
  bw: TWICE_WEEKLY,
  tw: THREE_TIMES_WEEKLY,
  qm: ONCE_MONTHLY,
  bm: TWICE_MONTHLY,
  tm: THREE_TIMES_MONTHLY,
  qs: SUFFICIENT_DOSE_AMOUNT,
  stat: STAT,
  prn: AS_REQUIRED,
  at: SPECIFIED_TIME,
}

// Read back from the record. Each frequency has a concept of its own.
const CONCEPT_ID_TO_PRESCRIPTION_FREQUENCY = new Map(
  entries(PRESCRIPTION_FREQUENCY_CONCEPTS).map(([frequency, concept]) => [concept.id, frequency]),
)
assertEquals(CONCEPT_ID_TO_PRESCRIPTION_FREQUENCY.size, Object.keys(PRESCRIPTION_FREQUENCY_CONCEPTS).length)

export function prescriptionFrequencyOfConcept(concept: { id: string; name: string }): PrescriptionFrequency {
  const frequency = CONCEPT_ID_TO_PRESCRIPTION_FREQUENCY.get(concept.id)
  assert(frequency, `${concept.name} is not a frequency a medication is taken at`)
  return frequency
}

export function isPrescriptionFrequency(
  frequency: string,
): frequency is PrescriptionFrequency {
  return Object.hasOwn(PrescriptionFrequencies, frequency)
}

export function containerLabels(form: string) {
  switch (form) {
    case 'TABLET':
    case 'TABLET, COATED':
      return { size: 'Tablets per box', number_of: 'Number of boxes' }
    case 'CAPSULE':
      return { size: 'Capsules per box', number_of: 'Number of boxes' }
    case 'SOLUTION':
    case 'INJECTABLE':
      return { size: 'Bottle size', number_of: 'Number of bottles' }
    default:
      return { size: 'Container size', number_of: 'Number of containers' }
  }
}

// The SNOMED categories a (medication) may name, from least to most specific
export const MEDICATION_CATEGORIES = ['medicinal product', 'medicinal product form', 'clinical drug'] as const

export function asMedicationCategory({ name, category }: { name: string; category: SnomedCategory }): MedicationCategory {
  const medication_category = MEDICATION_CATEGORIES.find((medication_category) => medication_category === category)
  assert(medication_category, `${name} is a ${category}, not a medication`)
  return medication_category
}

// The units a custom frequency, every so many of them, may be given in
export const FREQUENCY_UNITS = ['hour', 'day', 'week', 'month'] as const satisfies readonly TimeUnit[]

// One schedule of a medication as read back as JSON from its records, see db/models/patient_findings_taking_medication.ts
export type MedicationScheduleRow = {
  dosage: { value: string | number; units: string } | null
  // The concept the frequency is on record as, see PRESCRIPTION_FREQUENCY_CONCEPTS
  frequency: { id: string; name: string } | null
  // Or the frequency as every so many units, a measurement (8 "hour")
  frequency_every: { value: string | number; units: string } | null
  duration: { value: string | number; units: string } | null
  dose_description: string | null
  // YYYY-MM-DD
  start_date: string | null
}

const TIME_UNITS: readonly TimeUnit[] = ['second', 'minute', 'hour', 'day', 'week', 'month', 'year']

// A span of time read back from a measurement, whose units are free text on record
export function exactTime(measurement: { value: string | number; units: string }): ExactTimeSpecification {
  const units = TIME_UNITS.find((units) => units === measurement.units)
  assert(units, `A span of time is in ${TIME_UNITS.join(', ')}, not ${measurement.units}`)
  return { value: Number(measurement.value), units }
}

export function scheduleFromRow(
  { dosage, frequency, frequency_every, duration, dose_description, start_date }: MedicationScheduleRow,
): TakingMedicationSchedule {
  return {
    dosage: dosage && { value: Number(dosage.value), units: dosage.units },
    frequency: frequency ? prescriptionFrequencyOfConcept(frequency) : frequency_every && { every: exactTime(frequency_every) },
    duration: duration && exactTime(duration),
    dose_description,
    start: start_date,
  }
}

// A schedule and the one it temporally follows: the one taken before it
export type ScheduleLink = { id: string; follows_id: string | null }

/*
  The schedules with each after the one it follows: a schedule that follows none (or one that is
  not among them) comes first, then whatever follows it, and so on down the chain. Those that
  follow the same schedule, or none, keep the order they were given in, as do any left over
  because they only follow each other.
*/
export function schedulesInOrder<Link extends ScheduleLink>(links: Link[]): Link[] {
  const ids = new Set(links.map((link) => link.id))
  const followsOneOfThese = (link: Link) => link.follows_id !== null && ids.has(link.follows_id)
  const in_order: Link[] = []
  const placed = new Set<string>()

  function place(link: Link) {
    if (placed.has(link.id)) return
    placed.add(link.id)
    in_order.push(link)
    links.filter((other) => other.follows_id === link.id).forEach(place)
  }

  links.filter((link) => !followsOneOfThese(link)).forEach(place)
  links.forEach(place)
  return in_order
}

// How a medicinal product form is named: "... in oral dose form", or a few "... in conventional release gas for inhalation"
const PRODUCT_DOSE_FORM = / in (?:(.*) dose form|(conventional release .*))$/i

/*
  What a medicinal product form's name says of its form. "In oral dose form" says only the route.
    "Product containing only amoxicillin in oral dose form" -> { form: "oral", route: "Oral" }
*/
export function doseFormOfProduct(medicinal_product_form_name: string): { form: string; route: string | null } | null {
  const [, route, form] = medicinal_product_form_name.match(PRODUCT_DOSE_FORM) ?? []
  if (route) return { form: route.toLowerCase(), route: route[0].toUpperCase() + route.slice(1) }
  return form ? { form, route: null } : null
}

/*
  "Product containing only amoxicillin and clavulanic acid" -> "amoxicillin + clavulanic acid"
  "Product containing only amoxicillin in oral dose form" -> "amoxicillin"
  A medicinal product is named for its active ingredients, which is how people refer to it.
*/
export function activeIngredientsDisplay(medicinal_product_name: string): string {
  return medicinal_product_name
    .replace(/^Product containing (only |precisely )?/i, '')
    .replace(PRODUCT_DOSE_FORM, '')
    .replaceAll(/,? and /g, ' + ')
    .replaceAll(', ', ' + ')
}

// Units a dose is measured out in, any amount of them, rather than counted in (tablets, capsules, puffs)
const MEASURED_DOSAGE_UNITS = new Set(['ml', 'l', 'µl', 'ul', 'g', 'mg', 'mcg', 'µg', 'ng', 'iu', 'unit', 'units', 'mu'])

export function isMeasuredDosage(dosage_units: string): boolean {
  return MEASURED_DOSAGE_UNITS.has(dosage_units.trim().toLowerCase())
}

// "Clavulanic acid" -> "clavulanic acid", leaving an acronym ("DNA") as it is
function lowerFirst(name: string): string {
  return /^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name
}

function upperFirst(line: string): string {
  return line && line[0].toUpperCase() + line.slice(1)
}

// Abbreviations for the units SNOMED measures strength in. Anything else is used as named.
const UNIT_ABBREVIATIONS: Record<string, string> = {
  'milligram': 'mg',
  'gram': 'g',
  'microgram': 'mcg',
  'nanogram': 'ng',
  'milliliter': 'mL',
  'microliter': 'µL',
  'international unit': 'IU',
  'unit': 'unit',
  'million unit': 'MU',
  'hour': 'h',
}

// "milligram" -> "mg", as a strength is shown
export function unitDisplay(snomed_unit_name: string): string {
  const lower = snomed_unit_name.toLowerCase()
  return UNIT_ABBREVIATIONS[lower] ?? lower.replaceAll(' ', '-')
}

// What a strength is per, leaving out a 1: "mL", "5 mL", "24 h". Null when per unit of presentation (a tablet).
export function perDisplay(per: MedicationPer): string | null {
  if (!per) return null
  const { value, units } = per.type === 'amount' ? per.amount : { value: per.time.value, units: unitDisplay(per.time.units) }
  return value === 1 ? units : `${value} ${units}`
}

/*
  Each ingredient with its strength, and what that strength is per when it is not per unit of presentation:
    "Amoxicillin 500 mg", "Amoxicillin 25 mg/mL",
    "Amoxicillin 400 mg + clavulanic acid 57 mg per mL"
*/
export function ingredientStrengthsDisplay(
  ingredients: { name: string; strength: MedicationMeasurement }[],
  per: MedicationPer,
): string {
  const per_display = perDisplay(per)
  const each = ingredients.map(({ name, strength }) => `${lowerFirst(name)} ${measurementDisplay(strength, ' ')}`)
  const display = each.length > 1 ? compact([each.join(' + '), per_display && `per ${per_display}`]).join(' ') : compact([each[0], per_display]).join('/')
  return upperFirst(display)
}

function measurementDisplay({ value, units }: MedicationMeasurement, separator = ''): string {
  return `${value}${separator}${units}`
}

function pluralized(value: number, units: string): string {
  const singular = units.replace(/s$/, '')
  return `${value} ${value === 1 ? singular : singular + 's'}`
}

// "once a day", or "every 8 hours" and "every day", as PrescriptionFrequencies says q8h and qd
function frequencyDisplay(frequency: NonNullable<TakingMedicationSchedule['frequency']>): string {
  if (typeof frequency === 'string') return PrescriptionFrequencies[frequency]
  const { value, units } = frequency.every
  return value === 1 ? `every ${units}` : `every ${pluralized(value, units)}`
}

// What a number of containers hold together: "10 mL" for 2 vials of 5 mL
export function containersVolumeDisplay(count: number, { volume }: MedicationContainer): string {
  // Rounded only past what floating point gets wrong: 3 of 1.7 mL are 5.1 mL, not 5.1000000000000005
  const total = Number((count * volume.value).toPrecision(12))
  return `${total} ${volume.units}`
}

/*
  "2 tablets" and "½ tablet", or "10 mL": what a dose is measured in is not counted, so not
  pluralized. One counted in a container of known volume says what that comes to: "2 vials (10 mL)".
*/
function dosageDisplay({ value, units }: MedicationMeasurement, container: MedicationContainer | null): string {
  if (isMeasuredDosage(units)) return `${value} ${units}`
  const [fraction] = value < 1 ? DOSAGES.find(([, dosage_value]) => Number(dosage_value) === value) ?? [] : []
  const counted = fraction ? `${fraction} ${units.replace(/s$/, '')}` : pluralized(value, units)
  return container?.units === units ? `${counted} (${containersVolumeDisplay(value, container)})` : counted
}

// What a dosage is of: the medication's strengths, or those of each dose of a pack, and the container of known volume it comes in
export type DosageOf = {
  doses: Lang['medication']['doses']
  container: MedicationContainer | null
}

type Dosage = Pick<TakingMedicationSchedule, 'dosage' | 'dose_description'>

/*
  How many times over a dosage is what the strengths are per: 2.5 for ½ a vial of 5 mL at so much per
  mL. Null when that can't be known: a vial of unknown volume, or a strength that is a rate.
*/
function timesStrength({ value, units }: MedicationMeasurement, per: MedicationPer, container: MedicationContainer | null): number | null {
  // Per tablet, which says nothing of a dose measured out
  if (!per) return isMeasuredDosage(units) ? null : value
  if (per.type === 'time') return null
  if (units === per.amount.units) return value / per.amount.value
  const in_container = container?.units === units && container.volume.units === per.amount.units
  return in_container ? value * container.volume.value / per.amount.value : null
}

/*
  A dosage with how much of each active ingredient it comes to, in the units of its strength:
    "½ vial (2.5 mL) = 50 mg", "5 mL = amoxicillin 200 mg + clavulanic acid 28.5 mg"
  Null when that is not known, or is only the strength over again, as of 1 tablet or 1 mL.
*/
export function dosageTotalDisplay({ dosage, dose_description }: Dosage, { doses, container }: DosageOf): string | null {
  if (!dosage || !doses) return null
  const strengths = doses.type === 'single' ? doses.strengths : doses.doses.find(({ description }) => description === dose_description)?.strengths ?? []
  const times = timesStrength(dosage, doses.per, container)
  if (!strengths.length || times === null || times === 1) return null
  // Rounded as containersVolumeDisplay is
  const total = strengths.map((strength) => ({ ...strength, value: Number((strength.value * times).toPrecision(12)) }))
  return `${dosageDisplay(dosage, container)} = ${lowerFirst(strengthsDetail(total, null))}`
}

/*
  How a schedule is taken, on one line: "1 tablet once a day for 5 days". When what the dosage comes
  to is said, how often it is taken has a line of its own: "2 tablets = 1000 mg", "Once a day for 5
  days". One of a pack's doses says which: "Pink tablet: 1 tablet once a day".
*/
export function scheduleLines(schedule: TakingMedicationSchedule, of: DosageOf): string[] {
  const { dose_description, dosage, frequency, duration } = schedule
  const total = dosageTotalDisplay(schedule, of)
  const how_often = compact([
    frequency && frequencyDisplay(frequency),
    duration && `for ${pluralized(duration.value, duration.units)}`,
  ]).join(' ')
  const [first, ...others] = total ? compact([total, how_often]) : compact([compact([dosage && dosageDisplay(dosage, of.container), how_often]).join(' ')])
  if (!first) return []
  return [dose_description ? `${dose_description}: ${first}` : first, ...others].map(upperFirst)
}

/*
  A medication with everything its concept, SNOMED and its record say about it, as
  medicationInFull (shared/medication_in_full.ts) gives it, for showing it in lines.
*/
export type MedicationInFull = {
  // The active ingredients, as SNOMED names them, in the order the product does: ['Amoxicillin', 'Clavulanic acid']
  ingredients: string[]
  doses: Lang['medication']['doses']
  // The manufactured dose form, 'Conventional release oral suspension', else the form recorded ('Suspension') or
  // registered for the brand ('suspension'), or the route of a medicinal product form ('oral')
  form: string | null
  // For the icon: 'Suspension'
  basic_dose_form: string | null
  // For the icon: 'Oral'
  intended_site: string | null
  brand: MedicinalProductBrand | null
}

/*
  Amoxicillin + clavulanic acid (Augmentin)
  Amoxicillin 200 mg + clavulanic acid 28.5 mg conventional release oral tablet
  2 tablets = amoxicillin 400 mg + clavulanic acid 57 mg
  2 times daily for 5 days
  Then 1 tablet 2 times daily
*/
export type MedicationLines = {
  title: string
  detail: string | null
  // The lines of each schedule in turn, none when it isn't known how it is taken
  schedule: string[]
}

// "Amoxicillin + clavulanic acid"
function ingredientsTitle(ingredients: string[]): string {
  return upperFirst(ingredients.map(lowerFirst).join(' + '))
}

// "25 mg/mL" for one ingredient, "Amoxicillin 200 mg + clavulanic acid 28.5 mg" for several
function strengthsDetail(strengths: MedicationStrength[], per: MedicationPer): string {
  const [strength, ...others] = strengths
  if (others.length) return strengthsDisplay({ strengths, per })
  return compact([measurementDisplay(strength, ' '), perDisplay(per)]).join('/')
}

// "Amoxicillin 200 mg + clavulanic acid 28.5 mg", naming the ingredient even when there is only one
export function strengthsDisplay({ strengths, per }: { strengths: MedicationStrength[]; per: MedicationPer }): string {
  return ingredientStrengthsDisplay(strengths.map((strength) => ({ name: strength.ingredient.name, strength })), per)
}

/*
  What one dose of a pack is: "125 mg capsule", or where its description does not say its strength,
  "Pink tablet (drospirenone 3 mg + ethinylestradiol 20 mcg)"
*/
export function packDoseDisplay({ description, strengths }: MultiScheduleDose['doses'][number], per: MedicationPer): string {
  if (description.startsWith(strengthsDetail(strengths, per))) return description
  return `${description} (${lowerFirst(strengthsDisplay({ strengths, per }))})`
}

// What a pack is, given what each of its doses is: "Pink tablet (drospirenone 3 mg), yellow tablet (levomefolate 0.451 mg)"
export function packDisplay(dose_displays: string[]): string {
  return dose_displays.map((display, index) => index ? lowerFirst(display) : display).join(', ')
}

function dosesDetail({ doses, form }: MedicationInFull): string | null {
  // Its doses' descriptions say the form of each
  if (doses?.type === 'multi') return packDisplay(doses.doses.map((dose) => packDoseDisplay(dose, doses.per)))
  return compact([doses && strengthsDetail(doses.strengths, doses.per), form?.toLowerCase()]).join(' ') || null
}

export function medicationLines(in_full: MedicationInFull, schedules: TakingMedicationSchedule[]): MedicationLines {
  const name = ingredientsTitle(in_full.ingredients)
  const of = { doses: in_full.doses, container: in_full.brand?.container ?? null }
  const each = schedules.map((schedule) => scheduleLines(schedule, of)).filter((lines) => lines.length)
  return {
    title: in_full.brand ? `${name} (${in_full.brand.name})` : name,
    detail: dosesDetail(in_full),
    schedule: each.flatMap(([first, ...others], index) => [index ? `Then ${lowerFirst(first)}` : first, ...others]),
  }
}

/*
  "10mg cetirizine tablet", a medication in one line going by its record alone, as a log of records
  shows it. Several ingredients' strengths are "500mg/125mg", and need not name their ingredients.
*/
export function medicationShortDisplay(
  { snomed_concept, form, strengths }: Pick<Lang['medication'], 'snomed_concept' | 'form'> & { strengths: MedicationMeasurement[] | null },
): string {
  return compact([
    strengths?.map((strength) => measurementDisplay(strength)).join('/'),
    // A clinical drug's name says everything about it, so it is shown as named
    snomed_concept.category === 'clinical drug'
      ? snomed_concept.name.replace(/^Product containing (only |precisely )?/i, '')
      : activeIngredientsDisplay(snomed_concept.name),
    form?.name.toLowerCase() ?? (snomed_concept.category === 'medicinal product form' ? doseFormOfProduct(snomed_concept.name)?.form : null),
  ]).join(' ')
}
