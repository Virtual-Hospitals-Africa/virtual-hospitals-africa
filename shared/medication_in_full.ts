import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type { Lang, MedicationPer, MedicationStrength } from './s_expression_schemas.ts'
import { isSnomedConceptValue } from './s_expression_inverse.ts'
import { activeIngredientsDisplay, MedicationInFull, unitDisplay } from './medications.ts'
import {
  HAS_ACTIVE_INGREDIENT,
  HAS_BASIC_DOSE_FORM,
  HAS_BASIS_OF_STRENGTH_SUBSTANCE,
  HAS_CONCENTRATION_STRENGTH_DENOMINATOR_UNIT,
  HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE,
  HAS_CONCENTRATION_STRENGTH_NUMERATOR_UNIT,
  HAS_CONCENTRATION_STRENGTH_NUMERATOR_VALUE,
  HAS_DOSE_FORM_INTENDED_SITE,
  HAS_MANUFACTURED_DOSE_FORM,
  HAS_PRESENTATION_STRENGTH_DENOMINATOR_UNIT,
  HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE,
  HAS_PRESENTATION_STRENGTH_NUMERATOR_UNIT,
  HAS_PRESENTATION_STRENGTH_NUMERATOR_VALUE,
} from './snomed_concepts.ts'

/*
  The attributes SNOMED gives a concept in one relationship group. Group 0 is what is true of the
  product as a whole (its manufactured dose form). Each other group is one active ingredient, with
  its strength when the concept is a clinical drug.
*/
export type AttributeGroup = { relationship_group: number; attributes: Lang['attribute'][] }

type Named = { name: string }

function attributesNamed(group: AttributeGroup, attribute: Named): Lang['attribute'][] {
  return group.attributes.filter((candidate) => candidate.specific_snomed_concept.name === attribute.name)
}

function conceptOf(group: AttributeGroup, attribute: Named): Lang['snomed_concept'] | null {
  const [found, ...others] = attributesNamed(group, attribute)
  assert(!others.length, `A relationship group has one ${attribute.name}`)
  if (!found) return null
  assert(isSnomedConceptValue(found.value), `${attribute.name} is a concept`)
  return found.value
}

/*
  The concept the attribute names, when it names exactly one. A dose form may be for several sites
  ("Conventional release ear and eye drops" is for Ocular and Otic), and then none is the site.
*/
function soleConceptOf(group: AttributeGroup, attribute: Named): Lang['snomed_concept'] | null {
  const found = attributesNamed(group, attribute)
  return found.length === 1 && isSnomedConceptValue(found[0].value) ? found[0].value : null
}

function numberOf(group: AttributeGroup, attribute: Named): number | null {
  const [found, ...others] = attributesNamed(group, attribute)
  assert(!others.length, `A relationship group has one ${attribute.name}`)
  if (!found) return null
  assert(typeof found.value === 'number', `${attribute.name} is a number`)
  return found.value
}

// The concept the attribute names in whichever group it is in, as a product's manufactured dose form in group 0
function conceptInAnyGroup(groups: AttributeGroup[], attribute: Named): Lang['snomed_concept'] | null {
  const found = groups.map((group) => conceptOf(group, attribute)).filter((concept) => concept !== null)
  assert(found.length <= 1, `A concept has one ${attribute.name}`)
  return found[0] ?? null
}

// One side of an ingredient's strength: a presentation strength (per tablet, per 24 hour), else a concentration (per mL)
function strengthSide(group: AttributeGroup, presentation: { value: Named; unit: Named }, concentration: { value: Named; unit: Named }) {
  const value = numberOf(group, presentation.value) ?? numberOf(group, concentration.value)
  const unit = conceptOf(group, presentation.unit) ?? conceptOf(group, concentration.unit)
  return value !== null && unit ? { value, unit } : null
}

// What a strength is per: nothing for a unit of presentation (a tablet), a time for a release rate, else an amount
function perOf(denominator: { value: number; unit: Lang['snomed_concept'] }): MedicationPer {
  if (denominator.unit.category === 'unit of presentation') return null
  return denominator.unit.name.toLowerCase() === 'hour'
    ? { type: 'time', time: { value: denominator.value, units: 'hour' } }
    : { type: 'amount', amount: { value: denominator.value, units: unitDisplay(denominator.unit.name) } }
}

/*
  The strength of each ingredient of a clinical drug, from the group SNOMED keeps it in with the
  substance it is the strength of, and what they are all per. Null when SNOMED does not give every
  ingredient a strength, as for a medicinal product.
*/
function strengthsFromSnomed(groups: AttributeGroup[]): { strengths: MedicationStrength[]; per: MedicationPer } | null {
  const ingredient_groups = groups
    .filter((group) => group.relationship_group > 0 && conceptOf(group, HAS_BASIS_OF_STRENGTH_SUBSTANCE))
    .sort((a, b) => a.relationship_group - b.relationship_group)
  const sides = ingredient_groups.map((group) => ({
    ingredient: conceptOf(group, HAS_BASIS_OF_STRENGTH_SUBSTANCE)!,
    numerator: strengthSide(
      group,
      { value: HAS_PRESENTATION_STRENGTH_NUMERATOR_VALUE, unit: HAS_PRESENTATION_STRENGTH_NUMERATOR_UNIT },
      { value: HAS_CONCENTRATION_STRENGTH_NUMERATOR_VALUE, unit: HAS_CONCENTRATION_STRENGTH_NUMERATOR_UNIT },
    ),
    denominator: strengthSide(
      group,
      { value: HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE, unit: HAS_PRESENTATION_STRENGTH_DENOMINATOR_UNIT },
      { value: HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE, unit: HAS_CONCENTRATION_STRENGTH_DENOMINATOR_UNIT },
    ),
  }))
  if (!sides.length || sides.some(({ numerator, denominator }) => !numerator || !denominator)) return null

  const pers = sides.map(({ denominator }) => perOf(denominator!))
  for (const per of pers) assertEquals(per, pers[0], 'Every ingredient of a clinical drug is per the same')
  return {
    strengths: sides.map(({ ingredient, numerator }) => ({
      value: numerator!.value,
      units: unitDisplay(numerator!.unit.name),
      ingredient,
    })),
    per: pers[0],
  }
}

/*
  Items in the order the product's name gives their ingredients: "artemether and lumefantrine",
  though SNOMED's groups number lumefantrine first. One the name does not mention keeps its place
  after those it does.
*/
function inNameOrder<T>(product_name: string, items: T[], ingredientName: (item: T) => string): T[] {
  const name = product_name.toLowerCase()
  const position = (item: T) => {
    const index = name.indexOf(ingredientName(item).toLowerCase())
    return index === -1 ? Infinity : index
  }
  return [...items].sort((a, b) => position(a) - position(b))
}

// "Oral dose form", the dose form of a medicinal product form, says only the route: "oral"
function formDisplay(form: Lang['snomed_concept']): string {
  const route = form.name.match(/^(.*) dose form$/i)?.[1]
  return route ? route.toLowerCase() : form.name
}

/*
  A medication with everything said about it: what its record says first, then what SNOMED says of
  its concept and of that concept's manufactured dose form.
*/
export function medicationInFull(
  medication: Lang['medication'],
  snomed: {
    // group 0 is the whole product, each other group one ingredient
    concept: AttributeGroup[]
    // null when the concept has no manufactured dose form; a dose form has exactly one group
    dose_form: AttributeGroup | null
  },
  brand_name: string | null,
): MedicationInFull {
  const product_name = medication.snomed_concept.name
  const from_snomed = medication.strengths ? null : strengthsFromSnomed(snomed.concept)
  const unordered_strengths = medication.strengths ?? from_snomed?.strengths ?? null
  const strengths = unordered_strengths && inNameOrder(product_name, unordered_strengths, ({ ingredient }) => ingredient.name)
  const per = medication.strengths ? medication.per : from_snomed?.per ?? null

  const active_ingredients = inNameOrder(
    product_name,
    snomed.concept
      .filter((group) => group.relationship_group > 0)
      .sort((a, b) => a.relationship_group - b.relationship_group)
      .map((group) => conceptOf(group, HAS_ACTIVE_INGREDIENT))
      .filter((ingredient) => ingredient !== null),
    ({ name }) => name,
  )
  const ingredients = strengths?.map(({ ingredient }) => ingredient.name) ??
    (active_ingredients.length
      ? active_ingredients.map(({ name }) => name)
      // Without SNOMED's ingredients, the medication's own name says them
      : [activeIngredientsDisplay(product_name)])

  const manufactured_dose_form = conceptInAnyGroup(snomed.concept, HAS_MANUFACTURED_DOSE_FORM)
  const form = medication.form?.name ?? (manufactured_dose_form && formDisplay(manufactured_dose_form))

  return {
    ingredients,
    strengths,
    per,
    form,
    basic_dose_form: medication.form?.category === 'basic dose form'
      ? medication.form.name
      : (snomed.dose_form && soleConceptOf(snomed.dose_form, HAS_BASIC_DOSE_FORM)?.name) ?? null,
    intended_site: medication.route?.name ?? (snomed.dose_form && soleConceptOf(snomed.dose_form, HAS_DOSE_FORM_INTENDED_SITE)?.name) ??
      null,
    brand_name,
  }
}
