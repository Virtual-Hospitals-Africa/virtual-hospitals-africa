import { equal } from 'std/assert/equal.ts'
import type { MedicinalProductBrand, MedicinalProductDetails, MedicinalProductOption, MultiScheduleDose, SingleScheduleDose } from '../types.ts'
import { inclusiveDuration, inclusiveEndDate, isISODateString } from '../util/date.ts'
import uniq from '../util/uniq.ts'
import { FREQUENCY_UNITS, isPrescriptionFrequency, perDisplay } from './medications.ts'
import type { Lang, MedicationPer, MedicationStrength, SnomedConcept, TakingMedicationSchedule } from './s_expression_schemas.ts'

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

// A strength there is to choose is that of each ingredient, and what they are per, as 100 mg is not the same choice as 100 mg/mL
export function strengthChoiceKey({ strengths, per }: SingleScheduleDose): string {
  return per ? `${strengthsKey(strengths)} per ${perKey(per)}` : strengthsKey(strengths)
}

function doseOf(option: MedicinalProductOption): SingleScheduleDose | null {
  const strengths = strengthsOf(option)
  return strengths && { type: 'single', strengths, per: option.per }
}

const MILLIGRAMS: Record<string, number> = { g: 1000, mg: 1, mcg: 0.001, ng: 0.000001 }

// Alike for the same amount, whatever units of weight it is given in
function amountKey({ value, units }: MedicationStrength): string {
  const milligrams = MILLIGRAMS[units]
  return milligrams ? `${Number((value * milligrams).toPrecision(10))}mg` : `${value}${units}`
}

// From the least to the most, whatever units of weight they are given in. Those not given in weight are after, by their units.
function compareAmounts(a: MedicationStrength, b: MedicationStrength): number {
  const [a_milligrams, b_milligrams] = [MILLIGRAMS[a.units], MILLIGRAMS[b.units]]
  if (a_milligrams && b_milligrams) return a.value * a_milligrams - b.value * b_milligrams
  if (a_milligrams) return -1
  if (b_milligrams) return 1
  return a.units.localeCompare(b.units) || a.value - b.value
}

// By the amount of the first ingredient, then of the next
function compareDoses(a: SingleScheduleDose, b: SingleScheduleDose): number {
  for (const [index, strength] of a.strengths.entries()) {
    const other = b.strengths[index]
    const compared = other ? compareAmounts(strength, other) : 1
    if (compared) return compared
  }
  return 0
}

/*
  Whether a strength a brand is registered in is one the option comes in. Brands often don't say
  which salt they are of, so 10 mg of cetirizine is the option's 10 mg of cetirizine hydrochloride.
  A liposome is no salt, and not what was meant by the ingredient alone.
*/
function isStrengthOf(registered: SingleScheduleDose, option: MedicinalProductOption): boolean {
  const strengths = strengthsOf(option) ?? []
  return strengths.length === registered.strengths.length && equal(registered.per, option.per) &&
    registered.strengths.every((strength) =>
      strengths.some(({ ingredient: { name }, ...amount }) =>
        amountKey({ ...amount, ingredient: strength.ingredient }) === amountKey(strength) &&
        (name === strength.ingredient.name || (name.startsWith(`${strength.ingredient.name} `) && !/liposom/i.test(name)))
      )
    )
}

/*
  The basic dose form a registered form is, by SNOMED's name for it. Those left out, as "vial",
  "liquid" and "drops", could each be several.
*/
const BASIC_DOSE_FORMS: Record<string, string> = {
  'tablet': 'Tablet',
  'tablet, coated': 'Tablet',
  'film-coated tablet': 'Tablet',
  'film coated tablet': 'Tablet',
  'capsule': 'Capsule',
  'solution': 'Solution',
  'suspension': 'Suspension',
  'emulsion': 'Emulsion',
  'syrup': 'Syrup',
  'elixir': 'Elixir',
  'cream': 'Cream',
  'ointment': 'Ointment',
  'gel': 'Gel',
  'lotion': 'Lotion',
  'foam': 'Foam',
  'powder': 'Powder',
  'granules': 'Granules',
  'lozenge': 'Lozenge',
  'troche/lozenge': 'Lozenge',
  'suppository': 'Suppository',
  'pessary': 'Pessary',
  'patch': 'Patch',
  'implant': 'Implant',
}

function basicDoseFormOf(brand: MedicinalProductBrand): SnomedConcept | null {
  const name = BASIC_DOSE_FORMS[brand.form]
  return name ? { name, category: 'basic dose form' } : null
}

// Whether an option is of the form and strengths a brand is registered in, or of those of any dose of a pack
function isRegisteredAs(brand: MedicinalProductBrand, option: MedicinalProductOption): boolean {
  const { doses } = brand
  const of_each_dose = doses.type === 'multi'
    ? doses.doses.map(({ strengths }): SingleScheduleDose => ({ type: 'single', strengths, per: doses.per }))
    : [doses]
  const form = basicDoseFormOf(brand)
  return option.dosage_units === brand.dosage_units && (!form || option.form?.name === form.name) &&
    of_each_dose.some((dose) => isStrengthOf(dose, option))
}

const REGISTERED_FOR_INJECTION = /vial|ampoule|syringe|cartridge|inject/

/*
  The clinical drugs a brand is taken as: a tablet as the product's other tablets are, and what is
  injected as those that are. A solution may be injected though the others are drunk.
*/
function takenAs(brand: MedicinalProductBrand, form: SnomedConcept | null, clinical_drugs: MedicinalProductOption[]): MedicinalProductOption[] {
  const alike = clinical_drugs.filter((option) => option.dosage_units === brand.dosage_units && (!form || option.form?.name === form.name))
  if (REGISTERED_FOR_INJECTION.test(brand.form)) return alike.filter((option) => option.routes.some(({ name }) => name === 'Parenteral'))
  return form && !brand.doses.per ? alike : []
}

// An option of the medicinal product in the strengths a brand is registered in, saying of its form and route only what is known
function registeredOption(
  brand: MedicinalProductBrand,
  { strengths, per }: SingleScheduleDose,
  clinical_drugs: MedicinalProductOption[],
): MedicinalProductOption {
  const form = basicDoseFormOf(brand)
  const taken_as = takenAs(brand, form, clinical_drugs)
  return {
    clinical_drug: null,
    medicinal_product_form: null,
    manufactured_dose_form: null,
    form: form ?? only(formsOf(taken_as)),
    routes: routesOf(taken_as),
    ingredients: strengths.map(({ ingredient: { name, category }, value, units }) => ({
      snomed_concept_id: null,
      name,
      category,
      strength_of: { name, category },
      strength: { value, units },
    })),
    dosage_units: brand.dosage_units,
    per,
  }
}

/*
  What a medicinal product comes in: its clinical drugs, then each strength that brands of it are
  registered in and no clinical drug has. These are options like any other, but without a clinical
  drug to be recorded as. A strength given in several ways, 1 g and 1000 mg, is as first given.
  A pack has no one strength, so it is only had by choosing the brand.
*/
export function withRegisteredStrengths(clinical_drugs: MedicinalProductOption[], brands: MedicinalProductBrand[]): MedicinalProductOption[] {
  const options = [...clinical_drugs]
  for (const brand of brands) {
    const { clinical_drug_id, doses } = brand
    if (clinical_drug_id || doses.type === 'multi') continue
    const registered = registeredOption(brand, doses, clinical_drugs)
    const of_its_strength = options.filter((option) => isStrengthOf(doses, option))
    const already_an_option = options.some((option) => isRegisteredAs(brand, option))
    if (!already_an_option) options.push({ ...registered, ingredients: of_its_strength[0]?.ingredients ?? registered.ingredients })
  }
  return options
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

// The brands a medicinal product is sold as, with the clinical drugs they were found to be
export type SoldAs = { brands: MedicinalProductBrand[]; clinical_drugs: MedicinalProductOption[] }

// The strengths per the same thing, from the least to the most, as in those "Per tablet or capsule" or "Per mL"
type StrengthGroup = { label: string; strengths: SingleScheduleDose[] }

export type MedicationChoices = {
  // What there is to choose between. A list of one is no choice: it is implied.
  forms: SnomedConcept[]
  routes: SnomedConcept[]
  strengths: SingleScheduleDose[]
  // Those strengths, grouped
  strength_groups: StrengthGroup[]
  // What is in effect: the one implied, else the one chosen, else the one the strength chosen implies, else null
  form: SnomedConcept | null
  route: SnomedConcept | null
  strength: SingleScheduleDose | null
  // What a dose may be counted in ("tablet", "mL"), given what is in effect. One is no choice: it is implied.
  dosage_units: string[]
  // Whether the only form or route there is to choose is implied. Not when it is not known of a brand or registered strength.
  single_is_implied: { form: boolean; route: boolean }
}

type Chosen = {
  form: string | null
  route: string | null
  // As strengthChoiceKey gives
  strength: string | null
}

// What a dose is counted in when SNOMED has no clinical drug to say
const UNSPECIFIED_DOSAGE_UNITS = 'dose'

/*
  The units a dose of a medication that is one of these options may be in. The dose form alone does
  not say: a cream is dosed in g or mL, and a powder for injection by the vial, ampule or syringe.
  Each clinical drug does, so it is asked of those the medication may still be.

  A brand that comes in a container of known volume, a 5 mL vial, may be dosed in either that
  container or mL, whichever of the two its strengths are per.
*/
function dosageUnitsOf({ options, brand }: MedicinalProductDetails): string[] {
  if (brand?.container) return [brand.container.units, brand.container.volume.units]
  const dosage_units = distinct(options.map((option) => option.dosage_units).filter(present), (units) => units)
  return dosage_units.length ? dosage_units : [UNSPECIFIED_DOSAGE_UNITS]
}

// Those a brand not known to be a clinical drug is registered in, else any its product is dosed in
function dosageUnitsOfBrand(brand: MedicinalProductBrand, options: MedicinalProductOption[]): string[] {
  return brand.dosage_units && !brand.container ? [brand.dosage_units] : dosageUnitsOf({ options, brand })
}

// The units a dose of a medication may be in, given what it is and what is recorded of it
export function dosageUnitsFor(medication: Lang['medication'], details: MedicinalProductDetails): string[] {
  const unmatched_brand = unmatchedBrand(details)
  if (unmatched_brand) return dosageUnitsOfBrand(unmatched_brand, details.options)
  return dosageUnitsOf({ options: matching(optionsCoveredBy(medication.snomed_concept, details), medication), brand: details.brand })
}

// The only units there are, else those chosen so long as they are still among them, else those preselected
export function dosageUnitsInEffect(dosage_units: string[], chosen: string | null, preselected: string | null = null): string | null {
  return only(dosage_units) ?? dosage_units.find((units) => units === chosen) ?? preselected
}

function formsOf(options: MedicinalProductOption[]): SnomedConcept[] {
  return distinct(options.map((option) => option.form).filter(present), (form) => form.name)
}

function routesOf(options: MedicinalProductOption[]): SnomedConcept[] {
  return distinct(options.flatMap((option) => option.routes), (route) => route.name)
}

// The clinical drug the brand is, or null when there is no brand or it is not known to be any of the options
export function brandClinicalDrug({ options, brand }: MedicinalProductDetails): MedicinalProductOption | null {
  if (!brand?.clinical_drug_id) return null
  return options.find((option) => option.clinical_drug?.snomed_concept_id === brand.clinical_drug_id) ?? null
}

/*
  The brand, when it is not known to be a clinical drug. It is then only what it is registered as:
  its form and strengths. What its product's clinical drugs are says nothing of it, even when there
  is only one.
*/
export function unmatchedBrand(details: MedicinalProductDetails): MedicinalProductBrand | null {
  return details.brand && !brandClinicalDrug(details) ? details.brand : null
}

/*
  What a medication may be once a brand of it is chosen, given the clinical drugs its brands are:
  only the one that brand is. That is not always among the options, as a few brands are a clinical
  drug of another product.
*/
export function detailsWithBrand(
  options: MedicinalProductOption[],
  brand: MedicinalProductBrand | null,
  clinical_drugs: MedicinalProductOption[],
): MedicinalProductDetails {
  const clinical_drug = brandClinicalDrug({ options: clinical_drugs, brand })
  return { options: clinical_drug ? [clinical_drug] : options, brand }
}

// Without the comma en-US has before the "or"
const either = new Intl.ListFormat('en-GB', { type: 'disjunction' })

// The strengths the options come in, grouped by what they are per: first those of each tablet and the like, then those of each mL
function strengthGroupsOf(options: MedicinalProductOption[]): StrengthGroup[] {
  const with_strengths = options.filter(({ ingredients }) => ingredients.length)
  const [per_unit, per_other] = [with_strengths.filter(({ per }) => !per), with_strengths.filter(({ per }) => per)]
  return [per_unit, ...Map.groupBy(per_other, ({ per }) => perKey(per)).values()]
    .filter((group) => group.length)
    .map((group) => ({
      label: `Per ${perDisplay(group[0].per) ?? either.format(dosageUnitsOf({ options: group, brand: null }))}`,
      strengths: distinct(group.map(doseOf).filter(present), strengthChoiceKey).toSorted(compareDoses),
    }))
}

/*
  A medicinal product comes in the forms, routes and strengths of its options, see
  withRegisteredStrengths. Each choice narrows the next: the routes on offer are those of the
  form chosen, and the strengths those of the form and route chosen. Where only one remains
  there is nothing to ask: it is implied by the medicinal product and what was already chosen,
  unless there are options whose form or route is not known.

  A strength chosen first may only come in one form or by one route, which is then in effect
  without having been chosen. It narrows nothing, so that any other can still be chosen instead.

  A brand known to be a clinical drug leaves nothing to choose. One that is not is of the form and
  strengths it is registered in, leaving only its route.
*/
export function medicationChoices(details: MedicinalProductDetails, chosen: Chosen): MedicationChoices {
  const unmatched_brand = unmatchedBrand(details)
  if (unmatched_brand) {
    const routes = routesOf(details.options)
    return {
      forms: [],
      routes,
      strengths: [],
      strength_groups: [],
      form: null,
      route: routes.find((candidate) => candidate.name === chosen.route) ?? null,
      strength: null,
      dosage_units: dosageUnitsOfBrand(unmatched_brand, details.options),
      single_is_implied: { form: false, route: false },
    }
  }

  const clinical_drug = brandClinicalDrug(details)
  const options = clinical_drug ? [clinical_drug] : details.options

  const forms = formsOf(options)
  const forms_known = !options.some(isOfUnknownForm)
  const form = (forms_known ? only(forms) : null) ?? forms.find((candidate) => candidate.name === chosen.form) ?? null
  const of_form = matching(options, { form, route: null, doses: null })

  // One of a route that is not known may be by any the product is
  const routes_known = !of_form.some(isByUnknownRoute)
  const routes = routesOf(routes_known ? of_form : options)
  const route = (routes_known ? only(routes) : null) ?? routes.find((candidate) => candidate.name === chosen.route) ?? null
  const of_route = matching(of_form, { form, route, doses: null })

  const strength_groups = strengthGroupsOf(of_route)
  const strengths = strength_groups.flatMap((group) => group.strengths)
  const strength_chosen = strengths.find((candidate) => strengthChoiceKey(candidate) === chosen.strength) ?? null
  const strength = only(strengths) ?? strength_chosen
  const of_strength = matching(of_route, { form, route, doses: strength })
  const implied_by_strength = strength_chosen && agreed(of_strength)

  return {
    forms,
    routes,
    strengths,
    strength_groups,
    form: form ?? implied_by_strength?.form ?? null,
    route: route ?? implied_by_strength?.route ?? null,
    strength,
    dosage_units: dosageUnitsOf({ options: of_strength, brand: details.brand }),
    single_is_implied: { form: forms_known, route: routes_known },
  }
}

// What a medication says about its form, route and strengths, beyond its concept
type Specifics = {
  form: SnomedConcept | null
  route: SnomedConcept | null
  doses: Lang['medication']['doses']
}

// Only what brands are registered in is of a form or route that is not known, see registeredOption
function isOfUnknownForm({ clinical_drug, form }: MedicinalProductOption): boolean {
  return !clinical_drug && !form
}

function isByUnknownRoute({ clinical_drug, routes }: MedicinalProductOption): boolean {
  return !clinical_drug && !routes.length
}

/*
  The options that are of the form and strengths given, for the route given, and whose strengths are
  per what is given. One of a form that is not known may be of any dosed in the same units, and one
  of a route that is not known may be for any. Strengths given without what they are per are per unit
  of presentation (a tablet) when there are such options. None is a pack.
*/
export function matching(options: MedicinalProductOption[], { form, route, doses }: Specifics): MedicinalProductOption[] {
  if (doses?.type === 'multi') return []
  const { strengths, per } = doses ?? { strengths: null, per: null }
  const units_of_form = new Set(options.filter((option) => form && option.form?.name === form.name).map((option) => option.dosage_units))
  const matches = options.filter((option) =>
    (!form || option.form?.name === form.name || (isOfUnknownForm(option) && units_of_form.has(option.dosage_units))) &&
    (!route || option.routes.some(({ name }) => name === route.name) || isByUnknownRoute(option)) &&
    (!strengths || strengthsKey(strengthsOf(option)) === strengthsKey(strengths)) &&
    (!per || equal(option.per, per))
  )
  const per_unit = strengths && !per ? matches.filter((option) => !option.per) : []
  return per_unit.length ? per_unit : matches
}

// The form, route and strengths, with what they are per, that every option agrees on, each null where they differ or there are no options
export function agreed(options: MedicinalProductOption[]): Specifics & { doses: SingleScheduleDose | null; manufactured_dose_form: SnomedConcept | null } {
  const manufactured_dose_forms = distinct(options.map((option) => option.manufactured_dose_form), (form) => form?.name ?? '')
  const forms = distinct(options.map((option) => option.form), (form) => form?.name ?? '')
  // One for several routes does not say which it is used by
  const routes = distinct(options.map((option) => only(option.routes)), (route) => route?.name ?? '')
  // Those alike in amount but not in what they are per are not agreed on
  const doses = distinct(options.map(doseOf), (dose) => dose ? strengthChoiceKey(dose) : '')
  return {
    manufactured_dose_form: only(manufactured_dose_forms),
    form: only(forms),
    route: only(routes),
    doses: only(doses),
  }
}

// The form, route and strength chosen of a medicinal product, leaving out any that is only implied
export function specificsChosen(options: MedicinalProductOption[], chosen: Chosen): Specifics {
  const { form, route, strength } = medicationChoices({ options, brand: null }, chosen)
  return {
    form: form?.name === chosen.form ? form : null,
    route: route?.name === chosen.route ? route : null,
    doses: strength && strengthChoiceKey(strength) === chosen.strength ? strength : null,
  }
}

/*
  The brands of a medicinal product that may be of the form, route and strengths given, going by the
  clinical drugs they are. One not known to be a clinical drug is of the strengths it is registered
  in, but its route is not known and its form may be one SNOMED does not have, so until there is a
  strength it may be of any.
*/
export function brandsMatching(options: MedicinalProductOption[], { brands, clinical_drugs }: SoldAs, in_effect: Specifics): MedicinalProductBrand[] {
  const matches = matching(options, in_effect)
  return brands.filter((brand) => {
    const clinical_drug = brandClinicalDrug({ options: clinical_drugs, brand })
    if (clinical_drug) return matching([clinical_drug], in_effect).length
    return !in_effect.doses || matches.some((option) => isRegisteredAs(brand, option))
  })
}

// The brand a medication must be when it is of a strength SNOMED does not have and only one brand is registered in
export function soleBrandMatching(options: MedicinalProductOption[], sold_as: SoldAs, in_effect: Specifics): MedicinalProductBrand | null {
  if (!in_effect.doses || matching(options, in_effect).some(({ clinical_drug }) => clinical_drug)) return null
  return only(brandsMatching(options, sold_as, in_effect))
}

/*
  The clinical drugs a medication may be, going by its brand and concept: the one its brand is, the
  one it is itself, those of the medicinal product form, or all of its medicinal product's
*/
export function optionsCoveredBy(
  snomed_concept: Lang['medication']['snomed_concept'],
  details: MedicinalProductDetails,
): MedicinalProductOption[] {
  const clinical_drug = brandClinicalDrug(details)
  if (clinical_drug) return [clinical_drug]

  const { options } = details
  switch (snomed_concept.category) {
    case 'clinical drug':
      return options.filter((option) => option.clinical_drug?.name === snomed_concept.name)
    case 'medicinal product form': {
      // An option says only one of the forms it is under. When none says this one, the options are of it already.
      const of_form = options.filter((option) => option.medicinal_product_form?.name === snomed_concept.name)
      return of_form.length ? of_form : options
    }
    case 'medicinal product':
      return options
  }
}

/*
  A medication of a medicinal product, as the most specific concept its brand, form, route and
  strengths pin it down to. When they leave one option, it is that clinical drug. When the options
  left are all of one medicinal product form ("... in oral dose form"), it is that. Otherwise, and
  for a brand not known to be a clinical drug, it remains the medicinal product.
  What was entered is left on it, see withoutImplied.
*/
export function narrowed(medication: Lang['medication'], details: MedicinalProductDetails): Lang['medication'] {
  if (unmatchedBrand(details)) return medication

  const remaining = matching(optionsCoveredBy(medication.snomed_concept, details), medication)
  const clinical_drug = only(remaining)?.clinical_drug
  const medicinal_product_form = only(distinct(remaining.map((option) => option.medicinal_product_form), (form) => form?.name ?? ''))
  const snomed_concept: Lang['medication']['snomed_concept'] = clinical_drug
    ? { atom: 'snomed_concept', name: clinical_drug.name, category: 'clinical drug' }
    : medicinal_product_form
    ? { atom: 'snomed_concept', name: medicinal_product_form.name, category: 'medicinal product form' }
    : medication.snomed_concept
  return { ...medication, snomed_concept, doses: dosesEntered(medication, details) }
}

// The strengths entered of a medication, per what the options with them say when it was not said
function dosesEntered(medication: Lang['medication'], details: MedicinalProductDetails): Lang['medication']['doses'] {
  const { doses } = medication
  if (!doses || doses.per) return doses
  return { ...doses, per: agreed(matching(optionsCoveredBy(medication.snomed_concept, details), medication)).doses?.per ?? null }
}

// Those doses of a pack that are taken, going by its schedules, in the order they first are. Null when none are.
function dosesTaken(doses: SingleScheduleDose | MultiScheduleDose, schedules: TakingMedicationSchedule[]): Lang['medication']['doses'] {
  if (doses.type === 'single') return doses
  const taken = uniq(schedules.map(({ dose_description }) => dose_description))
    .map((taken_description) => doses.doses.find(({ description }) => description === taken_description) ?? null)
    .filter(present)
  // Without the detail a brand gives of each, which is only for showing
  return taken.length ? { ...doses, doses: taken.map(({ description, strengths }) => ({ description, strengths })) } : null
}

/*
  What is being taken, recording of the medication only what its concept and brand do not already
  say. A concept says what all the clinical drugs it covers agree on. A brand says everything its
  clinical drug does or, when it is not known to be one, the form it is registered in. SNOMED has
  no clinical drug to say the strengths of such a brand, so those it is registered in are recorded,
  or of a pack those of each dose taken.
  medicationInFull describes a medication the same with or without what this leaves out.
*/
export function withoutImplied<TakingMedication extends Pick<Lang['taking_medication'], 'medication' | 'schedules'>>(
  taking_medication: TakingMedication,
  details: MedicinalProductDetails,
): TakingMedication {
  const { medication } = taking_medication
  const unmatched_brand = unmatchedBrand(details)
  if (unmatched_brand) {
    const doses = dosesTaken(unmatched_brand.doses, taking_medication.schedules)
    return { ...taking_medication, medication: { ...medication, form: null, doses } }
  }

  const implied = agreed(optionsCoveredBy(medication.snomed_concept, details))
  return {
    ...taking_medication,
    medication: {
      ...medication,
      form: implied.form ? null : medication.form,
      route: implied.route ? null : medication.route,
      doses: implied.doses ? null : dosesEntered(medication, details),
    },
  }
}

// One schedule as entered in its inputs, each blank when not given
export type EnteredSchedule = {
  // Which dose of a pack, null when the medication is not one
  dose_description: string | null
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

// The schedule entered, or null when nothing was. That a dose of a pack is taken is something, however it is.
export function enteredSchedule(entered: EnteredSchedule): TakingMedicationSchedule | null {
  const dosage_value = parseFloat(entered.dosage)
  const schedule: TakingMedicationSchedule = {
    dosage: dosage_value > 0 && entered.dosage_units ? { value: dosage_value, units: entered.dosage_units } : null,
    frequency: enteredFrequency(entered),
    duration: inclusiveDuration(entered.start, entered.end),
    dose_description: entered.dose_description,
    start: isISODateString(entered.start) ? entered.start : null,
  }
  return Object.values(schedule).some(Boolean) ? schedule : null
}

// A schedule as it would be entered, for changing it: what enteredSchedule was given
export function asEntered({ dose_description, dosage, frequency, duration, start }: TakingMedicationSchedule): EnteredSchedule {
  const every = frequency && typeof frequency !== 'string' ? frequency.every : null
  return {
    dose_description,
    dosage: dosage ? String(dosage.value) : '',
    dosage_units: dosage?.units ?? null,
    frequency: every ? CUSTOM_FREQUENCY : (frequency as string | null) ?? '',
    frequency_every: every ? String(every.value) : '',
    frequency_every_units: FREQUENCY_UNITS.find((units) => units === every?.units) ?? 'hour',
    start: start ?? '',
    end: start && duration ? inclusiveEndDate(start, duration) : '',
  }
}

/*
  The form, route and strength to choose for a medication to be as it is, for changing it. Of a brand,
  only what the brand leaves open, so that any other brand can still be chosen instead.
*/
export function chosenOf(taking_medication: Pick<Lang['taking_medication'], 'medication' | 'schedules'>, details: MedicinalProductDetails): Chosen {
  const { medication } = withoutImplied(taking_medication, details)
  const implied = details.brand ? null : agreed(optionsCoveredBy(medication.snomed_concept, details))
  const strength = medication.doses ?? implied?.doses
  return {
    form: (medication.form ?? implied?.form)?.name ?? null,
    route: (medication.route ?? implied?.route)?.name ?? null,
    strength: strength?.type === 'single' && !details.brand ? strengthChoiceKey(strength) : null,
  }
}
