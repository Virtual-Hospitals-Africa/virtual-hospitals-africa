import compact from '../util/compact.ts'
import entries from '../util/entries.ts'
import type { SnomedCategory } from '../db.d.ts'
import type { ExactTimeSpecification, SnomedConcept, TimeUnit } from '../types.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type { Lang, MedicationCategory, MedicationMeasurement, MedicationPer, TakingMedicationSchedule } from './s_expression_schemas.ts'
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

// The units a schedule's duration may be given in
export const DURATION_UNITS = ['day', 'week', 'month', 'year'] as const satisfies readonly TimeUnit[]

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

export function scheduleFromRow({ dosage, frequency, frequency_every, duration, start_date }: MedicationScheduleRow): TakingMedicationSchedule {
  return {
    dosage: dosage && { value: Number(dosage.value), units: dosage.units },
    frequency: frequency ? prescriptionFrequencyOfConcept(frequency) : frequency_every && { every: exactTime(frequency_every) },
    duration: duration && exactTime(duration),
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

/*
  "Product containing only amoxicillin and clavulanic acid" -> "amoxicillin + clavulanic acid"
  "Product containing only amoxicillin in oral dose form" -> "amoxicillin"
  A medicinal product is named for its active ingredients, which is how people refer to it.
*/
export function activeIngredientsDisplay(medicinal_product_name: string): string {
  return medicinal_product_name
    .replace(/^Product containing (only |precisely )?/i, '')
    .replace(/ in .* dose form$/i, '')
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
  return display[0].toUpperCase() + display.slice(1)
}

// "Product containing only amoxicillin in oral dose form" -> "oral"
function doseFormDisplay(medicinal_product_form_name: string): string | null {
  return medicinal_product_form_name.match(/ in (.*) dose form$/i)?.[1].toLowerCase() ?? null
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

// "2 tablets", or "10 mL": what a dose is measured in is not counted, so not pluralized
function dosageDisplay({ value, units }: MedicationMeasurement): string {
  return isMeasuredDosage(units) ? `${value} ${units}` : pluralized(value, units)
}

// "1 tablet once a day for 5 days"
export function scheduleDisplay({ dosage, frequency, duration }: TakingMedicationSchedule): string | null {
  return compact([
    dosage && dosageDisplay(dosage),
    frequency && frequencyDisplay(frequency),
    duration && `for ${pluralized(duration.value, duration.units)}`,
  ]).join(' ') || null
}

/*
  A medication with everything its concept, SNOMED and its record say about it, as
  medicationInFull (shared/medication_in_full.ts) gives it, for showing it in lines.
*/
export type MedicationInFull = {
  // The active ingredients, as SNOMED names them, in the order the product does: ['Amoxicillin', 'Clavulanic acid']
  ingredients: string[]
  strengths: Lang['medication']['strengths']
  per: Lang['medication']['per']
  // The manufactured dose form, 'Conventional release oral suspension', else the form recorded ('Suspension'), or the route of a medicinal product form ('oral')
  form: string | null
  // For the icon: 'Suspension'
  basic_dose_form: string | null
  // For the icon: 'Oral'
  intended_site: string | null
  brand_name: string | null
}

/*
  Amoxicillin + clavulanic acid (Augmentin)
  Amoxicillin 200 mg + clavulanic acid 28.5 mg conventional release oral tablet
  1 tablet 2 times daily
*/
export type MedicationLines = {
  title: string
  detail: string | null
  schedule: string | null
}

// "Amoxicillin + clavulanic acid"
function ingredientsTitle(ingredients: string[]): string {
  const title = ingredients.map(lowerFirst).join(' + ')
  return title && title[0].toUpperCase() + title.slice(1)
}

// "25 mg/mL" for one ingredient, "Amoxicillin 200 mg + clavulanic acid 28.5 mg" for several
function strengthsDetail(strengths: Lang['medication']['strengths'], per: Lang['medication']['per']): string | null {
  if (!strengths?.length) return null
  if (strengths.length > 1) {
    return ingredientStrengthsDisplay(strengths.map((strength) => ({ name: strength.ingredient.name, strength })), per)
  }
  const per_display = perDisplay(per)
  return compact([measurementDisplay(strengths[0], ' '), per_display]).join('/')
}

export function medicationLines(in_full: MedicationInFull, schedules: TakingMedicationSchedule[]): MedicationLines {
  const name = ingredientsTitle(in_full.ingredients)
  return {
    title: in_full.brand_name ? `${name} (${in_full.brand_name})` : name,
    detail: compact([strengthsDetail(in_full.strengths, in_full.per), in_full.form?.toLowerCase()]).join(' ') || null,
    schedule: compact(schedules.map(scheduleDisplay)).join(', then ') || null,
  }
}

export type MedicationDisplay = {
  // "10mg", or "500mg/125mg" for a product with several active ingredients
  strength: string | null
  // "cetirizine"
  name: string
  // "tablet", or "oral" for a medicinal product form
  form: string | null
  // "1 tablet once a day for 5 days", with each later schedule after ", then "
  schedule: string | null
  // "10mg cetirizine tablet"
  short: string
  // "10mg cetirizine tablet, 1 tablet once a day for 5 days"
  full: string
}

// A medication as medicationDisplay needs it. Its strengths need not name their ingredients.
type MedicationForDisplay = Omit<Lang['medication'], 'strengths' | 'per'> & { strengths: MedicationMeasurement[] | null }

type ShortDisplayParts = Pick<MedicationForDisplay, 'snomed_concept' | 'form' | 'strengths'>

function shortDisplayParts({ snomed_concept, form, strengths }: ShortDisplayParts) {
  return {
    strength: strengths?.length ? strengths.map((s) => measurementDisplay(s)).join('/') : null,
    // A clinical drug's name says everything about it, so it is shown as named
    name: snomed_concept.category === 'clinical drug'
      ? snomed_concept.name.replace(/^Product containing (only |precisely )?/i, '')
      : activeIngredientsDisplay(snomed_concept.name),
    form: form?.name.toLowerCase() ??
      (snomed_concept.category === 'medicinal product form' ? doseFormDisplay(snomed_concept.name) : null),
  }
}

// "10mg cetirizine tablet", a medication in one line, as a log of records shows it
export function medicationShortDisplay(medication: ShortDisplayParts): string {
  const { strength, name, form } = shortDisplayParts(medication)
  return compact([strength, name, form]).join(' ')
}

export function medicationDisplay(
  node: MedicationForDisplay | { atom: 'taking_medication'; medication: MedicationForDisplay; schedules: TakingMedicationSchedule[] },
): MedicationDisplay {
  const medication = node.atom === 'taking_medication' ? node.medication : node
  const schedules = node.atom === 'taking_medication' ? node.schedules : []

  const { strength, name, form } = shortDisplayParts(medication)
  const schedule = compact(schedules.map(scheduleDisplay)).join(', then ') || null
  const short = medicationShortDisplay(medication)
  return {
    strength,
    name,
    form,
    schedule,
    short,
    full: compact([short, schedule]).join(', '),
  }
}
