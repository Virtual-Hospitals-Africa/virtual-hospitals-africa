import { assert } from 'std/assert/assert.ts'
import z from 'zod'
import { assertArrayNonEmpty } from '../../../../util/arraySize.ts'
import entries from '../../../../util/entries.ts'
import { positive_decimal } from '../../../../util/validators.ts'
import { CLAUDE_GENERATED_PROBABLE_SOUTH_AFRICAN_PRODUCT_FORM_ROUTES } from '../../../resources/claude_generated_probable_product_form_routes_south_africa.ts'
import { stripAnsiCode } from 'std/fmt/colors.ts'
import { parseWithValues } from '../../../../util/assertMatches.ts'
import compactMap from '../../../../util/compactMap.ts'
import { groupBy } from '../../../../util/groupBy.ts'
import { humanReadableJson } from '../../../../util/humanReadableJson.ts'
import parseJSON from '../../../../util/parseJSON.ts'
import sortBy from '../../../../util/sortBy.ts'
import { uniqBy } from '../../../../util/uniqBy.ts'
import {
  FORMS_BY_WEIGHT,
  forms_with_singular_doses,
  ParsedDose,
  ParsedIngredient,
  ParsedMedication,
  percentageOf,
  unaffiliated_form_to_route,
  withoutRepeats,
} from './shared.ts'

const date = z.string().regex(/^\d{4}\/\d{2}\/\d{2}$/).transform((d) => d.split('/').join('-'))
const za_schema = z.object({
  'secureId': z.string(),
  'applicantName': z.string(),
  'appSecureId': z.string(),
  'application_no': z.string(),
  'licence_no': z.string(),
  'productName': z.string(),
  'status': z.enum(['Registered', 'Registrered', 'Old Medicine', 'Canceled']).transform((status) => status === 'Registrered' ? 'Registered' : status),
  'expiryDate': date,
  'reg_date': date,
  'ingredient': z.string(),
  'therapeutic_area': z.string().nullable(),
  'api': z.string(),
})

export type SouthAfricaMedicationRow = z.infer<typeof za_schema>

// Misspelling corrections: maps typos to canonical forms in unaffiliated_form_to_route
const south_africa_form_rewrite: Record<string, string> = {
  'ATBLET': 'TABLET',
  'TABET': 'TABLET',
  'TABLE': 'TABLET',
  'TABLER': 'TABLET',
  'TALBET': 'TABLET',
  'TABELT': 'TABLET',
  'TABLTE': 'TABLET',
  'TABLAET': 'TABLET',
  'TABLETT': 'TABLET',
  'SUPENSION': 'SUSPENSION',
  'SUPSENSION': 'SUSPENSION',
  'SUSPENION': 'SUSPENSION',
  'AMOULE': 'AMPOULE',
  'SULUTION': 'SOLUTION',
  'SOLUTTION': 'SOLUTION',
  'SOLOTION': 'SOLUTION',
  'LIQIUD': 'LIQUID',
  'PREIFILLED SYRINGE': 'PRE-FILLED SYRINGE',
  'PASSARY': 'PESSARY',
  'OPTHALMIC SUSPENSION': 'OPHTHALMIC SUSPENSION',
  'CENTERIC COATED TABLET': 'ENTERIC COATED TABLET',
  'RECONSTITUDED ENEMA': 'ENEMA',
  'TABLETS': 'TABLET',
  'SOLUTIONS': 'SOLUTION',
  'CAPSULES': 'CAPSULE',
}

type FormRoutes = { form: string; routes: string[] }

// Try to infer form and routes from the product name
function inferFormRoutesFromProductName(productName: string): FormRoutes | null {
  const upper = productName.toUpperCase()

  // "X FOR Y" patterns like "SUSPENSION FOR INJECTION"
  const for_match = upper.match(/\b(SUSPENSION|SOLUTION|POWDER|CONCENTRATE)\s+FOR\s+(INJECTION|INFUSION|INHALATION|ORAL USE)\b/)
  if (for_match) {
    const route = for_match[2] === 'INFUSION' ? 'INJECTION' : for_match[2] === 'ORAL USE' ? 'ORAL' : for_match[2]
    return { form: for_match[1], routes: [route] }
  }

  // Specific route keywords first (most specific)
  if (upper.includes('VACCINE')) return { form: 'VACCINE', routes: ['INJECTION'] }
  if (
    upper.includes('INHALER') || upper.includes('TURBUHALER') || upper.includes('ACCUHALER') ||
    upper.includes('ELIPTA') || upper.includes('BREEZHALER') || upper.includes('CLICKHALER') ||
    upper.includes('AUTOHALER') || upper.includes('TWISTHALER') || upper.includes('ECOHALER') ||
    upper.match(/\bDPI\b/) || upper.match(/\bCFC[\s-]FREE\b/)
  ) {
    return { form: 'INHALATION', routes: ['INHALATION'] }
  }
  if (upper.includes('NASAL') || upper.includes('NASULE')) {
    return { form: 'SPRAY', routes: ['NASAL'] }
  }
  if (upper.includes('EYE DROP') || upper.includes('EAR DROP')) {
    return { form: 'DROPS', routes: ['OPHTHALMIC'] }
  }
  if (upper.includes('INJECTION') || upper.includes('INJECTABLE')) {
    return { form: 'INJECTABLE', routes: ['INJECTION'] }
  }
  if (upper.includes('TABLET')) return { form: 'TABLET', routes: ['ORAL'] }
  if (upper.includes('CAPSULE')) return { form: 'CAPSULE', routes: ['ORAL'] }
  if (upper.includes('CREAM')) return { form: 'CREAM', routes: ['TOPICAL'] }
  if (upper.includes('OINTMENT')) return { form: 'OINTMENT', routes: ['TOPICAL'] }
  if (upper.includes('SYRUP')) return { form: 'SYRUP', routes: ['ORAL'] }
  if (upper.includes('SUSPENSION')) return { form: 'SUSPENSION', routes: ['ORAL'] }
  if (upper.includes('ENEMA')) return { form: 'SOLUTION', routes: ['RECTAL'] }
  if (upper.includes('SPRAY')) return { form: 'SPRAY', routes: ['NASAL', 'ORAL', 'TOPICAL'] }
  if (upper.includes('SUPPOSITORY')) return { form: 'SUPPOSITORY', routes: ['RECTAL', 'VAGINAL'] }
  if (upper.includes('VAGINAL')) return { form: 'SUPPOSITORY', routes: ['VAGINAL'] }
  if (upper.includes('PATCH')) return { form: 'PATCH', routes: ['TOPICAL'] }
  // Not GELUSIL, ANGELIQ or GELOFUSINE
  if (/GELS?\b/.test(upper)) return { form: 'GEL', routes: ['TOPICAL'] }
  if (upper.includes('LOTION')) return { form: 'LOTION', routes: ['TOPICAL'] }
  if (upper.includes('SHAMPOO')) return { form: 'SHAMPOO', routes: ['TOPICAL'] }
  if (upper.includes('SOLUTION')) return { form: 'SOLUTION', routes: ['INJECTION', 'ORAL'] }
  if (upper.includes('DROPS')) return { form: 'DROPS', routes: ['TOPICAL', 'ORAL'] }
  // Not CORALAN
  if (/\bORAL\b/.test(upper)) return { form: 'LIQUID', routes: ['ORAL'] }

  return null
}

// Forms that say what a medication is, unlike a "SOLUTION", which may be a spray, or a "CAPSULE" in an inhaler
const TELLING_FORM = /\b(TABLET|CAPSULE|CREAM|OINTMENT|LOTION|GEL|SUPPOSITORY|PESSARY|SACHET|LOZENGE|PATCH|SHAMPOO)S?$/

/*
  The form the register states over one the trade name suggests, where they differ: RUBRAGEL MINTS
  are tablets and TRAVOGEN VAGINAL is a cream. A part of the body in the name is still where it goes.
*/
function withStatedForm(inferred: FormRoutes, stated_form: string | undefined, { trade_name, units }: { trade_name: string; units?: string }): FormRoutes {
  const upper = trade_name.toUpperCase()
  // Sprays are not weighed: "100 G MUPIROCIN CALCIUM 2,15 G" is BANDERM NASAL, an ointment
  if (upper.includes('NASAL') && units === 'G' && !stated_form) return { form: 'OINTMENT', routes: ['NASAL'] }

  if (inferred.form === 'INHALATION' || inferred.form === 'VACCINE') return inferred
  // An enema may be a suspension as well as a solution
  if (inferred.form === 'SOLUTION' && stated_form === 'SUSPENSION') return { form: stated_form, routes: inferred.routes }
  // GASTROGEL is a suspension, as is one of ALUMINIUM HYDROXIDE GEL
  const form = stated_form?.match(TELLING_FORM)?.[1] ??
    (inferred.form === 'GEL' && !/(?<!HYDROXIDE )\bGELS?\b/.test(upper) && stated_form === 'SUSPENSION' ? stated_form : undefined)
  if (!form || form === inferred.form) return inferred
  // A sachet of ANDROGEL is still of gel
  if (form === 'SACHET' && FORMS_BY_WEIGHT.test(inferred.form)) return inferred

  const route = upper.match(/\b(NASAL|RECTAL|VAGINAL)\b/)?.[0]
  return { form, routes: route ? [route] : unaffiliated_form_to_route[form] ?? inferred.routes }
}

export async function seedDataFromJSONSouthAfrica() {
  const za_medications = parseWithValues(za_schema.array(), await parseJSON('./db/resources/sahpra.json'))
  const registered_za_medications_with_ingredients = za_medications
    .filter(({ status }) => status === 'Registered')
    .filter(({ ingredient }) => ingredient !== 'None')

  // deno-lint-ignore no-explicit-any
  const failed_south_africa: any[] = []
  const parsed = compactMap(uniqueByLicenceNumberWithLongerIngredient(), (medication): ParsedMedication | undefined => {
    try {
      return { ...parseMedicationSouthAfrica(medication), register_says: medication.ingredient }
    } catch (e) {
      failed_south_africa.push({
        medication,
        // deno-lint-ignore no-explicit-any
        reason: stripAnsiCode((e as any).message),
      })
    }
  })
  Deno.writeTextFileSync('./db/resources/12_inventory_medication_south_africa_failed_imports.json', humanReadableJson(failed_south_africa))
  return parsed

  function* uniqueByLicenceNumberWithLongerIngredient() {
    for (const medications of groupBy(registered_za_medications_with_ingredients, 'licence_no').values()) {
      yield sortBy(medications, (medication) => -medication.ingredient.length)[0]
    }
  }
}

export function parseMedicationSouthAfrica(
  medication: z.infer<typeof za_schema>,
): ParsedMedication {
  const { text, unstripped, equivalent_to_map } = initialSouthAfricaIngredientMassage(medication.ingredient)
  const ingredient = withEachDoseOfPack(text)

  // Split into multiple dose sections on "EACH" boundaries
  // e.g. "EACH BROWN TABLET CONTAINS: ... EACH WHITE TABLET CONTAINS: ..."
  const dose_sections = ingredient
    .split(/(?=EACH\s)/)
    .map((s: string) => s.replace(/^[,;\s]+/, '').trim())
    .filter(Boolean)
    .map(matchHeader)

  if (dose_sections.length === 0) {
    throw new Error(`No dose sections found: "${ingredient}"`)
  }

  // // Determine form/routes from the first section's header or product name
  // const first_header_match = dose_sections[0].match(header_regex)
  // if (!first_header_match) {
  //   throw new Error(`Could not parse ingredient header: "${dose_sections[0]}"`)
  // }
  // const [, , dosage_description_raw, form_raw] = first_header_match

  function getRoutes(form: string): FormRoutes {
    const routes = unaffiliated_form_to_route[form]
    assert(routes, `No routes for form: "${form}"`)
    return { form, routes }
  }

  function getFormRoutes(): FormRoutes {
    const inferred = inferFormRoutesFromProductName(medication.productName)
    if (inferred) {
      return withStatedForm(inferred, dose_sections[0].form_raw?.trim().toUpperCase(), {
        trade_name: medication.productName,
        units: dose_sections[0].dosage_units,
      })
    }
    if (dose_sections[0].form_raw) {
      const form = dose_sections[0].form_raw.trim()
      // A pack of pink and yellow tablets is of tablets
      const form_of_pack = dose_sections.length > 1 ? form.match(/\b(?:CAPSULE|TABLET)$/)?.[0] : undefined
      return getRoutes(form_of_pack ?? form)
    }
    const lookup = CLAUDE_GENERATED_PROBABLE_SOUTH_AFRICAN_PRODUCT_FORM_ROUTES[medication.productName]
    if (lookup) return { form: lookup[0], routes: lookup[1] }
    if (dose_sections[0].dosage_units === 'ML') {
      return getRoutes('LIQUID')
    }
    throw new Error('Could not determine form')
  }
  const { form, routes } = getFormRoutes()

  const section_doses = dose_sections.map((section) => parseSouthAfricaDoseSection(section, form))

  // Populate equivalent_to from the extraction map (covers cases where the massage stripped EQUIVALENT TO)
  for (const dose of section_doses) {
    for (const ing of dose.ingredients) {
      if (!ing.equivalent_to) {
        const equivalent_to = equivalent_to_map.get(ing.name) ?? equivalentToAmong(unstripped, ing.name)
        if (equivalent_to) {
          ing.equivalent_to = equivalent_to
        }
      }
    }
  }

  // The one volume in a trade name can't be of several containers
  const doses = section_doses.length === 1 ? section_doses.map((dose) => withVolumeOfTradeName(dose, medication.productName)) : toldApart(section_doses)

  return {
    form,
    routes,
    doses,
    country: 'ZA',
    trade_name: medication.productName,
    registration_no: medication.licence_no,
    applicant_name: medication.applicantName,
    manufacturers: medication.applicantName,
  }
}

// "TWO CAPSULES, EACH CONTAINING", "ONE CAPSULE OF" and "ONE CAPSULE", each starting what is said of one kind of dose in a pack
const COUNTED_DOSES = /\b(?:ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN) (CAPSULE|TABLET)S?,?\s+(?:EACH\s+)?(?:(?:CONTAINING|OF)\b\s*:?\s*)?/g
// "EACH CAPSULE CONTAINS APREPITANT 80 & 125 MG"
const TWO_STRENGTHS = /^(EACH (?:CAPSULE|TABLET) CONTAINS\s*:?\s*[A-Z ]+?) ([\d.]+)\s*&\s*([\d.]+)\s*(MG|UG|G)$/

/*
  Each kind of dose in a pack on a line of its own, as others are registered: "EACH BLISTER PACK
  CONTAINS TWO CAPSULES EACH CONTAINING X ONE CAPSULE CONTAINING Y" is
  "EACH CAPSULE CONTAINS X" and "EACH CAPSULE CONTAINS Y"
*/
function withEachDoseOfPack(text: string): string {
  const two_strengths = text.match(TWO_STRENGTHS)
  if (two_strengths) {
    const [, contains, first, second, units] = two_strengths
    return [first, second].map((value) => `${contains} ${value} ${units}`).join('\n')
  }

  const kinds = [...text.matchAll(COUNTED_DOSES)]
  if (kinds.length < 2 || !/^EACH [A-Z ]+ CONTAINS?\s*:?\s*$/.test(text.slice(0, kinds[0].index))) return text
  return kinds.map(({ 0: heading, 1: form, index }, i) => {
    const contents = text.slice(index + heading.length, kinds[i + 1]?.index)
    return `EACH ${form} CONTAINS ${contents.replace(/[\s,;]*(?:\bAND\s*)?$/, '')}`
  }).join('\n')
}

/*
  The kinds of dose in a pack, each described so as to tell it from the others: "PINK TABLET" as
  registered, but "125 MG CAPSULE" and "80 MG CAPSULE" where both are registered only as capsules.
  Of those the strongest comes first, being the dose to start on.
*/
function toldApart(doses: ParsedDose[]): ParsedDose[] {
  const kinds = uniqBy(doses, (dose) => JSON.stringify(dose))
  if (uniqBy(kinds, 'form').length === kinds.length) return kinds
  const strongest_first = sortBy(kinds, ({ ingredients: [{ strength }] }) => -Number(strength?.value ?? 0))
  return strongest_first.map((dose) => {
    const strengths = compactMap(dose.ingredients, ({ strength }) => strength && `${strength.value} ${strength.units}`)
    return { ...dose, form: [strengths.join(' + '), dose.form].filter(Boolean).join(' ') }
  })
}

type ParsedSouthAfricaIngredient = {
  name: string
  equivalent_to?: string | { name: string; strength: { value: string; units: string } }
  strength: null | { value: string; units: string }
  // Its strength's units are "%", what they are of being for its dose to say
  percentage_qualifier?: string
}

function parseSouthAfricaPercentIngredient(part: string): ParsedSouthAfricaIngredient | null {
  const percent_regex = /^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(?:%|PERCENT)\s*(W\/W|W\/V|M\/V|M\/M|V\/V)?\s*$/
  const match = part.match(percent_regex)
  if (!match) return null
  const [, name, value, percentage_qualifier] = match
  return { name: name.trim(), strength: { value, units: '%' }, percentage_qualifier }
}

const unit_pattern = '(?:MILLION\\s+IU|MEGAUNITS|UG\\/ML|IU\\/ML|MG\\/ML|UG\\/CM|UNITS|MCG|MBQ|CCID|MIU|KIU|MG|ML|UG|IU|KU|MU|FFU|NG|U|G)'
const value_pattern = '(\\d+(?:[.,]\\d+)*)'

export function parseSouthAfricaIngredient(ingredient_string: string): ParsedSouthAfricaIngredient[] {
  ingredient_string = ingredient_string.trim()

  // Skip obvious garbage
  if (!ingredient_string || ingredient_string === 'NONE') return []
  if (/^\d+$/.test(ingredient_string)) throw new Error(`Just number ${ingredient_string}`)
  if (ingredient_string.length <= 2 && !/\d/.test(ingredient_string)) return []
  if (/^(TWO|ONE|THREE|FOUR|PER)\s/i.test(ingredient_string)) throw new Error(`descriptive text ${ingredient_string}`)
  if (ingredient_string === 'AXA' || ingredient_string === 'ING' || ingredient_string === 'VI') throw new Error(`known garbage ${ingredient_string}`)
  if (/\d+\.?\d*-\d+\.?\d*/.test(ingredient_string)) throw new Error(`Range detected ${ingredient_string}`)

  // Split into multiple ingredients if string contains several: "NAME1 10,0 MG NAME2 320,0 MG" → ["NAME1 10,0 MG", "NAME2 320,0 MG"]
  const split_regex = new RegExp(`(\\d+(?:[.,]\\d+)?\\s*${unit_pattern})\\s+(?!EQUIVALENT TO)(?=[A-Z])`, 'g')
  const parts = ingredient_string.replace(split_regex, '$1\n').split('\n').map((s) => s.trim()).filter(Boolean)
  if (parts.length > 1) {
    return parts.flatMap(parseSouthAfricaIngredient)
  }

  const ingredient_regex = new RegExp(`^(.+?)\\s+${value_pattern}\\s*${unit_pattern}\\s*$`)

  // Handle EQUIVALENT TO — always use the salt form name (before EQUIVALENT TO)
  const eq_idx = ingredient_string.indexOf('EQUIVALENT TO')
  if (eq_idx !== -1) {
    const before_eq = ingredient_string.slice(0, eq_idx).trim().replace(/,\s*$/, '')
    const after_eq = ingredient_string.slice(eq_idx + 'EQUIVALENT TO'.length).trim()
    // Try: <value> <unit> <DRUG_NAME> (e.g. "500,0 MG ERYTHROMYCIN")
    const match1 = after_eq.match(new RegExp(`^${value_pattern}\\s*${unit_pattern}\\s+(.+)$`))
    if (match1) return [{ name: before_eq, equivalent_to: match1[2], strength: { value: match1[1], units: after_eq.match(new RegExp(unit_pattern))![0] } }]

    // Try: <DRUG_NAME> <value> <unit> (e.g. "APOMORPHINE 2,0 MG")
    const match2 = after_eq.match(ingredient_regex)
    if (match2) {
      return [{
        name: before_eq,
        equivalent_to: match2[1],
        strength: { value: match2[2], units: after_eq.match(new RegExp(`${unit_pattern}\\s*$`))![0].trim() },
      }]
    }

    // Try: just <value> <unit> (no drug name, use name from before EQUIVALENT TO)
    const match3 = after_eq.match(new RegExp(`^${value_pattern}\\s*${unit_pattern}\\s*$`))
    if (match3) {
      const units = after_eq.match(new RegExp(`${unit_pattern}\\s*$`))![0].trim()
      return [{ name: before_eq, strength: { value: match3[1], units } }]
    }

    // Fall back to what is said of the salt: "TRIPTORELIN ACETATE 100 UG EQUIVALENT TO TRIPTORELIN 95.6 M"
    if (new RegExp(`\\s${value_pattern}\\s*${unit_pattern}$`).test(before_eq)) return parseSouthAfricaIngredient(before_eq)
    return [{ name: before_eq || after_eq, strength: null }]
  }
  const percent_match = parseSouthAfricaPercentIngredient(ingredient_string)
  if (percent_match) return [percent_match]

  // Standard: <NAME> <value> <unit>
  const match = ingredient_string.match(ingredient_regex)
  if (match) {
    return [{
      name: match[1].trim(),
      strength: { value: match[2], units: ingredient_string.match(new RegExp(`${unit_pattern}\\s*$`))![0].trim() },
    }]
  }

  // Comma between name and strength: {value: "CAFFEINE ANHYDROUS,32,0 MG"}
  const comma_value_match = ingredient_string.match(new RegExp(`^(.+?),${value_pattern}\\s*${unit_pattern}\\s*$`))
  if (comma_value_match) {
    const units = ingredient_string.match(new RegExp(`${unit_pattern}\\s*$`))![0].trim()
    return [{ name: comma_value_match[1].trim(), strength: { value: comma_value_match[2], units } }]
  }

  // No space between name and strength: {value: "POSACONAZOLE2,08 MG"}
  const no_space_match = ingredient_string.match(new RegExp(`^(.+?)${value_pattern}\\s*${unit_pattern}\\s*$`))
  if (no_space_match && no_space_match[1].length > 1) {
    const units = ingredient_string.match(new RegExp(`${unit_pattern}\\s*$`))![0].trim()
    return [{ name: no_space_match[1].trim(), strength: { value: no_space_match[2], units } }]
  }

  // Range values: "FACTOR XIII 10,0 - 50,0 U" → take first value
  const range_match = ingredient_string.match(new RegExp(`^(.+?)\\s+${value_pattern}\\s*[-–]\\s*\\d+(?:[.,]\\d+)*\\s*${unit_pattern}\\s*$`))
  if (range_match) {
    const units = ingredient_string.match(new RegExp(`${unit_pattern}\\s*$`))![0].trim()
    return [{ name: range_match[1].trim(), strength: { value: range_match[2], units } }]
  }

  // Value with trailing junk after unit: "VALGANCICLOVIR 450 MG 4." → strip trailing junk
  const trailing_junk_match = ingredient_string.match(new RegExp(`^(.+?)\\s+${value_pattern}\\s*(${unit_pattern})\\s+.*$`))
  if (trailing_junk_match) {
    return [{ name: trailing_junk_match[1].trim(), strength: { value: trailing_junk_match[2], units: trailing_junk_match[3].trim() } }]
  }

  // Value with no unit: "ADENINE 0,0293", "RAMIPRIL 1,25", "L-ISOLEUCINE 4,2"
  const no_unit_match = ingredient_string.match(/^(.+?)\s+(\d+(?:[.,]\d+)*)\s*$/)
  if (no_unit_match) {
    throw new Error('No unit match')
  }

  // Name-only ingredient (no numeric value)
  if (/[A-Z]{2,}/.test(ingredient_string)) return [{ name: ingredient_string.trim(), strength: null }]

  // Remaining garbage
  throw new Error(`Could not parse ${ingredient_string}`)
}

/** Extract salt→base form mappings from normalized ingredient text before EQUIVALENT TO is stripped */
type EquivalentToEntry = { name: string; strength: { value: string; units: string } }

function extractEquivalentToNames(normalizedText: string): Map<string, string | EquivalentToEntry> {
  const result = new Map<string, string | EquivalentToEntry>()

  for (const line of normalizedText.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue

    // Strip header (EACH ... CONTAINS)
    const content = trimmed.replace(/^EACH\s+.*?CONTAINS?\s*:?\s*/, '').trim()
    if (!content) continue

    // Split on comma+space+uppercase to isolate ingredient segments
    for (const segment of content.split(/,\s+(?=[A-Z])/)) {
      const eq_idx = segment.indexOf('EQUIVALENT TO')
      if (eq_idx === -1) continue

      const raw_salt_name = segment.slice(0, eq_idx).trim().replace(/[,;]\s*$/, '')
      const after_eq = segment.slice(eq_idx + 'EQUIVALENT TO'.length).trim()

      if (!raw_salt_name) continue

      // Strip leading VALUE UNIT from salt name if present (e.g. "50.0 MG SODIUM FLUORIDE" → "SODIUM FLUORIDE")
      const leading_val = raw_salt_name.match(new RegExp(`^\\d+(?:\\.\\d+)*\\s*${unit_pattern}\\s+(.+)$`))
      const salt_name = leading_val ? leading_val[1].trim() : raw_salt_name

      // Format 1: "BASE_NAME VALUE UNIT" (e.g. "FLUORIDE 22.6 MG")
      const base_match = after_eq.match(new RegExp(`^([A-Z][A-Z\\s\\-]+?)\\s+(\\d+(?:\\.\\d+)*)\\s*(${unit_pattern})\\s*$`))
      if (base_match) {
        result.set(salt_name, { name: base_match[1].trim(), strength: { value: base_match[2], units: base_match[3] } })
        continue
      }

      // Format 2: "VALUE UNIT BASE_NAME" (e.g. "500 MG CILASTATIN")
      const base_match_2 = after_eq.match(new RegExp(`^\\d+(?:\\.\\d+)*\\s*${unit_pattern}\\s+([A-Z][A-Z\\s\\-]+)`))
      if (base_match_2) {
        result.set(salt_name, base_match_2[1].trim())
      }
    }
  }

  return result
}

// The micro sign and the Greek small mu, which are both a Greek capital mu once in upper case, and "╡", which the micro sign was corrupted to
function asciiMicro(text: string) {
  return text.replaceAll(/[\u00B5\u03BC\u2561]/g, 'u')
}

// What is said of an ingredient after a comma, and is no other ingredient: "DEXTROSE, ANHYDROUS 50 G"
const QUALIFIER_AFTER_COMMA =
  /\s*,\s*(?=(?:ANHYDROUS|MONOHYDRATE|DIHYDRATE|MONOBASIC|FRACTIONATED|COMPRESSED|RECTIFIED|INDUSTRIAL|HUMAN RECOMBINANT|BIO-SYNTHETIC|CALCIUM SALTS)\b)/g

function initialSouthAfricaIngredientMassage(ingredient: string): {
  text: string
  // As it was before EQUIVALENT TO was stripped
  unstripped: string
  equivalent_to_map: Map<string, string | EquivalentToEntry>
} {
  if (ingredient === 'None') {
    throw new Error('No ingredients')
  }

  const upper = asciiMicro(ingredient)
    .toUpperCase()
    .replace('TABLET\n', 'EACH TABLET CONTAINS')
    .replaceAll(/\?G\b/g, 'UG') // corrupted µG → UG
    .replaceAll(/\bMILLILITRES?\b/g, 'ML')
    .replaceAll(/(?<=\d\s*)MG2\b/g, 'MG') // "5,0 mg2"
    // Fix letter O used as digit 0 in number-like contexts
    .replaceAll(/(\d)\s+(O+)(?=\s|$)/g, (_, d, os) => d + '0'.repeat(os.length)) // "5 OOO" → "5000"
    .replaceAll(/(\d)(O+)(?=\s|,|$)/g, (_, d, os) => d + '0'.repeat(os.length)) // "2OO" → "200"
    .replaceAll(/(\d),O(?=\s|$)/g, '$1') // "500,O" → "500,0"
    .replaceAll(/\bO,(\d)/g, '0.$1') // "O,25" → "0,25"
    .replaceAll(QUALIFIER_AFTER_COMMA, ' ')
    .replaceAll('ERYTHROMYCINSULFAFURAZOLE', 'ERYTHROMYCIN\nSULFAFURAZOLE')
    // Join spaced digits: "3 000" → "3000", but not those of a name to its strength: "RADIUM-224 0,53 NG", "DEXTRAN 70 60 G", "VITAMIN B12 3,6 UG"
    .replaceAll(/(?<!(?:-|\bVITAMIN [BDK]|\b(?:DEXTRAN|MACROGOL|POLYSORBATE|METHYLCELLULOSE|PROTEIN DERIVATIVE RT)\s+)\d*)(\d)\s+(\d)/g, '$1$2')
    // Fix I.U. / I.U → IU
    .replaceAll(/I\.U\.?/g, 'IU')
    // Heparins are measured in IU of anti-Xa activity: "2850,0 IU AXA"
    .replaceAll(/\bIU\.?\s+AXA\b/g, 'IU')
    // "10 IU/ ML" → "10 IU/ML"
    .replaceAll(/(?<=\d\s*)(IU|MG|UG)\s*\/\s*ML\b/g, '$1/ML')
    // Fix space before comma in numbers: "60 ,0" → "60.0"
    .replaceAll(/(\d)\s+,(\d)/g, '$1.$2')
    // Fix "EQUIVALENT T0" → "EQUIVALENT TO" (0/O confusion in reverse)
    .replaceAll(/\bEQUIVALENT T0/g, 'EQUIVALENT TO')
    // "EQUVALENT TO", "EQUIVAQLENT TO", "EQUIVALENT TP"
    .replaceAll(/\bEQU[A-Z]*V[A-Z]*\s+T[OP]\b/g, 'EQUIVALENT TO')
    // Which of the two salts is dissolved says nothing of what it is: "BETAMETHASONE ACETATE ( IN SUSPENSION)"
    .replaceAll(/\s*\(\s*IN (?:SOLUTION|SUSPENSION)\s*\)/g, '')
    .replaceAll(/, (\d)/g, ',$1')
    .replaceAll(/(\d+),(\d+)/g, '$1.$2')
    // A decimal comma with no decimals: "890, UG" → "890 UG"
    .replaceAll(/(\d),\s*(?=(?:UG|MG|G)\b)/g, '$1 ')
    // Strip unnecessary .0
    .replaceAll(/(\d)\.0\b/g, '$1')
    // Strip trailing parenthetical text: "(SUCCINYLATED)", "(5 MEGAUNITS)", etc.
    .replace(/\s*\([^)]*\)\s*$/, '')
    // Strip trailing period/whitespace
    .replace(/[\s.]+$/, '')
    .replaceAll('≥ ', '')
    // Handle PEG molecular weight concatenated with value
    .replace(/^(POLY ETHYLENE GLYCOL 3,350)(\d)/, '$1 $2')
    // Fix VITAMIN name+value concatenation: "VITAMIN B650 MG" → "VITAMIN B6 50 MG"
    .replaceAll(/^(VITAMIN\s+[BCDK])(\d{1,2})(\d+(?:[.,]\d+)*\s*(?:MCG|MG|ML|UG|IU|G)\s*$)/g, (_match, prefix: string, vitNum: string, rest: string) => {
      // Known multi-digit vitamin numbers: B12
      if (vitNum.length === 2 && vitNum !== '12') {
        // Split: first digit is vitamin number, second digit starts value
        return `${prefix}${vitNum[0]} ${vitNum[1]}${rest}`
      }
      return `${prefix}${vitNum} ${rest}`
    })
    .replaceAll(/STERILE/g, '') // STERILE yields no semantic meaning
    // As SNOMED names it. Said otherwise, doxorubicin's is closest to a retired name of daunorubicin's.
    .replaceAll('IN A PEGYLATED LIPOSOMAL FORMULATION', 'PEGYLATED LIPOSOME')
    // An & after a strength starts another ingredient: "TELMISARTAN 80 MG & AMLODIPINE 5 MG". Not so in "SENNOSIDE& B 7.5 MG"
    .replaceAll(new RegExp(`(\\d\\s*${unit_pattern})\\s*&\\s*(?=[A-Z])`, 'g'), '$1\n')
    // Insert space between letter and digit when followed by value+unit at end of string
    // e.g. "MONOHYDRATE1,0 MG" → "MONOHYDRATE 1,0 MG", "SACUBITRIL97,0 MG" → "SACUBITRIL 97,0 MG"
    .replaceAll(
      /([A-Z])(\d+(?:[.,]\d+)*\s*(?:MILLION\s+IU|MEGAUNITS|UG\/ML|IU\/ML|MG\/ML|UG\/CM|UNITS|MCG|MBQ|CCID|MIU|MG|ML|UG|IU|KU|MU|FFU|NG|U|G)\s*$)/g,
      '$1 $2',
    )

  // Extract equivalent_to mappings before stripping EQUIVALENT TO
  const equivalent_to_map = extractEquivalentToNames(upper)

  // Handle "EQUIVALENT TO" by keeping the salt form name with the base form's strength
  // Format 1: "SALT EQUIVALENT TO BASE <value> <unit>" → "SALT <value> <unit>"
  const without_equivalent_to = upper
    .replaceAll(new RegExp(`,?\\s*EQUIVALENT TO\\s+[A-Z][A-Z \\-]*?(?=\\d+(?:\\.\\d+)*\\s*(?:%|${unit_pattern}))`, 'g'), ' ')
    // Format 2: "SALT EQUIVALENT TO <value> <unit> [BASE]" → "SALT <value> <unit>"
    // BASE ends with its line: the next is another ingredient
    .replaceAll(new RegExp(`,?\\s*EQUIVALENT TO\\s+(\\d+(?:\\.\\d+)*\\s*${unit_pattern})(?:[ \\t]+[A-Z]+(?:[ \\t]+[A-Z]+)*)?`, 'g'), ' $1')

  const text = entries(south_africa_form_rewrite)
    .reduce((t, [needle, replace_with]) => t.replaceAll(needle, replace_with), without_equivalent_to)

  return { text, unstripped: upper, equivalent_to_map }
}

/*
  What the named one of several ingredients is said to be equivalent to: "AMLODIPINE" of
  "AMLODIPINE BESYLATE EQUIVALENT TO AMLODIPINE 10 MG VALSARTAN 320 MG". Only when that follows its
  name directly, as "TRIPTORELIN ACETATE 100 UG EQUIVALENT TO" gives the salt's own weight first.
*/
function equivalentToAmong(text: string, ingredient_name: string): string | undefined {
  const spaced = (words: string) => ` ${words.replace(/[\s,;:]+/g, ' ').trim()} `
  const salt = spaced(ingredient_name.replace(/^AND\s+/, ''))
  const [, equivalent_to] = spaced(text).split(`${salt}EQUIVALENT TO `)
  if (equivalent_to === undefined) return undefined
  return equivalent_to.match(/^([A-Z][A-Z -]*?) \d/)?.[1] ?? 'BASE'
}

// Parse header: EACH [<value> <unit> [OF]] [<FORM>] CONTAIN(S) [:]
// EACH 2,0 ml AMPOULE CONTAINS \nVECURONIUM BROMIDE 4,0 mg
const header_regex = /^EACH\s+(?:(\d+(?:[.,]\d+)?)\s*(ML|G|KG|L)\s+(?:OF\s+)?)?(?:([A-Z][A-Z\s,\-]*?)\s+)?CONTAINS?\s*:?\s*/i

// EACH VIAL WITH 5 ML CONCENTRATE CONTAINS 4 MG ZOLEDRONIC ACID (ANHYDROUS) 4.264 MG
const header_regex2 = /^EACH\s+([A-Z]+)\s+WITH\s+(\d+(?:[.,]\d+)?)?\s*((?:ML|G|KG|L))\s+(?:[A-Z]+\s+)?CONTAINS\s*:?\s*/i

// EACH 1,0 ml SOLUTION CONTAINS \nBETAXOLOL HYDROCHLORIDE EQUIVALENT TO BETAXOLOL 5,0 mg
const header_regex3 = /^EACH\s+(\d+(?:[.,]\d+)?)?\s*((?:ML|G|KG|L))\s+([A-Z]+)\s+CONTAINS\s*:?\s+/i

// EACH ml CONTAINS \nBRIMONIDINE TARTRATE 2,0 mg
const header_regex4 = /^EACH\s+(?:(\d+(?:[.,]\d+)?)\s*)?(ML|G|KG|L)\s+CONTAINS\s*:?\s+([\s\S]*)/i

function matchHeader(section: string) {
  const header_match = section.match(header_regex)
  if (header_match) {
    const [full_header, dosage_value, dosage_units, form_raw] = header_match
    return { section, full_header, dosage_value, dosage_units, form_raw, ingredients: section.slice(full_header.length).trim() }
  }

  const header_match2 = section.match(header_regex2)
  if (header_match2) {
    const [full_header, form_raw, dosage_value, dosage_units] = header_match2
    return { section, full_header, form_raw, dosage_value, dosage_units, ingredients: section.slice(full_header.length).trim() }
  }

  const header_match3 = section.match(header_regex3)
  if (header_match3) {
    const [full_header, dosage_value, dosage_units, form_raw] = header_match3
    return { section, full_header, form_raw, dosage_value, dosage_units, ingredients: section.slice(full_header.length).trim() }
  }

  const header_match4 = section.match(header_regex4)
  if (header_match4) {
    const [full_header, value, units, form_raw] = header_match4
    const dosage_value = value ? `${value} ${units}` : `1 ${units}`
    return { section, full_header, form_raw, dosage_value, ingredients: section.slice(full_header.length).trim() }
  }

  // "1 ML\nCHLORPROMAZINE HYDROCHLORIDE A 25 MG" — no EACH, VALUE UNIT on first line
  const header_regex5 = /^(\d+(?:[.,]\d+)?)\s*(ML|G|KG|L)\s*\n/i
  const header_match5 = section.match(header_regex5)
  if (header_match5) {
    const [full_header, dosage_value, dosage_units] = header_match5
    return { section, full_header, dosage_value, dosage_units, ingredients: section.slice(full_header.length).trim() }
  }

  throw new Error(`Could not match section as header ${section}`)
}

const AMOUNT_OF_NAME = new RegExp(`^${value_pattern}\\s*(${unit_pattern})\\s+([A-Z][A-Z -]*)$`)

// "30 UG ETHINYL ESTRADIOL AND 50 UG LEVONORGESTREL" as "ETHINYL ESTRADIOL 30 UG" and "LEVONORGESTREL 50 UG"
function withNamesFirst(line: string): string[] {
  const amounts = line.trim().replace(/,$/, '').split(/ AND (?=\d)/).map((part) => part.trim().match(AMOUNT_OF_NAME))
  if (amounts.length < 2) return [line]
  const names_first = compactMap(amounts, (amount) => amount && `${amount[3]} ${amount[1]} ${amount[2]}`)
  return names_first.length === amounts.length ? names_first : [line]
}

function parseSouthAfricaDoseSection(
  { section, dosage_value, dosage_units, form_raw, ingredients: ingredients_str }: {
    section: string
    dosage_value?: string
    dosage_units?: string
    form_raw?: string
    ingredients: string
  },
  form: string,
): ParsedDose {
  // "EACH GRAM OF CREAM" and "EACH ML SOLUTION" are of one gram and one milliliter, though not in numbers
  const one_measure = dosage_units ? undefined : form_raw?.toUpperCase().match(/^(?:(?:ONE|I)\s+)?(?<units>ML|G)(?:RAM)?\b(?:\s+OF)?\s*(?<form>.*)$/)?.groups
  const stated_form = one_measure ? one_measure.form : form_raw?.toUpperCase()
  const dose_form: string = stated_form ||
    forms_with_singular_doses.find((f) => form.includes(f)) || 'DOSE'
  const stated_measure: DoseMeasure = {
    value: dosage_value ? String(positive_decimal.parse(dosage_value)) : '1',
    units: one_measure?.units ?? dosage_units,
  }

  // Split by newline, comma+space+uppercase, semicolon, or concatenated (unit directly followed by uppercase)
  const raw_parts: string[] = []

  for (const line of ingredients_str.split('\n').flatMap(withNamesFirst)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    for (const part of trimmed.split(/(?:,\s+(?=[A-Z]))|(?:;\s*)/).map((s) => s.trim()).filter(Boolean)) {
      // Rearrange "VALUE UNIT NAME VALUE UNIT" → "NAME VALUE UNIT"
      // This fixes leftover base strength from Format 1 stripping of "EQUIVALENT TO BASE": e.g.
      // "50.0 MG SODIUM FLUORIDE  22.6 MG" → "SODIUM FLUORIDE 50.0 MG" (salt keeps its own strength)
      const rearranged_part = part.includes('EQUIVALENT TO') ? part : part.replace(
        new RegExp(`^(\\d+(?:\\.\\d+)*)\\s*(${unit_pattern})\\s+([A-Z][A-Z ()\\-]+?)\\s+(\\d+(?:\\.\\d+)*)\\s*(${unit_pattern})\\s*$`),
        '$3 $1 $2',
      )
      const separated = rearranged_part.includes('EQUIVALENT TO') ? rearranged_part : rearranged_part
        .replace(/(\d+(?:[.,]\d+)?\s*(?:UNITS|MCG|MBQ|CCID|MIU|MG|ML|UG|IU|KU|MU|FFU|NG|U(?!G)|G))\s* OF (.+)/g, '$2 $1\n')
        .replace(/(\d+(?:[.,]\d+)?\s*(?:UNITS|MCG|MBQ|CCID|MIU|MG|ML|UG|IU|KU|MU|FFU|NG|U(?!G|NITS)|G))\s*(?:,\s*(?=[A-Z ()-]+\d))?(?=[A-Z])/g, '$1\n')
      raw_parts.push(...separated.split('\n').map((s) => s.trim()).filter(Boolean))
    }
  }

  const ingredients = raw_parts.flatMap(parseSouthAfricaIngredient)

  for (const ingredient of ingredients) {
    if (ingredient.strength?.value.includes(',')) {
      throw new Error(`Strength value included comma ${ingredient.strength.value}`)
    }
    if (ingredient.strength?.value.includes('/')) {
      throw new Error(`Strength value included / ${ingredient.strength.value}`)
    }
  }

  assertArrayNonEmpty(ingredients, `No ingredients parsed: "${section}"`)

  const measured = ingredients.map((ingredient) => measuredIngredient(ingredient, stated_measure, `${dose_form} ${form}`))
  assertArrayNonEmpty(measured)
  const [{ measure }, ...others] = measured
  assert(
    others.every((other) => sameMeasure(other.measure, measure)),
    `Ingredients are not all per the same amount: "${section}"`,
  )

  return {
    value: measure.value,
    // A vial of "PROPOFOL 1 % W/V" is not said to hold 100 ML
    form: CONTAINERS.test(dose_form) && !sameMeasure(measure, stated_measure) ? 'DOSE' : dose_form,
    ...(measure.units && { units: measure.units }),
    ingredients: withoutRepeats(measured.map(({ ingredient }) => ingredient)),
  }
}

type DoseMeasure = { value: string; units?: string }

const sameMeasure = (a: DoseMeasure, b: DoseMeasure) => a.value === b.value && a.units === b.units

// Whether an unqualified percentage is by weight or by volume, where the dose is stated in one of them
const PERCENTAGE_OF_MEASURE: Record<string, string> = { G: 'W/W', ML: 'W/V' }

const PERCENT_SOLUTION = /^(?<name>.+?) SOLUTION \(?(?<percentage>\d+(?:\.\d+)?)\s*%\)?(?:\s*[MW]\/V)?$/

const CONTAINERS = /VIAL|AMPOULE|SYRINGE|CARTRIDGE|\bPEN\b|\bBAG\b|BOTTLE|CONTAINER|CYLINDER/

// An ingredient's strength and what it is in, which is the dose it is stated for unless the strength itself says otherwise
function measuredIngredient(
  { percentage_qualifier, ...ingredient }: ParsedSouthAfricaIngredient,
  stated_measure: DoseMeasure,
  form: string,
): { ingredient: ParsedIngredient; measure: DoseMeasure } {
  const { name, strength } = ingredient
  // "37 - 7400 MBQ" is not of 7400, nor a vial of "SODIUM CHLORIDE 0.9% 1 ML" of 1 ml of sodium chloride
  const ends_a_range = /\d\s*%?\s*[-–]$/.test(name)
  const is_volume_of_percentage = !stated_measure.units && strength?.units === 'ML' && /\d\s*%$/.test(name)
  if (!strength || ends_a_range || is_volume_of_percentage) return { ingredient: { ...ingredient, strength: null }, measure: stated_measure }

  // 5.7 ml of "CHLORHEXIDINE GLUCONATE SOLUTION 20 %" is 1.14 g of it
  const solution = strength.units === 'ML' && name.match(PERCENT_SOLUTION)?.groups
  if (solution) {
    const grams = Number(strength.value) * Number(solution.percentage) / 100
    return {
      ingredient: { ...ingredient, name: solution.name, strength: { value: String(Number(grams.toPrecision(6))), units: 'G' } },
      measure: stated_measure,
    }
  }

  if (strength.units === '%') {
    const qualifier = percentage_qualifier ?? (stated_measure.units && PERCENTAGE_OF_MEASURE[stated_measure.units])
    const percentage = percentageOf({ value: strength.value, qualifier, form })
    if (!percentage) return { ingredient: { ...ingredient, strength: null }, measure: stated_measure }
    return {
      ingredient: { ...ingredient, strength: { value: strength.value, units: percentage.units } },
      measure: { value: '100', units: percentage.dosage_units },
    }
  }

  // "50 UG/ML" is per milliliter whatever it is in
  const per_ml = strength.units.match(/^(?<units>.+)\/ML$/)?.groups
  if (per_ml) return { ingredient: { ...ingredient, strength: { value: strength.value, units: per_ml.units } }, measure: { value: '1', units: 'ML' } }

  return { ingredient, measure: stated_measure }
}

const AMOUNTS: Record<string, { of: string; multiplier: number }> = {
  G: { of: 'MG', multiplier: 1000 },
  MG: { of: 'MG', multiplier: 1 },
  MCG: { of: 'MG', multiplier: 0.001 },
  UG: { of: 'MG', multiplier: 0.001 },
  IU: { of: 'IU', multiplier: 1 },
}

function sameAmount(a: { value: string; units: string }, b: { value: string; units: string }) {
  const amount_a = AMOUNTS[a.units]
  const amount_b = AMOUNTS[b.units]
  if (!amount_a || !amount_b || amount_a.of !== amount_b.of) return false
  const value_a = Number(a.value) * amount_a.multiplier
  const value_b = Number(b.value) * amount_b.multiplier
  return Math.abs(value_a - value_b) <= 0.001 * value_a
}

/*
  Some vials are registered as only "EACH VIAL CONTAINS AMIKACIN 1,0 G", their volume being in the
  trade name: "AMIKACIN 500 1 g/4 ml EMCURE". It is the vial's when the amount is too. Not so of a
  concentration ("10 mg/ml"), nor where several ingredients leave open what the amount is of.
*/
function withVolumeOfTradeName(dose: ParsedDose, trade_name: string): ParsedDose {
  const [ingredient, ...others] = dose.ingredients
  if (dose.units || dose.value !== '1' || !CONTAINERS.test(dose.form) || !ingredient?.strength || others.length) return dose

  const { strength, equivalent_to } = ingredient
  const contained = [strength, ...(equivalent_to && typeof equivalent_to === 'object' ? [equivalent_to.strength] : [])]
  const amounts_per_volume = asciiMicro(trade_name).toUpperCase().matchAll(
    /(?<![\d.,])(?<value>(?:\d{1,3}(?: \d{3})+|\d+)(?:[.,]\d+)?)\s*(?<units>MCG|MG|UG|IU|G)\s*\/\s*(?<volume>\d+(?:[.,]\d+)?)\s*ML\b/g,
  )
  const decimal = (value: string) => String(positive_decimal.parse(value.replaceAll(' ', '').replace(',', '.')))
  for (const { groups } of amounts_per_volume) {
    if (!groups) continue
    const amount = { value: decimal(groups.value), units: groups.units }
    if (contained.some((strength) => sameAmount(strength, amount))) return { ...dose, value: decimal(groups.volume), units: 'ML' }
  }
  return dose
}
