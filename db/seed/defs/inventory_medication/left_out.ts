import { groupBy } from '../../../../util/groupBy.ts'
import partition from '../../../../util/partition.ts'
import sortBy from '../../../../util/sortBy.ts'
import uniq from '../../../../util/uniq.ts'
import { LIKELY_MISTYPES } from './likely_mistypes.ts'
import { FORMS_BY_WEIGHT, LIQUID_FORMS, type ParsedMedication, type ParsedMedicationWithSnomedConceptMedicinalProduct } from './shared.ts'

// A medication on a register that is not imported, or is in doubt, and why
export type LeftOut = {
  medication: ParsedMedication
  reason: string
}

// Companies whose every medicine on the South African register is for animals
const ANIMAL_HEALTH_COMPANY = /\bANIMAL HEALTH\b|^(AFRIVET|HUVEPHARMA|INTERVET|VETPHARMA|VIRBAC|WILDLIFE PHARMACEUTICALS|ZOETIS)\b/i

// Not "CAT", as AXIM E-Z-CAT is barium for a person's CT scan
const NAMED_FOR_ANIMALS = /\b(CATS|CATTLE|DOGS|GOATS|HORSES|SHEEP|SWINE|VET)\b/i

// Medicines for animals are numbered "07/3.1/14" in South Africa, where those for people are "56/2.6/1167"
const NUMBERED_AS_FOR_ANIMALS = /^[A-Z]?\d{2}\/[\d.]+\/\d{1,2}$/

function whyForAnimals({ applicant_name, trade_name }: ParsedMedication): string | null {
  if (ANIMAL_HEALTH_COMPANY.test(applicant_name)) return 'For animals: registered by an animal health company'
  if (NAMED_FOR_ANIMALS.test(trade_name)) return `For animals: named "${trade_name}"`
  return null
}

/*
  The registers list medicines for animals among those for people without saying which they are. The
  number alone is not enough to leave one out, so those it suggests are kept, and given to be reviewed.
*/
export function withoutAnimalMedicines(medications: ParsedMedication[]) {
  const for_people: ParsedMedication[] = []
  const for_animals: LeftOut[] = []
  const possibly_for_animals: LeftOut[] = []
  for (const medication of medications) {
    const reason = whyForAnimals(medication)
    if (reason) {
      for_animals.push({ medication, reason })
      continue
    }
    for_people.push(medication)
    if (medication.country === 'ZA' && NUMBERED_AS_FOR_ANIMALS.test(medication.registration_no)) {
      possibly_for_animals.push({ medication, reason: 'Imported, but numbered as medicines for animals are' })
    }
  }
  return { for_people, for_animals, possibly_for_animals }
}

/*
  A few registration numbers are given to medications of different contents, so which of them the
  number is of can't be told. Those of the same contents are one medication listed twice.
*/
export function withoutSharedRegistrationNumbers(medications: ParsedMedication[]) {
  const with_own_number: ParsedMedication[] = []
  const sharing_a_number: LeftOut[] = []
  for (const registered of groupBy(medications, ({ country, registration_no }) => `${country} ${registration_no}`).values()) {
    const contents = uniq(registered.map(({ doses }) => JSON.stringify(doses)))
    if (contents.length === 1) {
      with_own_number.push(registered[0])
      continue
    }
    const reason = 'Registered under the same number as another of different contents'
    sharing_a_number.push(...registered.map((medication) => ({ medication, reason })))
  }
  return { with_own_number, sharing_a_number }
}

export function withoutLikelyMistypes(medications: ParsedMedication[]) {
  const as_meant: ParsedMedication[] = []
  const likely_mistyped: LeftOut[] = []
  const mistypes_by_country: Record<string, typeof LIKELY_MISTYPES['ZA']> = LIKELY_MISTYPES
  for (const medication of medications) {
    const likely_mistype = mistypes_by_country[medication.country]?.[medication.registration_no]
    if (likely_mistype) likely_mistyped.push({ medication, reason: `Likely mistyped: ${likely_mistype.mistype}` })
    else as_meant.push(medication)
  }
  return { as_meant, likely_mistyped }
}

function whyStrengthsUnknown({ doses, ingredients_of_doses }: ParsedMedicationWithSnomedConceptMedicinalProduct): string {
  const without_strength = doses.flatMap(({ ingredients }) => ingredients).filter(({ strength }) => !strength)
  if (without_strength.length) return `No strength could be read for ${uniq(without_strength.map(({ name }) => name)).join(', ')}`
  const [dose] = doses.filter((_dose, index) => ingredients_of_doses[index].some(({ strength }) => !strength))
  // A strength "of syrup" or "of cream" is of no amount of it
  const of_no_amount = !dose.units && (LIQUID_FORMS.test(dose.form) || FORMS_BY_WEIGHT.test(dose.form))
  if (dose.form === 'DOSE' || dose.units === 'DOSE' || of_no_amount) return 'The register does not say what the strength is per'
  return `The strength is per ${(dose.units ?? dose.form).toLowerCase()}, which can not be put in the units SNOMED has`
}

// What a brand is taken as is told by its strengths, so only those with one for every ingredient are of use
export function withoutUnknownStrengths(medications: ParsedMedicationWithSnomedConceptMedicinalProduct[]) {
  const [with_strengths, unknown] = partition(
    medications,
    ({ ingredients_of_doses }) =>
      ingredients_of_doses.length > 0 &&
      ingredients_of_doses.every((ingredients) => ingredients.length > 0 && ingredients.every(({ strength }) => strength !== null)),
  )
  const without_strengths: LeftOut[] = unknown.map((medication) => ({ medication, reason: whyStrengthsUnknown(medication) }))
  return { with_strengths, without_strengths }
}

export function toTsv(header: string[], rows: string[][]): string {
  const lines = rows.map((row) => row.map((value) => value.replace(/\s+/g, ' ').trim()).join('\t'))
  return [header.join('\t'), ...sortBy(lines, (line) => line)].join('\n') + '\n'
}

export function leftOutTsv(left_out: LeftOut[]): string {
  return toTsv(
    ['country', 'registration_no', 'trade_name', 'applicant_name', 'register_says', 'reason'],
    left_out.map(({ medication: { country, registration_no, trade_name, applicant_name, register_says }, reason }) => [
      country,
      registration_no,
      trade_name,
      applicant_name,
      register_says ?? '',
      reason,
    ]),
  )
}
