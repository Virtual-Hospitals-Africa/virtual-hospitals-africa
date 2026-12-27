import type { MedicinalProductBrand, MedicinalProductDetails } from '../types.ts'
import uniq from '../util/uniq.ts'
import type { Lang, MedicationStrength } from './s_expression_schemas.ts'
import { agreed, matching, optionsCoveredBy, unmatchedBrand } from './medication_options.ts'
import { activeIngredientsDisplay, doseFormOfProduct, MedicationInFull } from './medications.ts'

/*
  Items in the order the product's name gives their ingredients: "artemether and lumefantrine",
  though SNOMED may number lumefantrine first. One the name does not mention keeps its place after
  those it does.
*/
function inNameOrder<T>(product_name: string, items: T[], ingredientName: (item: T) => string): T[] {
  const name = product_name.toLowerCase()
  const position = (item: T) => {
    const index = name.indexOf(ingredientName(item).toLowerCase())
    return index === -1 ? Number.MAX_SAFE_INTEGER : index
  }
  return [...items].sort((a, b) => position(a) - position(b))
}

type Described = Omit<MedicationInFull, 'ingredients' | 'brand'>

// A brand not found to be a clinical drug is what it is registered as, its strengths being recorded too, and otherwise only what was recorded
function describeUnmatchedBrand(medication: Lang['medication'], brand: MedicinalProductBrand): Described {
  return {
    doses: brand.doses,
    form: brand.form,
    basic_dose_form: brand.form,
    intended_site: medication.route?.name ?? null,
  }
}

// What was recorded, then what the clinical drugs it may be agree on, then what its concept's name says
function describeByOptions(medication: Lang['medication'], details: MedicinalProductDetails): Described {
  const implied = agreed(matching(optionsCoveredBy(medication.snomed_concept, details), medication))
  const dose_form = medication.snomed_concept.category === 'medicinal product form' ? doseFormOfProduct(medication.snomed_concept.name) : null
  return {
    // The options left are of any strengths recorded, and say what they are per when that was not
    doses: implied.doses ?? medication.doses,
    form: implied.manufactured_dose_form?.name ?? medication.form?.name ?? implied.form?.name ?? dose_form?.form ?? null,
    basic_dose_form: medication.form?.name ?? implied.form?.name ?? null,
    intended_site: medication.route?.name ?? implied.route?.name ?? dose_form?.route ?? null,
  }
}

/*
  A medication with everything said about it, for showing it: what was entered or recorded of it,
  what its concept implies, and what its brand is. It is the same whether or not what is implied
  has been left out of the medication, see withoutImplied.
*/
export function medicationInFull(medication: Lang['medication'], details: MedicinalProductDetails): MedicationInFull {
  const product_name = medication.snomed_concept.name
  const unmatched_brand = unmatchedBrand(details)
  const described = unmatched_brand ? describeUnmatchedBrand(medication, unmatched_brand) : describeByOptions(medication, details)
  const { doses } = described
  const strengthsInOrder = (strengths: MedicationStrength[]) => inNameOrder(product_name, strengths, ({ ingredient }) => ingredient.name)
  const strengths = strengthsInOrder(doses?.type === 'multi' ? doses.doses.flatMap((dose) => dose.strengths) : doses?.strengths ?? [])
  return {
    ...described,
    doses: doses?.type === 'multi'
      ? { ...doses, doses: doses.doses.map((dose) => ({ ...dose, strengths: strengthsInOrder(dose.strengths) })) }
      : doses && { ...doses, strengths },
    // Without strengths to name them, the medication's own name says its ingredients
    ingredients: strengths.length ? uniq(strengths.map(({ ingredient }) => ingredient.name)) : [activeIngredientsDisplay(product_name)],
    brand: details.brand,
  }
}
