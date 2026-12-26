import compact from '../util/compact.ts'
import type { SnomedCategory } from '../db.d.ts'
import type { TimeUnit } from '../types.ts'
import { assert } from 'std/assert/assert.ts'
import type { Lang, MedicationCategory, MedicationMeasurement, TakingMedicationSchedule } from './s_expression_schemas.ts'

// The SNOMED categories a (medication) may name, from least to most specific
export const MEDICATION_CATEGORIES = ['medicinal product', 'medicinal product form', 'clinical drug'] as const

export function asMedicationCategory({ name, category }: { name: string; category: SnomedCategory }): MedicationCategory {
  const medication_category = MEDICATION_CATEGORIES.find((medication_category) => medication_category === category)
  assert(medication_category, `${name} is a ${category}, not a medication`)
  return medication_category
}

// The units a schedule's duration may be given in
export const DURATION_UNITS = ['day', 'week', 'month', 'year'] as const satisfies readonly TimeUnit[]

// One schedule of a medication as read back as JSON from its records, see db/models/patient_findings_taking_medication.ts
export type MedicationScheduleRow = {
  id: string
  // The schedule this one temporally follows: the one taken before it
  follows_id: string | null
  // Whether the schedule is still on record. One that is not still places those that follow it
  still_valid: boolean
  dosage: { value: string | number; units: string } | null
  frequency: { name: string; category: SnomedCategory } | null
  duration: { value: string | number; units: string } | null
  // YYYY-MM-DD
  start_date: string | null
}

const TIME_UNITS: readonly TimeUnit[] = ['second', 'minute', 'hour', 'day', 'week', 'month', 'year']

/*
  The rows with each after the one it follows: a schedule that follows none (or one that is not
  among the rows) comes first, then whatever follows it, and so on down the chain. Rows that
  follow the same schedule, or none, keep the order they were given in, as do any left over
  because they only follow each other.
*/
export function schedulesInOrder<Row extends { id: string; follows_id: string | null }>(rows: Row[]): Row[] {
  const ids = new Set(rows.map((row) => row.id))
  const followsOneOfThese = (row: Row) => row.follows_id !== null && ids.has(row.follows_id)
  const in_order: Row[] = []
  const placed = new Set<string>()

  function place(row: Row) {
    if (placed.has(row.id)) return
    placed.add(row.id)
    in_order.push(row)
    rows.filter((other) => other.follows_id === row.id).forEach(place)
  }

  rows.filter((row) => !followsOneOfThese(row)).forEach(place)
  rows.forEach(place)
  return in_order
}

// The schedules still on record, in the order they are taken
export function schedulesFromRows(rows: MedicationScheduleRow[]): TakingMedicationSchedule[] {
  return schedulesInOrder(rows).filter((row) => row.still_valid).map(scheduleFromRow)
}

function scheduleFromRow({ dosage, frequency, duration, start_date }: MedicationScheduleRow): TakingMedicationSchedule {
  const duration_units = duration && TIME_UNITS.find((units) => units === duration.units)
  assert(!duration || duration_units, `A duration is in ${TIME_UNITS.join(', ')}, not ${duration?.units}`)
  return {
    dosage: dosage && { value: Number(dosage.value), units: dosage.units },
    frequency: frequency && { atom: 'snomed_concept', ...frequency },
    duration: duration && duration_units ? { value: Number(duration.value), units: duration_units } : null,
    start: start_date,
  }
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

/*
  Each ingredient with its strength, and what that strength is per when it is not per unit of presentation:
    "Amoxicillin 500 mg", "Amoxicillin 25 mg/mL",
    "Amoxicillin 400 mg + clavulanic acid 57 mg per mL"
*/
export function ingredientStrengthsDisplay(
  ingredients: { name: string; strength: MedicationMeasurement }[],
  // "mL", "24 h", or null for a strength per tablet, capsule...
  per: string | null,
): string {
  const each = ingredients.map(({ name, strength }) => `${lowerFirst(name)} ${measurementDisplay(strength, ' ')}`)
  const display = each.length > 1 ? compact([each.join(' + '), per && `per ${per}`]).join(' ') : compact([each[0], per]).join('/')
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

// "1 tablet once daily for 5 days"
export function scheduleDisplay({ dosage, frequency, duration }: TakingMedicationSchedule): string | null {
  return compact([
    dosage && pluralized(dosage.value, dosage.units),
    frequency && frequency.name.toLowerCase(),
    duration && `for ${pluralized(duration.value, duration.units)}`,
  ]).join(' ') || null
}

export type MedicationDisplay = {
  // "10mg", or "500mg/125mg" for a product with several active ingredients
  strength: string | null
  // "cetirizine"
  name: string
  // "tablet", or "oral" for a medicinal product form
  form: string | null
  // "1 tablet once daily for 5 days", with each later schedule after ", then "
  schedule: string | null
  // "10mg cetirizine tablet"
  short: string
  // "10mg cetirizine tablet, 1 tablet once daily for 5 days"
  full: string
}

export function medicationDisplay(node: Lang['medication'] | Lang['taking_medication']): MedicationDisplay {
  const medication = node.atom === 'taking_medication' ? node.medication : node
  const schedules = node.atom === 'taking_medication' ? node.schedules : []
  const { snomed_concept } = medication

  const strength = medication.strengths.length ? medication.strengths.map((s) => measurementDisplay(s)).join('/') : null
  // A clinical drug's name says everything about it, so it is shown as named
  const name = snomed_concept.category === 'clinical drug'
    ? snomed_concept.name.replace(/^Product containing (only |precisely )?/i, '')
    : activeIngredientsDisplay(snomed_concept.name)
  const form = medication.form?.name.toLowerCase() ??
    (snomed_concept.category === 'medicinal product form' ? doseFormDisplay(snomed_concept.name) : null)
  const schedule = compact(schedules.map(scheduleDisplay)).join(', then ') || null
  const short = compact([strength, name, form]).join(' ')
  return {
    strength,
    name,
    form,
    schedule,
    short,
    full: compact([short, schedule]).join(', '),
  }
}
