import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type {
  ClinicalDrugOption,
  MedicinalProductBrand,
  MedicinalProductDetails,
  MedicinalProductOption,
  MultiScheduleDose,
  SingleScheduleDose,
} from '../../types.ts'
import type { Lang, MedicationStrength, TakingMedicationSchedule } from '../../shared/s_expression_schemas.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { parseExpressionExpectingAtom } from '../../shared/s_expression.ts'
import { assertMatches } from '../../util/assertMatches.ts'
import {
  asEntered,
  brandClinicalDrug,
  brandsMatching,
  chosenOf,
  CUSTOM_FREQUENCY,
  detailsWithBrand,
  dosageUnitsFor,
  dosageUnitsInEffect,
  EnteredSchedule,
  enteredSchedule,
  matching,
  medicationChoices,
  narrowed,
  soleBrandMatching,
  specificsChosen,
  strengthChoiceKey,
  strengthsKey,
  withoutImplied,
  withRegisteredStrengths,
} from '../../shared/medication_options.ts'
import { medicationInFull } from '../../shared/medication_in_full.ts'
import { strengthsDisplay } from '../../shared/medications.ts'

const TABLET = { name: 'Tablet', category: 'basic dose form' as const }
const CAPSULE = { name: 'Capsule', category: 'basic dose form' as const }
const POWDER = { name: 'Powder', category: 'basic dose form' as const }
const SUSPENSION = { name: 'Suspension', category: 'basic dose form' as const }
const SOLUTION = { name: 'Solution', category: 'basic dose form' as const }
const LOZENGE = { name: 'Lozenge', category: 'basic dose form' as const }
const ORAL = { name: 'Oral', category: 'intended site' as const }
const PARENTERAL = { name: 'Parenteral', category: 'intended site' as const }

const AMOXICILLIN = 'Product containing only amoxicillin'
const ORAL_AMOXICILLIN = 'Product containing only amoxicillin in oral dose form'
const PARENTERAL_AMOXICILLIN = 'Product containing only amoxicillin in parenteral dose form'

const PER_ML = { type: 'amount', amount: { value: 1, units: 'mL' } } as const

// A strength of amoxicillin, as a medication records it
function mg(value: number): MedicationStrength {
  return { value, units: 'mg', ingredient: { atom: 'snomed_concept', name: 'Amoxicillin', category: 'substance' } }
}

// A strength of amoxicillin there is to choose, of each tablet or of each mL
const per_unit = (value: number): SingleScheduleDose => ({ type: 'single', strengths: [mg(value)], per: null })
const per_ml = (value: number): SingleScheduleDose => ({ type: 'single', strengths: [mg(value)], per: PER_ML })

function option(
  form: MedicinalProductOption['form'],
  route: MedicinalProductOption['routes'][number],
  strength: number,
  dosage_units: string,
): ClinicalDrugOption {
  const medicinal_product_form = route === PARENTERAL ? PARENTERAL_AMOXICILLIN : ORAL_AMOXICILLIN
  const name = `amoxicillin ${strength}mg ${form?.name}`
  return {
    clinical_drug: { snomed_concept_id: name, name, category: 'clinical drug' },
    medicinal_product_form: { snomed_concept_id: medicinal_product_form, name: medicinal_product_form, category: 'medicinal product form' },
    manufactured_dose_form: form && { name: `Conventional release ${route.name.toLowerCase()} ${form.name.toLowerCase()}`, category: 'dose form' },
    form,
    routes: [route],
    ingredients: [{
      snomed_concept_id: '2',
      name: 'Amoxicillin',
      category: 'substance',
      strength_of: { name: 'Amoxicillin', category: 'substance' },
      strength: { value: strength, units: 'mg' },
    }],
    dosage_units,
    per: null,
  }
}

// Like amoxicillin: several forms, the tablets and capsules oral, the powder injected
const SEVERAL_FORMS = [
  option(TABLET, ORAL, 500, 'tablet'),
  option(TABLET, ORAL, 875, 'tablet'),
  option(CAPSULE, ORAL, 250, 'capsule'),
  option(CAPSULE, ORAL, 500, 'capsule'),
  option(POWDER, PARENTERAL, 250, 'vial'),
]

// Like cetirizine tablets only: nothing to choose
const ONE_OPTION = [option(TABLET, ORAL, 10, 'tablet')]

const NOTHING_CHOSEN = { form: null, strength: null, route: null }

function concept({ name, category }: { name: string; category: Lang['snomed_concept']['category'] }): Lang['snomed_concept'] {
  return { atom: 'snomed_concept', name, category }
}

function medication(overrides: Partial<Lang['medication']> = {}): Lang['medication'] {
  return {
    atom: 'medication',
    snomed_concept: { atom: 'snomed_concept', name: AMOXICILLIN, category: 'medicinal product' },
    form: null,
    route: null,
    doses: null,
    medication_id: null,
    ...overrides,
  }
}

function brand(name: string, registered: Partial<MedicinalProductBrand> = {}): MedicinalProductBrand {
  return {
    medication_id: name,
    name,
    detail: '',
    clinical_drug_id: null,
    form: 'lozenge',
    doses: per_unit(300),
    dosage_units: 'lozenge',
    container: null,
    ...registered,
  }
}

const COMBI_PACK_DOSES: MultiScheduleDose = {
  type: 'multi',
  per: null,
  doses: [
    { description: '125 mg capsule', strengths: [mg(125)] },
    { description: '80 mg capsule', strengths: [mg(80)] },
  ],
}
// As the brand gives them, where what is recorded of them is only COMBI_PACK_DOSES
const COMBI_PACK_DOSES_WITH_DETAIL = {
  ...COMBI_PACK_DOSES,
  doses: COMBI_PACK_DOSES.doses.map((dose) => ({ ...dose, detail: dose.description })),
}
const COMBI_PACK = brand('combi pack', { form: 'capsule', dosage_units: 'capsule', doses: COMBI_PACK_DOSES_WITH_DETAIL })

function details(options: MedicinalProductOption[], of_brand: MedicinalProductBrand | null = null): MedicinalProductDetails {
  return { options, brand: of_brand }
}

type Chosen = { form?: string; strength?: string; route?: string }

// What the modal enters: whatever is in effect after the health worker's choices
function entered(of: MedicinalProductDetails, chosen: Chosen): Lang['medication'] {
  const choices = medicationChoices(of, { ...NOTHING_CHOSEN, ...chosen })
  return narrowed(
    medication({
      form: choices.form && concept(choices.form),
      route: choices.route && concept(choices.route),
      doses: choices.strength,
      medication_id: of.brand?.medication_id ?? null,
    }),
    of,
  )
}

function taking(of_medication: Lang['medication']): Lang['taking_medication'] {
  return { atom: 'taking_medication', medication: of_medication, taken_for: null, schedules: [], notes: null }
}

// What is recorded of it, checking that it is described the same as when it was entered
function recorded(of: MedicinalProductDetails, chosen: Chosen): Lang['medication'] {
  const as_entered = entered(of, chosen)
  const as_recorded = withoutImplied(taking(as_entered), of).medication
  assertEquals(medicationInFull(as_recorded, of), medicationInFull(as_entered, of))
  return as_recorded
}

const CLINICAL_DRUG = (name: string) => ({ atom: 'snomed_concept' as const, name, category: 'clinical drug' as const })
const ORAL_FORM = { atom: 'snomed_concept' as const, name: ORAL_AMOXICILLIN, category: 'medicinal product form' as const }

describe('shared/medication_options.ts', () => {
  describe('brands', () => {
    const with_id = (id: string, of: ClinicalDrugOption) => ({ ...of, clinical_drug: { ...of.clinical_drug, snomed_concept_id: id } })
    const tablet = with_id('tablet', option(TABLET, ORAL, 500, 'tablet'))
    const capsule = with_id('capsule', option(CAPSULE, ORAL, 250, 'capsule'))
    const options = [tablet, capsule]
    const tablet_brand = brand('tablet brand', { clinical_drug_id: 'tablet' })
    const capsule_brand = brand('capsule brand', { clinical_drug_id: 'capsule' })
    const imprecise_brand = brand('imprecise brand')
    const unrelated_brand = brand('unrelated brand', { clinical_drug_id: 'not among the options' })
    const brands = [tablet_brand, capsule_brand, imprecise_brand, unrelated_brand]

    const nothing = { form: null, route: null, doses: null }

    it('offers every brand until something is chosen', () => {
      assertEquals(brandsMatching(options, { brands, clinical_drugs: options }, nothing), brands)
      assertEquals(brandsMatching([], { brands, clinical_drugs: [] }, nothing), brands)
    })

    it('offers the brands of the form chosen, and those not known to be of another', () => {
      assertEquals(brandsMatching(options, { brands, clinical_drugs: options }, { ...nothing, form: CAPSULE, route: ORAL }), [
        capsule_brand,
        imprecise_brand,
        unrelated_brand,
      ])
    })

    it('are narrowed by what was chosen, and not by what is implied, which a pack may not be of', () => {
      const pack_of_tablets = brand('pack of tablets', { form: 'tablet', dosage_units: 'tablet', doses: COMBI_PACK_DOSES_WITH_DETAIL })
      const sold_as = { brands: [pack_of_tablets], clinical_drugs: [] }
      assertEquals(specificsChosen(ONE_OPTION, NOTHING_CHOSEN), nothing)
      assertEquals(brandsMatching(ONE_OPTION, sold_as, specificsChosen(ONE_OPTION, NOTHING_CHOSEN)), [pack_of_tablets])

      const strength = strengthsKey([mg(500)])
      assertEquals(specificsChosen(SEVERAL_FORMS, { form: 'Tablet', route: null, strength }), { form: TABLET, route: null, doses: per_unit(500) })
      // Tablets do not come in it
      assertEquals(specificsChosen(SEVERAL_FORMS, { form: 'Tablet', route: null, strength: strengthsKey([mg(250)]) }), { ...nothing, form: TABLET })
    })

    describe('once a strength is chosen', () => {
      const registered = (name: string, value: number, form = 'tablet') => brand(name, { form, dosage_units: form, doses: per_unit(value) })
      const five_hundred = registered('five hundred', 500)
      const twenty = registered('twenty', 20)
      const also_twenty = registered('also twenty', 20)
      const twenty_capsule = registered('twenty capsule', 20, 'capsule')
      const thirty = registered('thirty', 30)
      const sold_as = { brands: [tablet_brand, capsule_brand, five_hundred, twenty, also_twenty, twenty_capsule, thirty], clinical_drugs: options }
      const all_options = withRegisteredStrengths(options, sold_as.brands)
      const offered = (value: number, form: MedicinalProductOption['form'] = null) =>
        brandsMatching(all_options, sold_as, { ...nothing, form, doses: per_unit(value) })
      const sole = (value: number, form: MedicinalProductOption['form'] = null) =>
        soleBrandMatching(all_options, sold_as, { ...nothing, form, doses: per_unit(value) })

      it('offers only the brands of that strength, whether or not SNOMED has it', () => {
        assertEquals(offered(500), [tablet_brand, five_hundred])
        assertEquals(offered(20), [twenty, also_twenty, twenty_capsule])
        assertEquals(offered(20, CAPSULE), [twenty_capsule])
        assertEquals(offered(30), [thirty])
      })

      it('is of the only brand with a strength SNOMED does not have', () => {
        assertEquals(sole(30), thirty)
        assertEquals(sole(20, CAPSULE), twenty_capsule)
      })

      it('is of no one brand when several have it, SNOMED does too, or none was chosen', () => {
        assertEquals(sole(20), null)
        assertEquals(sole(250), null)
        assertEquals(soleBrandMatching(all_options, { ...sold_as, brands: [thirty] }, nothing), null)
      })

      it('offers the packs with a dose of that strength', () => {
        const with_pack = (value: number) => {
          const brands = [COMBI_PACK, registered('eighty', 80, 'capsule'), thirty]
          return brandsMatching(withRegisteredStrengths(options, brands), { brands, clinical_drugs: options }, { ...nothing, doses: per_unit(value) })
        }
        assertEquals(with_pack(80).map(({ name }) => name), ['combi pack', 'eighty'])
        assertEquals(with_pack(30), [thirty])
      })
    })

    it('are the clinical drug they were found to be, when it is among the options', () => {
      assertEquals(brandClinicalDrug(details(options, tablet_brand)), tablet)
      assertEquals(brandClinicalDrug(details(options, imprecise_brand)), null)
      assertEquals(brandClinicalDrug(details(options, unrelated_brand)), null)
      assertEquals(brandClinicalDrug(details(options)), null)
    })
  })

  describe('medicationChoices', () => {
    it('leaves nothing to choose for a brand known to be a clinical drug', () => {
      const tablet_brand = brand('tablet brand', { clinical_drug_id: SEVERAL_FORMS[0].clinical_drug.snomed_concept_id })
      const choices = medicationChoices(details(SEVERAL_FORMS, tablet_brand), { ...NOTHING_CHOSEN, form: 'Powder' })
      assertEquals([choices.form, choices.route, choices.strength, choices.dosage_units], [TABLET, ORAL, per_unit(500), ['tablet']])
    })

    it('asks only the route of a brand not known to be a clinical drug, implying none of what its product comes in', () => {
      const lozenge = brand('lozenge')
      assertEquals(medicationChoices(details(ONE_OPTION, lozenge), NOTHING_CHOSEN), {
        forms: [],
        routes: [ORAL],
        strengths: [],
        strength_groups: [],
        form: null,
        route: null,
        strength: null,
        dosage_units: ['lozenge'],
        single_is_implied: { form: false, route: false },
      })
      assertEquals(medicationChoices(details(ONE_OPTION, lozenge), { ...NOTHING_CHOSEN, route: 'Oral' }).route, ORAL)
    })

    it('implies everything when the medicinal product comes only one way', () => {
      assertEquals(medicationChoices(details(ONE_OPTION), NOTHING_CHOSEN), {
        forms: [TABLET],
        strengths: [per_unit(10)],
        strength_groups: [{ label: 'Per tablet', strengths: [per_unit(10)] }],
        routes: [ORAL],
        form: TABLET,
        strength: per_unit(10),
        route: ORAL,
        dosage_units: ['tablet'],
        single_is_implied: { form: true, route: true },
      })
    })

    it('offers every form, strength and route when nothing is chosen, with nothing in effect', () => {
      const choices = medicationChoices(details(SEVERAL_FORMS), NOTHING_CHOSEN)
      assertEquals(choices.forms, [TABLET, CAPSULE, POWDER])
      assertEquals(choices.strengths.map(({ strengths: [strength] }) => strength.value), [250, 500, 875])
      assertEquals(choices.routes, [ORAL, PARENTERAL])
      assertEquals([choices.form, choices.strength, choices.route], [null, null, null])
      assertEquals(choices.dosage_units, ['tablet', 'capsule', 'vial'])
    })

    it('offers each of the units a single form may be dosed in, as a cream is in g or mL', () => {
      const CREAM = { name: 'Cream', category: 'basic dose form' as const }
      const CUTANEOUS = { name: 'Cutaneous', category: 'intended site' as const }
      const creams = [option(CREAM, CUTANEOUS, 10, 'g'), option(CREAM, CUTANEOUS, 25, 'mL')]
      assertEquals(medicationChoices(details(creams), NOTHING_CHOSEN).dosage_units, ['g', 'mL'])
      assertEquals(medicationChoices(details(creams), { ...NOTHING_CHOSEN, strength: strengthsKey([mg(25)]) }).dosage_units, ['mL'])
    })

    it('narrows the strengths and route to those of the chosen form', () => {
      const choices = medicationChoices(details(SEVERAL_FORMS), { ...NOTHING_CHOSEN, form: 'Tablet' })
      assertEquals(choices.form, TABLET)
      assertEquals(choices.strengths.map(({ strengths: [strength] }) => strength.value), [500, 875])
      assertEquals(choices.routes, [ORAL])
      assertEquals(choices.route, ORAL, 'A tablet is only taken orally, so the route is implied')
      assertEquals(choices.dosage_units, ['tablet'])
    })

    it('implies the strength and route of a form that comes in one strength', () => {
      const choices = medicationChoices(details(SEVERAL_FORMS), { ...NOTHING_CHOSEN, form: 'Powder' })
      assertEquals(choices.strength, per_unit(250))
      assertEquals(choices.route, PARENTERAL)
      assertEquals(choices.dosage_units, ['vial'])
    })

    it('narrows the strengths to those of the chosen route', () => {
      const parenteral = medicationChoices(details(SEVERAL_FORMS), { ...NOTHING_CHOSEN, route: 'Parenteral' })
      assertEquals(parenteral.strength, per_unit(250), 'Amoxicillin is only injected at 250mg, so the strength is implied')
      assertEquals(parenteral.dosage_units, ['vial'])

      const oral = medicationChoices(details(SEVERAL_FORMS), { ...NOTHING_CHOSEN, route: 'Oral' })
      assertEquals(oral.strengths.map(({ strengths: [strength] }) => strength.value), [250, 500, 875])
      assertEquals(oral.strength, null)
    })

    it('implies the form and route of a strength that comes in only one, still offering the others', () => {
      const chosen = { ...NOTHING_CHOSEN, strength: strengthsKey([mg(875)]) }
      const choices = medicationChoices(details(SEVERAL_FORMS), chosen)
      assertEquals([choices.form, choices.route, choices.strength, choices.dosage_units], [TABLET, ORAL, per_unit(875), ['tablet']])
      const { forms, routes, strengths } = medicationChoices(details(SEVERAL_FORMS), NOTHING_CHOSEN)
      assertEquals([choices.forms, choices.routes, choices.strengths], [forms, routes, strengths])
      assertEquals(specificsChosen(SEVERAL_FORMS, chosen), { form: null, route: null, doses: per_unit(875) })
    })

    it('implies only the route of a strength whose several forms share it, and neither when they do not', () => {
      const implied = (value: number) => {
        const { form, route } = medicationChoices(details(SEVERAL_FORMS), { ...NOTHING_CHOSEN, strength: strengthsKey([mg(value)]) })
        return { form, route }
      }
      assertEquals(implied(500), { form: null, route: ORAL }, 'Both a tablet and a capsule')
      assertEquals(implied(250), { form: null, route: null }, 'Both an oral capsule and an injected powder')
    })

    it('ignores a chosen strength the chosen form does not come in', () => {
      const choices = medicationChoices(details(SEVERAL_FORMS), { form: 'Tablet', strength: strengthsKey([mg(250)]), route: null })
      assertEquals(choices.strength, null)
    })

    it('has nothing to offer or imply without options, and counts in doses', () => {
      assertEquals(medicationChoices(details([]), NOTHING_CHOSEN), {
        forms: [],
        strengths: [],
        strength_groups: [],
        routes: [],
        form: null,
        strength: null,
        route: null,
        dosage_units: ['dose'],
        single_is_implied: { form: true, route: true },
      })
    })
  })

  describe('withRegisteredStrengths', () => {
    const tablet_brand = (name: string, ...strengths: MedicationStrength[]) =>
      brand(name, { form: 'tablet', dosage_units: 'tablet', doses: { type: 'single', strengths, per: null } })
    const offered = (options: MedicinalProductOption[], chosen = {}) => medicationChoices(details(options), { ...NOTHING_CHOSEN, ...chosen }).strengths

    it('offers the strengths brands are registered in with those of the clinical drugs, each once', () => {
      const options = withRegisteredStrengths(ONE_OPTION, [
        tablet_brand('twenty', mg(20)),
        tablet_brand('also twenty', mg(20)),
        // The same amounts as another, though in other units
        tablet_brand('twenty in grams', { ...mg(0.02), units: 'g' }),
        tablet_brand('ten', mg(10)),
        tablet_brand('ten in grams', { ...mg(0.01), units: 'g' }),
      ])
      assertEquals(offered(options), [per_unit(10), per_unit(20)])
    })

    it('leaves out the brands known to be a clinical drug', () => {
      assertEquals(withRegisteredStrengths(ONE_OPTION, [brand('matched', { clinical_drug_id: 'any', doses: per_unit(20) })]), ONE_OPTION)
    })

    it('no longer implies the strength of the only clinical drug, nor records that clinical drug unless its strength is chosen', () => {
      const of = details(withRegisteredStrengths(ONE_OPTION, [tablet_brand('twenty', mg(20))]))
      assertEquals(medicationChoices(of, NOTHING_CHOSEN).strength, null)
      assertEquals(recorded(of, {}), medication())
      assertEquals(recorded(of, { strength: strengthsKey([mg(10)]) }), medication({ snomed_concept: CLINICAL_DRUG('amoxicillin 10mg Tablet') }))
    })

    it('records a strength only brands are registered in, with what else its product implies', () => {
      const of = details(withRegisteredStrengths(ONE_OPTION, [tablet_brand('twenty', mg(20))]))
      const strength = strengthsKey([mg(20)])
      const choices = medicationChoices(of, { ...NOTHING_CHOSEN, strength })
      assertEquals([choices.form, choices.route, choices.dosage_units], [TABLET, ORAL, ['tablet']])
      assertEquals(recorded(of, { strength }), medication({ doses: per_unit(20) }))
      const in_full = medicationInFull(recorded(of, { strength }), of)
      assertEquals([in_full.doses, in_full.basic_dose_form, in_full.intended_site], [per_unit(20), 'Tablet', 'Oral'])
    })

    it('offers a form only brands are registered in, without implying its route is that of the others', () => {
      const of = details(withRegisteredStrengths(ONE_OPTION, [brand('lozenge')]))
      const any = medicationChoices(of, NOTHING_CHOSEN)
      assertEquals(any.forms, [TABLET, LOZENGE])
      assertEquals([any.form, any.route, any.single_is_implied], [null, null, { form: true, route: false }])
      const lozenge = medicationChoices(of, { ...NOTHING_CHOSEN, form: 'Lozenge' })
      assertEquals([lozenge.strengths, lozenge.strength, lozenge.route, lozenge.dosage_units], [[per_unit(300)], per_unit(300), null, ['lozenge']])
      assertEquals(medicationChoices(of, { ...NOTHING_CHOSEN, form: 'Tablet' }).strengths, [per_unit(10)])
    })

    it('offers a strength of each tablet apart from the same of each mL, recording the one chosen', () => {
      const solution = { ...option(SOLUTION, ORAL, 10, 'mL'), per: PER_ML }
      const of = details(withRegisteredStrengths([solution], [tablet_brand('ten', mg(10))]))
      assertEquals(medicationChoices(of, NOTHING_CHOSEN).strengths, [per_unit(10), per_ml(10)])
      // Only the tablet comes in it, which no clinical drug is there to say
      assertEquals(recorded(of, { strength: strengthChoiceKey(per_unit(10)) }), medication({ form: concept(TABLET), doses: per_unit(10) }))
      assertEquals(recorded(of, { strength: strengthChoiceKey(per_ml(10)) }), medication({ snomed_concept: CLINICAL_DRUG('amoxicillin 10mg Solution') }))
    })

    it('takes a strength of an ingredient whose salt is not said as that of the salt SNOMED names, but not of its liposome', () => {
      const named = (name: string): ClinicalDrugOption => ({
        ...ONE_OPTION[0],
        ingredients: [{ ...ONE_OPTION[0].ingredients[0], strength_of: { name, category: 'substance' } }],
      })
      const salt = [named('Amoxicillin sodium')]
      assertEquals(withRegisteredStrengths(salt, [tablet_brand('ten', mg(10))]), salt)
      assertEquals(offered(withRegisteredStrengths([named('Amoxicillin liposome')], [tablet_brand('ten', mg(10))])).length, 2)
    })

    it('takes what is registered in a vial as injected, as the others are', () => {
      const vial = brand('vial', { form: 'vial', dosage_units: 'vial', doses: per_unit(1000) })
      const powder = medicationChoices(details(withRegisteredStrengths([option(POWDER, PARENTERAL, 250, 'vial')], [vial])), NOTHING_CHOSEN)
      assertEquals([powder.form, powder.route, powder.strengths], [POWDER, PARENTERAL, [per_unit(250), per_unit(1000)]])
      const oral_only = medicationChoices(details(withRegisteredStrengths(ONE_OPTION, [vial])), NOTHING_CHOSEN)
      assertEquals([oral_only.form, oral_only.route], [null, null])
    })

    describe('of a form that is not one SNOMED has', () => {
      const liquid = { ...option(SOLUTION, ORAL, 50, 'mL'), per: PER_ML }
      const drops = brand('drops', { form: 'drops', doses: per_ml(2.5), dosage_units: 'mL' })

      it('offers its strengths for the forms dosed in the same units, and for any route', () => {
        const options = withRegisteredStrengths([...SEVERAL_FORMS, liquid], [drops])
        assertEquals(offered(options, { form: 'Solution' }), [per_ml(2.5), per_ml(50)])
        assertEquals(offered(options, { form: 'Tablet' }), [per_unit(500), per_unit(875)])
        assertEquals(offered(options, { route: 'Parenteral' }), [per_unit(250), per_ml(2.5)])
      })

      it('implies no form or route, and records what the strength is per', () => {
        const of = details(withRegisteredStrengths(ONE_OPTION, [drops]))
        const strength = strengthChoiceKey(per_ml(2.5))
        const choices = medicationChoices(of, { ...NOTHING_CHOSEN, strength })
        assertEquals([choices.forms, choices.form, choices.route, choices.dosage_units], [[TABLET], null, null, ['mL']])
        assertEquals(choices.single_is_implied, { form: false, route: false })
        assertEquals(recorded(of, { strength }), medication({ doses: per_ml(2.5) }))
      })
    })

    it('adds nothing of a pack, which has no one strength', () => {
      assertEquals(withRegisteredStrengths(ONE_OPTION, [COMBI_PACK]), ONE_OPTION)
    })
  })

  describe('a pack', () => {
    const pack = details(SEVERAL_FORMS, COMBI_PACK)
    const schedule = (dose_description: string | null): TakingMedicationSchedule => ({
      dose_description,
      dosage: { value: 1, units: 'capsule' },
      frequency: 'od',
      duration: null,
      start: null,
    })
    const taken = (...schedules: TakingMedicationSchedule[]) => ({
      ...taking(medication({ medication_id: 'combi pack', doses: COMBI_PACK_DOSES_WITH_DETAIL })),
      schedules,
    })
    const dosesRecorded = (...schedules: TakingMedicationSchedule[]) => withoutImplied(taken(...schedules), pack).medication.doses

    it('records the strengths of each dose taken, once each and in the order they are taken', () => {
      const [of_125, of_80] = COMBI_PACK_DOSES.doses
      assertEquals(dosesRecorded(schedule('125 mg capsule'), schedule('80 mg capsule')), COMBI_PACK_DOSES)
      assertEquals(dosesRecorded(schedule('80 mg capsule'), schedule('125 mg capsule'), schedule('80 mg capsule')), {
        ...COMBI_PACK_DOSES,
        doses: [of_80, of_125],
      })
      assertEquals(dosesRecorded(schedule('80 mg capsule')), { ...COMBI_PACK_DOSES, doses: [of_80] })
    })

    it('records no strengths when it is not said which dose is taken', () => {
      assertEquals(dosesRecorded(), null)
    })

    it('is described the same as recorded as when it was entered', () => {
      const as_entered = taken(schedule('80 mg capsule'))
      const as_recorded = withoutImplied(as_entered, pack)
      assertEquals(medicationInFull(as_recorded.medication, pack), medicationInFull(as_entered.medication, pack))
      assertEquals(withoutImplied(as_recorded, pack), as_recorded)
    })

    it('has no strength of its own to choose', () => {
      const choices = medicationChoices(pack, NOTHING_CHOSEN)
      assertEquals([choices.strengths, choices.strength, choices.dosage_units], [[], null, ['capsule']])
      assertEquals(chosenOf(taken(schedule('80 mg capsule')), pack), NOTHING_CHOSEN)
    })
  })

  describe('dosageUnitsInEffect', () => {
    it('is the only units there are, whatever was chosen', () => {
      assertEquals(dosageUnitsInEffect(['tablet'], null), 'tablet')
      assertEquals(dosageUnitsInEffect(['tablet'], 'mL'), 'tablet')
    })

    it('is what was chosen of several, so long as it is still among them', () => {
      assertEquals(dosageUnitsInEffect(['g', 'mL'], null), null)
      assertEquals(dosageUnitsInEffect(['g', 'mL'], 'mL'), 'mL')
      assertEquals(dosageUnitsInEffect(['g', 'mL'], 'tablet'), null)
    })

    it('is what is preselected of several, until another of them is chosen', () => {
      assertEquals(dosageUnitsInEffect(['vial', 'mL'], null, 'vial'), 'vial')
      assertEquals(dosageUnitsInEffect(['vial', 'mL'], 'mL', 'vial'), 'mL')
      assertEquals(dosageUnitsInEffect(['ampule', 'mL'], 'vial', 'ampule'), 'ampule')
    })

    it('is null when the units are not known', () => {
      assertEquals(dosageUnitsInEffect([], 'mL'), null)
    })
  })

  describe('the strengths there are to choose', () => {
    const AMOXICLAV_SUSPENSION: MedicinalProductOption = {
      ...option(SUSPENSION, ORAL, 120, 'mL'),
      ingredients: [
        {
          snomed_concept_id: '2',
          name: 'Amoxicillin',
          category: 'substance',
          strength_of: { name: 'Amoxicillin', category: 'substance' },
          strength: { value: 120, units: 'mg' },
        },
        {
          snomed_concept_id: '4',
          name: 'Clavulanate potassium',
          category: 'substance',
          strength_of: { name: 'Clavulanic acid', category: 'substance' },
          strength: { value: 8.58, units: 'mg' },
        },
      ],
      per: PER_ML,
    }

    it('names each substance a strength is of with that strength, and what the strengths are per', () => {
      assertEquals(
        strengthsDisplay(medicationChoices(details([AMOXICLAV_SUSPENSION]), NOTHING_CHOSEN).strengths[0]),
        'Amoxicillin 120 mg + clavulanic acid 8.58 mg per mL',
      )
    })

    it('are grouped by what they are per, from the least to the most of each', () => {
      const suspension = (value: number) => ({ ...option(SUSPENSION, ORAL, value, 'mL'), per: PER_ML })
      const gram = option(POWDER, PARENTERAL, 1, 'vial')
      const grams = { ...gram, ingredients: [{ ...gram.ingredients[0], strength: { value: 1, units: 'g' } }] }
      const options = [suspension(100), grams, suspension(25), ...SEVERAL_FORMS]
      const groupsOf = (chosen: Chosen) =>
        medicationChoices(details(options), { ...NOTHING_CHOSEN, ...chosen }).strength_groups
          .map(({ label, strengths }) => [label, strengths.map(strengthsDisplay)])

      assertEquals(groupsOf({}), [
        ['Per vial, tablet or capsule', ['Amoxicillin 250 mg', 'Amoxicillin 500 mg', 'Amoxicillin 875 mg', 'Amoxicillin 1 g']],
        ['Per mL', ['Amoxicillin 25 mg/mL', 'Amoxicillin 100 mg/mL']],
      ])
      assertEquals(groupsOf({ form: 'Tablet' }), [['Per tablet', ['Amoxicillin 500 mg', 'Amoxicillin 875 mg']]])
    })

    it('gives a single ingredient per unit of presentation without a denominator', () => {
      assertEquals(strengthsDisplay(per_unit(875)), 'Amoxicillin 875 mg')
    })

    it('offers strengths that differ only in what they are the strength of, as conventional and liposomal amphotericin B do', () => {
      const amphotericin = (strength_of: string): ClinicalDrugOption => {
        const powder = option(POWDER, PARENTERAL, 50, 'vial')
        return {
          ...powder,
          clinical_drug: { ...powder.clinical_drug, name: `${strength_of} 50mg powder` },
          ingredients: [{ ...powder.ingredients[0], strength_of: { name: strength_of, category: 'substance' } }],
        }
      }
      const options = [amphotericin('Amphotericin B'), amphotericin('Amphotericin B liposome')]

      const choices = medicationChoices(details(options), NOTHING_CHOSEN)
      assertEquals(choices.strengths.map(strengthsDisplay), ['Amphotericin B 50 mg', 'Amphotericin B liposome 50 mg'])
      assertEquals(choices.strength, null, 'Neither is implied')

      const liposomal = medicationChoices(details(options), { ...NOTHING_CHOSEN, strength: strengthChoiceKey(choices.strengths[1]) })
      assertEquals(liposomal.strength?.strengths.map(({ ingredient }) => ingredient.name), ['Amphotericin B liposome'])
    })
  })

  describe('narrowed, then withoutImplied', () => {
    it('is the clinical drug when the choices leave one option, keeping what was entered until it is recorded', () => {
      const chosen = { form: 'Tablet', strength: strengthsKey([mg(875)]) }
      const snomed_concept = CLINICAL_DRUG('amoxicillin 875mg Tablet')
      assertEquals(
        entered(details(SEVERAL_FORMS), chosen),
        medication({ snomed_concept, form: concept(TABLET), route: concept(ORAL), doses: per_unit(875) }),
      )
      assertEquals(recorded(details(SEVERAL_FORMS), chosen), medication({ snomed_concept }))
    })

    it('is the clinical drug of a medicinal product that comes only one way, without anything chosen', () => {
      assertEquals(recorded(details(ONE_OPTION), {}), medication({ snomed_concept: CLINICAL_DRUG('amoxicillin 10mg Tablet') }))
    })

    it('is the medicinal product form when the options left share one, keeping the form it does not imply but not its route', () => {
      assertEquals(recorded(details(SEVERAL_FORMS), { form: 'Tablet' }), medication({ snomed_concept: ORAL_FORM, form: concept(TABLET) }))
    })

    it('keeps the strength a medicinal product form does not imply', () => {
      assertEquals(
        recorded(details(SEVERAL_FORMS), { route: 'Oral', strength: strengthsKey([mg(500)]) }),
        medication({ snomed_concept: ORAL_FORM, doses: per_unit(500) }),
        'Both a 500mg tablet and a 500mg capsule remain',
      )
    })

    it('is the medicinal product when the options left span several medicinal product forms', () => {
      assertEquals(recorded(details(SEVERAL_FORMS), {}), medication())
      assertEquals(
        recorded(details(SEVERAL_FORMS), { strength: strengthsKey([mg(250)]) }),
        medication({ doses: per_unit(250) }),
        'A 250mg capsule is oral and a 250mg powder parenteral',
      )
    })

    it('is the medicinal product picked, as entered, without options', () => {
      const as_entered = medication({ form: concept(TABLET) })
      assertEquals(narrowed(as_entered, details([])), as_entered)
      assertEquals(withoutImplied(taking(as_entered), details([])), taking(as_entered))
    })

    it('records what the strengths are per with them', () => {
      const liquids = [{ ...option(SUSPENSION, ORAL, 50, 'mL'), per: PER_ML }, { ...option(SOLUTION, ORAL, 50, 'mL'), per: PER_ML }]
      assertEquals(
        recorded(details([...SEVERAL_FORMS, ...liquids]), { route: 'Oral', strength: strengthChoiceKey(per_ml(50)) }),
        medication({ snomed_concept: ORAL_FORM, doses: per_ml(50) }),
        'Both a 50 mg/mL suspension and a 50 mg/mL solution remain',
      )
    })

    describe('for a dose form that is for several sites', () => {
      const DROPS = { name: 'Drops', category: 'basic dose form' as const }
      const OCULAR = { name: 'Ocular', category: 'intended site' as const }
      const OTIC = { name: 'Otic', category: 'intended site' as const }
      const ear_and_eye_drops = { ...option(DROPS, OCULAR, 1, 'drop'), routes: [OCULAR, OTIC] }

      it('keeps the site chosen', () => {
        const ear_and_eye = details([ear_and_eye_drops])
        const snomed_concept = CLINICAL_DRUG('amoxicillin 1mg Drops')
        const for_the_eye = narrowed(medication({ route: concept(OCULAR) }), ear_and_eye)
        assertEquals(for_the_eye, medication({ snomed_concept, route: concept(OCULAR) }))
        assertEquals(withoutImplied(taking(for_the_eye), ear_and_eye).medication, for_the_eye)
      })

      it('asks which of its sites, though it comes no other way', () => {
        const choices = medicationChoices(details([ear_and_eye_drops]), NOTHING_CHOSEN)
        assertEquals([choices.routes, choices.route], [[OCULAR, OTIC], null])
      })

      it('is not offered for a site it is not for', () => {
        const strengthsBy = (route: string) => medicationChoices(details([...SEVERAL_FORMS, ear_and_eye_drops]), { ...NOTHING_CHOSEN, route }).strengths
        assertEquals(strengthsBy('Otic'), [per_unit(1)])
        assertEquals(strengthsBy('Parenteral'), [per_unit(250)])
        assertEquals(matching([ear_and_eye_drops], { form: null, route: ORAL, doses: null }), [])
      })
    })

    it('is the clinical drug a brand is, even one of another product', () => {
      const other_drug = option(SOLUTION, PARENTERAL, 20, 'mL')
      const other_brand = brand('other brand', { clinical_drug_id: other_drug.clinical_drug.snomed_concept_id })
      const with_brand = detailsWithBrand(SEVERAL_FORMS, other_brand, [other_drug])
      assertEquals(with_brand, { options: [other_drug], brand: other_brand })
      assertEquals(recorded(with_brand, {}), medication({ snomed_concept: CLINICAL_DRUG('amoxicillin 20mg Solution'), medication_id: 'other brand' }))

      const own_brand = brand('tablet brand', { clinical_drug_id: 'amoxicillin 875mg Tablet' })
      assertEquals(detailsWithBrand(SEVERAL_FORMS, own_brand, [other_drug]), details(SEVERAL_FORMS, own_brand))
      assertEquals(detailsWithBrand(SEVERAL_FORMS, null, [other_drug]), details(SEVERAL_FORMS))
    })

    it('is the clinical drug a brand is, which says everything else', () => {
      const tablet_brand = brand('tablet brand', { clinical_drug_id: 'amoxicillin 875mg Tablet' })
      const expected = medication({ snomed_concept: CLINICAL_DRUG('amoxicillin 875mg Tablet'), medication_id: 'tablet brand' })
      assertEquals(recorded(details(SEVERAL_FORMS, tablet_brand), {}), expected)
      assertEquals(recorded(details(SEVERAL_FORMS, tablet_brand), { form: 'Powder' }), expected)
    })

    describe('of a brand not known to be a clinical drug', () => {
      it('remains the medicinal product, though that comes only one way, with the strengths it is registered in', () => {
        assertEquals(recorded(details(ONE_OPTION, brand('lozenge')), {}), medication({ medication_id: 'lozenge', doses: per_unit(300) }))
        const liquid = brand('liquid', { form: 'liquid', doses: per_ml(300), dosage_units: 'mL' })
        assertEquals(recorded(details(ONE_OPTION, liquid), {}), medication({ medication_id: 'liquid', doses: per_ml(300) }))
      })

      it('keeps the route chosen, which is not registered', () => {
        assertEquals(
          recorded(details(ONE_OPTION, brand('lozenge')), { route: 'Oral' }),
          medication({ medication_id: 'lozenge', route: concept(ORAL), doses: per_unit(300) }),
        )
      })

      it('drops a strength and form chosen before it, for those it is registered in', () => {
        const lozenge = details(SEVERAL_FORMS, brand('lozenge'))
        const chosen_before = medication({ medication_id: 'lozenge', form: concept(TABLET), doses: per_ml(500) })
        const as_registered = medication({ medication_id: 'lozenge', doses: per_unit(300) })
        assertEquals(withoutImplied(taking(chosen_before), lozenge).medication, as_registered)
        assertEquals(medicationInFull(as_registered, lozenge), medicationInFull(chosen_before, lozenge))
      })
    })
  })

  describe('chosenOf', () => {
    it('chooses again what makes a medication what it is, as entered or as recorded', () => {
      const of = details(SEVERAL_FORMS)
      for (
        const [chosen, expected] of [
          [{}, {}],
          [{ form: 'Capsule' }, { form: 'Capsule', route: 'Oral' }],
          [{ form: 'Powder' }, { form: 'Powder', route: 'Parenteral', strength: strengthsKey([mg(250)]) }],
          [{ form: 'Tablet', strength: strengthsKey([mg(875)]) }, { form: 'Tablet', route: 'Oral', strength: strengthsKey([mg(875)]) }],
        ]
      ) {
        for (const chosen_medication of [entered(of, chosen), recorded(of, chosen)]) {
          const chosen_again = chosenOf(taking(chosen_medication), of)
          assertEquals(chosen_again, { ...NOTHING_CHOSEN, ...expected })
          assertEquals(entered(of, expected), entered(of, chosen))
        }
      }
    })

    it('chooses nothing a brand says, so that others can be chosen instead', () => {
      const tablet_brand = details(SEVERAL_FORMS, brand('tablet brand', { clinical_drug_id: 'amoxicillin 875mg Tablet' }))
      assertEquals(chosenOf(taking(entered(tablet_brand, {})), tablet_brand), NOTHING_CHOSEN)
      const lozenge = details(SEVERAL_FORMS, brand('lozenge'))
      assertEquals(chosenOf(taking(entered(lozenge, { route: 'Oral' })), lozenge), { ...NOTHING_CHOSEN, route: 'Oral' })
    })
  })

  describe('dosageUnitsFor', () => {
    it('are those of what the medication may still be', () => {
      assertEquals(dosageUnitsFor(medication(), details(SEVERAL_FORMS)), ['tablet', 'capsule', 'vial'])
      assertEquals(dosageUnitsFor(medication({ snomed_concept: ORAL_FORM }), details(SEVERAL_FORMS)), ['tablet', 'capsule'])
      assertEquals(dosageUnitsFor(medication({ form: concept(POWDER) }), details(SEVERAL_FORMS)), ['vial'])
      assertEquals(dosageUnitsFor(medication(), details([])), ['dose'])
    })

    it("are its clinical drug's for a brand known to be one, else those it is registered in or any its product is dosed in", () => {
      const units = (of: MedicinalProductBrand) => dosageUnitsFor(medication(), details(SEVERAL_FORMS, of))
      assertEquals(units(brand('tablet brand', { clinical_drug_id: 'amoxicillin 875mg Tablet' })), ['tablet'])
      assertEquals(units(brand('lozenge')), ['lozenge'])
      assertEquals(units(brand('per hour', { dosage_units: null })), ['tablet', 'capsule', 'vial'])
    })

    it("are a brand's container or mL when the volume it holds is known, whatever its strengths are per", () => {
      const container = { units: 'vial', volume: { value: 5, units: 'mL' } }
      const per_ml = option(SOLUTION, PARENTERAL, 20, 'mL')
      const per_vial = option(POWDER, PARENTERAL, 1000, 'vial')
      const offered = (of: MedicinalProductDetails) => [dosageUnitsFor(medication(), of), medicationChoices(of, NOTHING_CHOSEN).dosage_units]
      const both = [['vial', 'mL'], ['vial', 'mL']]
      for (const clinical_drug of [per_ml, per_vial]) {
        const { snomed_concept_id } = clinical_drug.clinical_drug
        assertEquals(offered(details([clinical_drug], brand('matched', { clinical_drug_id: snomed_concept_id, container }))), both)
      }
      for (const dosage_units of ['mL', 'vial']) {
        assertEquals(offered(details([per_ml], brand('unmatched', { dosage_units, container }))), both)
      }
      assertEquals(offered(details([per_vial], brand('of unknown volume', { dosage_units: 'vial' }))), [['vial'], ['vial']])
    })
  })

  describe('enteredSchedule', () => {
    const BLANK: EnteredSchedule = {
      dose_description: null,
      dosage: '',
      dosage_units: 'tablet',
      frequency: '',
      frequency_every: '',
      frequency_every_units: 'hour',
      start: '',
      end: '',
    }

    it('is null when nothing was entered', () => {
      assertEquals(enteredSchedule(BLANK), null)
    })

    it('gives only what was entered', () => {
      assertEquals(enteredSchedule({ ...BLANK, dosage: '0.5', start: '2026-11-01' }), {
        dose_description: null,
        dosage: { value: 0.5, units: 'tablet' },
        frequency: null,
        duration: null,
        start: '2026-11-01',
      })
    })

    it('is something when only which dose of a pack was', () => {
      assertEquals(enteredSchedule({ ...BLANK, dose_description: 'Pink tablet' }), {
        dose_description: 'Pink tablet',
        dosage: null,
        frequency: null,
        duration: null,
        start: null,
      })
    })

    it('takes the duration from the start to the end', () => {
      assertEquals(enteredSchedule({ ...BLANK, start: '2026-11-01', end: '2026-11-05' }), {
        dose_description: null,
        dosage: null,
        frequency: null,
        duration: { value: 5, units: 'day' },
        start: '2026-11-01',
      })
    })

    it('has no duration when it is taken indefinitely, or the end is not on or after the start', () => {
      for (const end of ['', '2026-10-31']) {
        assertEquals(enteredSchedule({ ...BLANK, dosage: '2', dosage_units: 'oral drop', start: '2026-11-01', end }), {
          dose_description: null,
          dosage: { value: 2, units: 'oral drop' },
          frequency: null,
          duration: null,
          start: '2026-11-01',
        })
      }
      assertEquals(enteredSchedule({ ...BLANK, end: '2026-11-05' }), null)
    })

    it('takes a custom frequency as every so many of its units', () => {
      assertEquals(enteredSchedule({ ...BLANK, frequency: CUSTOM_FREQUENCY, frequency_every: '8', frequency_every_units: 'hour' }), {
        dose_description: null,
        dosage: null,
        frequency: { every: { value: 8, units: 'hour' } },
        duration: null,
        start: null,
      })
    })

    it('ignores a custom frequency that is not a positive whole number, and how often unless the frequency is custom', () => {
      for (const frequency_every of ['', '0', '1.5', 'x']) {
        assertEquals(enteredSchedule({ ...BLANK, frequency: CUSTOM_FREQUENCY, frequency_every }), null)
      }
      assertEquals(enteredSchedule({ ...BLANK, frequency: 'bd', frequency_every: '8' })?.frequency, 'bd')
      assertEquals(enteredSchedule({ ...BLANK, frequency_every: '8' }), null)
    })

    it('is entered again as it was', () => {
      const schedules: Partial<EnteredSchedule>[] = [
        { dosage: '0.5', frequency: 'bd' },
        { dosage: '2.5', dosage_units: 'mL', frequency: CUSTOM_FREQUENCY, frequency_every: '3', frequency_every_units: 'day' },
        { start: '2026-11-01' },
        { dose_description: 'Pink tablet', dosage: '1' },
        { frequency: 'od', start: '2026-11-01', end: '2026-11-07' },
      ]
      for (const entered_as of schedules) {
        const schedule = enteredSchedule({ ...BLANK, ...entered_as })!
        assertEquals(enteredSchedule(asEntered(schedule)), schedule)
        assertMatches(asEntered(schedule), entered_as)
      }
    })

    it('is written into a taking_medication s-expression', () => {
      const schedule = enteredSchedule({ ...BLANK, dosage: '1', frequency: 'od', start: '2026-11-01', end: '2026-11-05' })!
      const taking_tablets = { ...taking(recorded(details(SEVERAL_FORMS), { form: 'Tablet' })), schedules: [schedule] }
      const s_expression = inverseSExpression(taking_tablets)
      assertEquals(
        s_expression,
        `(taking_medication (medication (snomed_concept "${ORAL_AMOXICILLIN}" "medicinal product form") (form (snomed_concept "Tablet" "basic dose form"))) ` +
          `(schedule (dosage 1 "tablet") (frequency od) (duration 5 "day") (start "2026-11-01")))`,
      )
      assertEquals(parseExpressionExpectingAtom(s_expression, 'taking_medication'), taking_tablets)
    })
  })
})
