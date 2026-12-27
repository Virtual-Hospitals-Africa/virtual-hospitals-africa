import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { stripAnsiCode } from 'std/fmt/colors.ts'
import assertHasProperty from '../../../../util/assertHasProperty.ts'
import assertLength from '../../../../util/assertLength.ts'
import compactMap from '../../../../util/compactMap.ts'
import { humanReadableJson } from '../../../../util/humanReadableJson.ts'
import parseJSON from '../../../../util/parseJSON.ts'
import uniq from '../../../../util/uniq.ts'
import { uniqBy } from '../../../../util/uniqBy.ts'
import generateUUID from '../../../../util/uuid.ts'
import { positive_decimal } from '../../../../util/validators.ts'
import { forms_with_singular_doses, ParsedIngredient, ParsedMedication, percentageOf, unaffiliated_form_to_route, withoutRepeats } from './shared.ts'

type ZimbabweMedicationCsvRow = {
  trade_name: string
  generic_name: string
  forms: string
  strength: string
  category: string
  registration_no: string
  applicant_name: string
  manufacturers: string
}

export function parseMedicationZimbabwe(
  medication: ZimbabweMedicationCsvRow,
): ParsedMedication {
  const drug_ingredients = medication.generic_name.split(';').map((ingredient) => ingredient.trim()).filter((ingredient) => ingredient !== 'PLACEBO')
  const strength_strings = splitStrengthsZimbabwe(medication.strength, drug_ingredients.length)
  assertEquals(strength_strings.length, drug_ingredients.length, `Drug has more strengths listed than ingredients`)

  const strengths = strength_strings.map(parseSingleStrength)

  // "200; 40 MG/5ML" and "0.1; 0.5% W/W" say only once what the numbers are of
  const strength_units = uniq(compactMap(strengths, ({ units }) => units))
  const measured = strengths.map((strength, i): { ingredient: ParsedIngredient; measure?: DoseMeasure } => {
    const name = drug_ingredients[i]
    if (strength.unreadable) return { ingredient: { name, strength: null } }
    if (!strength.units) assertLength(strength_units, 1)
    const units = strength.units ?? strength_units[0]
    if (!units.startsWith('%')) return { ingredient: { name, strength: { value: strength.value, units } }, measure: strength.measure }

    const percentage = percentageOf({ value: strength.value, qualifier: units.slice(1) || undefined, form: medication.forms })
    if (!percentage) return { ingredient: { name, strength: null } }
    return {
      ingredient: { name, strength: { value: strength.value, units: percentage.units } },
      measure: { value: '100', units: percentage.dosage_units },
    }
  })

  const [form_raw, route] = medication.forms.split(';').map((s) => s.trim())
  const form = form_raw === 'PELLETS' ? 'PELLET' : form_raw
  // deno-lint-ignore no-explicit-any
  const routes = route ? [route] : (unaffiliated_form_to_route as any)[form]

  if (!routes) {
    throw new Error('No routes')
  }

  const measures = uniqBy(compactMap(measured, ({ measure }) => measure), ({ value, units }) => `${value} ${units}`)
  assert(measures.length <= 1, `Strengths are not all per the same amount: ${medication.strength}`)
  const [measure = { value: '1', units: forms_with_singular_doses.find((f) => medication.forms.includes(f)) || 'DOSE' }] = measures

  return {
    ...medication,
    form,
    routes,
    doses: [{
      ...measure,
      form,
      ingredients: withoutRepeats(measured.map(({ ingredient }) => ingredient)),
    }],
    country: 'ZW',
  }
}

type DoseMeasure = { value: string; units: string }

// "200; 40 MG/5ML", or at times "250/200 MG", though not the "240MG/5ML" of a combination given only as a total
function splitStrengthsZimbabwe(strength: string, ingredient_count: number): string[] {
  const normalized = strength.toUpperCase()
    .replace(/I\.U\.?/g, 'IU')
    // "0,5MG"
    .replace(/(\d),(?=\d)/g, '$1.')
    // "100 000IU"
    .replace(/(\d)((?: 000)+)/g, (_, digit: string, thousands: string) => digit + thousands.replaceAll(' ', ''))
    // "5X10^6 U" and "5M IU"
    .replace(/X10\^6\s*(?=I?U\b)/g, 'M')
    .replace(/(\d)\s*M\s+(?=IU\b)/g, '$1M')
  const parts = normalized.split(';').map((part) => part.trim())
  if (parts.length >= ingredient_count) return parts
  const split_at_slashes = parts.flatMap((part) => part.split(/\/(?=\s*\d+(?:\.\d+)?(?!\s*ML|[\d.]))/)).map((part) => part.trim())
  return split_at_slashes.length === ingredient_count ? split_at_slashes : parts
}

const positive_decimal_regex = /\d*(\.\d+)?/
const text_regex = /[a-zA-Z]+/g
const PERCENTAGE = /^[\d.]+\s*(?:%|PERCENT)\s*\(?(?<by>W\/?W|M\/M|[WMV]\/V)?\)?$/
// "1% W/V/20ML", but not "8.1% W/W /5ML", which may be of a weight or of a volume
const PERCENTAGE_OF_CONTAINER = /^[\d.]+\s*%\s*(?<by>[WM]\/V)\s*\/\s*\d+\s*ML$/

type SingleStrength = {
  value: string
  // In percent, "%" and what it is by, if said: "%W/V"
  units?: string
  measure?: DoseMeasure
  unreadable?: boolean
}

function parseSingleStrength(part: string): SingleStrength {
  const [strength, dosage] = part.split('/').map((s) => s.trim())
  assert(strength, `strength is empty for ${part}`)

  const value_text = strength.match(positive_decimal_regex)?.[0]
  const value = String(positive_decimal.parse(value_text))

  if (/%|PERCENT/.test(part)) {
    const percentage = part.match(PERCENTAGE) ?? part.match(PERCENTAGE_OF_CONTAINER)
    return percentage ? { value, units: `%${percentage.groups?.by ?? ''}` } : { value, unreadable: true }
  }

  const units = strength.match(text_regex)?.[0]
  const dosage_units = dosage?.match(text_regex)?.[0]
  if (!dosage || !dosage_units) return { value, units }

  const dosage_value = String(positive_decimal.parse(dosage.match(positive_decimal_regex)?.[0] || '1'))
  return { value, units, measure: { value: dosage_value, units: dosage_units } }
}

export async function seedDataFromJSONZimbabwe() {
  const zimbabwe_medications: ZimbabweMedicationCsvRow[] = await parseJSON(
    './db/resources/zimbabwe_list_of_medications.json',
  )

  const form_rewrite = {
    'GRANULES, FOR SUSPENSION; ORAL': 'GRANULE, FOR SUSPENSION; ORAL',
    'CAPSULES RECTAL': 'CAPSULE; RECTAL',
    'LOTIONS': 'LOTION; TOPICAL',
    'PELLETS': 'PELLET',
    'WAFERS': 'WAFER',
    'CREAMS': 'CREAM',
  }

  for (const row of zimbabwe_medications) {
    if (row.forms in form_rewrite) {
      // deno-lint-ignore no-explicit-any
      row.forms = (form_rewrite as any)[row.forms]
    }
  }

  // Generate UUIDs for empty registration numbers
  for (const row of zimbabwe_medications) {
    if (!row.registration_no) {
      row.registration_no = generateUUID()
    }
  }

  // deno-lint-ignore no-explicit-any
  const failed_zimbabwe: any[] = []
  const parsed = compactMap(zimbabwe_medications, (medication) => {
    try {
      const register_says = `${medication.generic_name}, ${medication.strength}, ${medication.forms}`
      const parsed_medication: ParsedMedication = { ...parseMedicationZimbabwe(medication), register_says }
      assertHasProperty(parsed_medication, 'registration_no')
      return parsed_medication
    } catch (e) {
      failed_zimbabwe.push({
        medication,
        // deno-lint-ignore no-explicit-any
        reason: stripAnsiCode((e as any).message),
      })
    }
  })

  Deno.writeTextFileSync('./db/resources/12_inventory_medication_zimbabwe_failed_imports.json', humanReadableJson(failed_zimbabwe))
  return parsed
}
