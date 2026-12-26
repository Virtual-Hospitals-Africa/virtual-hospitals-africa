import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type { MedicinalProductOption } from '../../types.ts'
import type { Lang, MedicationStrength } from '../../shared/s_expression_schemas.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { parseExpressionExpectingAtom } from '../../shared/s_expression.ts'
import {
  brandsMatching,
  CUSTOM_FREQUENCY,
  dosageUnitsInEffect,
  durationBetween,
  enteredSchedule,
  medicationChoices,
  mostSpecificMedication,
  optionsOfBrand,
  strengthDisplay,
  strengthsKey,
  withImplied,
} from '../../shared/medication_options.ts'

const TABLET = { name: 'Tablet', category: 'basic dose form' as const }
const CAPSULE = { name: 'Capsule', category: 'basic dose form' as const }
const POWDER = { name: 'Powder', category: 'basic dose form' as const }
const SUSPENSION = { name: 'Suspension', category: 'basic dose form' as const }
const SOLUTION = { name: 'Solution', category: 'basic dose form' as const }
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

function option(
  form: MedicinalProductOption['form'],
  route: MedicinalProductOption['route'],
  strength: number,
  dosage_units: string,
): MedicinalProductOption {
  const medicinal_product_form = route === PARENTERAL ? PARENTERAL_AMOXICILLIN : ORAL_AMOXICILLIN
  return {
    clinical_drug: { snomed_concept_id: '1', name: `amoxicillin ${strength}mg ${form?.name}`, category: 'clinical drug' },
    medicinal_product_form: { snomed_concept_id: '3', name: medicinal_product_form, category: 'medicinal product form' },
    form,
    route,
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
    strengths: null,
    per: null,
    medication_id: null,
    ...overrides,
  }
}

// What the panel passes: whatever is in effect after the health worker's choices
function mostSpecific(options: MedicinalProductOption[], chosen: { form?: string; strength?: string; route?: string }, medication_id: string | null = null) {
  const choices = medicationChoices(options, { ...NOTHING_CHOSEN, ...chosen })
  return mostSpecificMedication(options, {
    medicinal_product_name: AMOXICILLIN,
    medication_id,
    form: choices.form,
    route: choices.route,
    strengths: choices.strength,
  })
}

describe('shared/medication_options.ts', () => {
  describe('brands', () => {
    const with_id = (id: string, of: MedicinalProductOption) => ({ ...of, clinical_drug: { ...of.clinical_drug, snomed_concept_id: id } })
    const tablet = with_id('tablet', option(TABLET, ORAL, 500, 'tablet'))
    const capsule = with_id('capsule', option(CAPSULE, ORAL, 250, 'capsule'))
    const options = [tablet, capsule]
    const brand = (medication_id: string, clinical_drug_id: string | null) => ({
      medication_id,
      name: medication_id,
      detail: '',
      strength_stated: false,
      clinical_drug_id,
    })
    const tablet_brand = brand('tablet brand', 'tablet')
    const capsule_brand = brand('capsule brand', 'capsule')
    const imprecise_brand = brand('imprecise brand', null)
    const unrelated_brand = brand('unrelated brand', 'not among the options')
    const brands = [tablet_brand, capsule_brand, imprecise_brand, unrelated_brand]

    it('offers every brand until something is chosen', () => {
      assertEquals(brandsMatching(brands, options, { form: null, route: null, strengths: null }), brands)
      assertEquals(brandsMatching(brands, [], { form: null, route: null, strengths: null }), brands)
    })

    it('offers the brands of the form and strength chosen, and those not known to be of another', () => {
      assertEquals(brandsMatching(brands, options, { form: CAPSULE, route: ORAL, strengths: null }), [capsule_brand, imprecise_brand, unrelated_brand])
      assertEquals(brandsMatching(brands, options, { form: null, route: null, strengths: [mg(500)] }), [tablet_brand, imprecise_brand, unrelated_brand])
    })

    it('leaves only the clinical drug a brand is, when it is known', () => {
      assertEquals(optionsOfBrand(options, tablet_brand), [tablet])
      assertEquals(optionsOfBrand(options, imprecise_brand), options)
      assertEquals(optionsOfBrand(options, unrelated_brand), options)
      assertEquals(optionsOfBrand(options, null), options)
    })
  })

  describe('medicationChoices', () => {
    it('implies everything when the medicinal product comes only one way', () => {
      assertEquals(medicationChoices(ONE_OPTION, NOTHING_CHOSEN), {
        forms: [TABLET],
        strengths: [[mg(10)]],
        routes: [ORAL],
        form: TABLET,
        strength: [mg(10)],
        route: ORAL,
        dosage_units: ['tablet'],
      })
    })

    it('offers every form, strength and route when nothing is chosen, with nothing in effect', () => {
      const choices = medicationChoices(SEVERAL_FORMS, NOTHING_CHOSEN)
      assertEquals(choices.forms, [TABLET, CAPSULE, POWDER])
      assertEquals(choices.strengths.map(([strength]) => strength.value), [500, 875, 250])
      assertEquals(choices.routes, [ORAL, PARENTERAL])
      assertEquals([choices.form, choices.strength, choices.route], [null, null, null])
      assertEquals(choices.dosage_units, ['tablet', 'capsule', 'vial'])
    })

    it('offers each of the units a single form may be dosed in, as a cream is in g or mL', () => {
      const CREAM = { name: 'Cream', category: 'basic dose form' as const }
      const CUTANEOUS = { name: 'Cutaneous', category: 'intended site' as const }
      const creams = [option(CREAM, CUTANEOUS, 10, 'g'), option(CREAM, CUTANEOUS, 25, 'mL')]
      assertEquals(medicationChoices(creams, NOTHING_CHOSEN).dosage_units, ['g', 'mL'])
      assertEquals(medicationChoices(creams, { ...NOTHING_CHOSEN, strength: strengthsKey([mg(25)]) }).dosage_units, ['mL'])
    })

    it('narrows the strengths and route to those of the chosen form', () => {
      const choices = medicationChoices(SEVERAL_FORMS, { ...NOTHING_CHOSEN, form: 'Tablet' })
      assertEquals(choices.form, TABLET)
      assertEquals(choices.strengths.map(([strength]) => strength.value), [500, 875])
      assertEquals(choices.routes, [ORAL])
      assertEquals(choices.route, ORAL, 'A tablet is only taken orally, so the route is implied')
      assertEquals(choices.dosage_units, ['tablet'])
    })

    it('implies the strength and route of a form that comes in one strength', () => {
      const choices = medicationChoices(SEVERAL_FORMS, { ...NOTHING_CHOSEN, form: 'Powder' })
      assertEquals(choices.strength, [mg(250)])
      assertEquals(choices.route, PARENTERAL)
      assertEquals(choices.dosage_units, ['vial'])
    })

    it('narrows the strengths to those of the chosen route', () => {
      const parenteral = medicationChoices(SEVERAL_FORMS, { ...NOTHING_CHOSEN, route: 'Parenteral' })
      assertEquals(parenteral.strength, [mg(250)], 'Amoxicillin is only injected at 250mg, so the strength is implied')
      assertEquals(parenteral.dosage_units, ['vial'])

      const oral = medicationChoices(SEVERAL_FORMS, { ...NOTHING_CHOSEN, route: 'Oral' })
      assertEquals(oral.strengths.map(([strength]) => strength.value), [500, 875, 250])
      assertEquals(oral.strength, null)
    })

    it('ignores a chosen strength the chosen form does not come in', () => {
      const choices = medicationChoices(SEVERAL_FORMS, { form: 'Tablet', strength: strengthsKey([mg(250)]), route: null })
      assertEquals(choices.strength, null)
    })

    it('has nothing to offer or imply without options, and counts in doses', () => {
      assertEquals(medicationChoices([], NOTHING_CHOSEN), {
        forms: [],
        strengths: [],
        routes: [],
        form: null,
        strength: null,
        route: null,
        dosage_units: ['dose'],
      })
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

    it('is null when the units are not known', () => {
      assertEquals(dosageUnitsInEffect([], 'mL'), null)
    })
  })

  describe('strengthDisplay', () => {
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
        strengthDisplay([AMOXICLAV_SUSPENSION], [mg(120), {
          value: 8.58,
          units: 'mg',
          ingredient: { atom: 'snomed_concept', name: 'Clavulanic acid', category: 'substance' },
        }]),
        'Amoxicillin 120 mg + clavulanic acid 8.58 mg per mL',
      )
    })

    it('gives a single ingredient per unit of presentation without a denominator', () => {
      assertEquals(strengthDisplay(SEVERAL_FORMS, [mg(875)]), 'Amoxicillin 875 mg')
    })

    it('offers strengths that differ only in what they are the strength of, as conventional and liposomal amphotericin B do', () => {
      const amphotericin = (strength_of: string): MedicinalProductOption => {
        const powder = option(POWDER, PARENTERAL, 50, 'vial')
        return {
          ...powder,
          clinical_drug: { ...powder.clinical_drug, name: `${strength_of} 50mg powder` },
          ingredients: [{ ...powder.ingredients[0], strength_of: { name: strength_of, category: 'substance' } }],
        }
      }
      const options = [amphotericin('Amphotericin B'), amphotericin('Amphotericin B liposome')]

      const choices = medicationChoices(options, NOTHING_CHOSEN)
      assertEquals(choices.strengths.map((strengths) => strengthDisplay(options, strengths)), ['Amphotericin B 50 mg', 'Amphotericin B liposome 50 mg'])
      assertEquals(choices.strength, null, 'Neither is implied')

      const liposomal = medicationChoices(options, { ...NOTHING_CHOSEN, strength: strengthsKey(choices.strengths[1]) })
      assertEquals(liposomal.strength?.map(({ ingredient }) => ingredient.name), ['Amphotericin B liposome'])
    })
  })

  describe('mostSpecificMedication', () => {
    it('is the clinical drug when the choices leave one option, which says everything else', () => {
      assertEquals(
        mostSpecific(SEVERAL_FORMS, { form: 'Tablet', strength: strengthsKey([mg(875)]) }),
        medication({ snomed_concept: { atom: 'snomed_concept', name: 'amoxicillin 875mg Tablet', category: 'clinical drug' } }),
      )
    })

    it('is the clinical drug of a medicinal product that comes only one way, without anything chosen', () => {
      assertEquals(
        mostSpecific(ONE_OPTION, {}),
        medication({ snomed_concept: { atom: 'snomed_concept', name: 'amoxicillin 10mg Tablet', category: 'clinical drug' } }),
      )
    })

    it('is the medicinal product form when the options left share one, keeping the form it does not imply but not its route', () => {
      assertEquals(
        mostSpecific(SEVERAL_FORMS, { form: 'Tablet' }),
        medication({
          snomed_concept: { atom: 'snomed_concept', name: ORAL_AMOXICILLIN, category: 'medicinal product form' },
          form: concept(TABLET),
        }),
      )
    })

    it('keeps the strength a medicinal product form does not imply', () => {
      assertEquals(
        mostSpecific(SEVERAL_FORMS, { route: 'Oral', strength: strengthsKey([mg(500)]) }),
        medication({
          snomed_concept: { atom: 'snomed_concept', name: ORAL_AMOXICILLIN, category: 'medicinal product form' },
          strengths: [mg(500)],
        }),
        'Both a 500mg tablet and a 500mg capsule remain',
      )
    })

    it('is the medicinal product when the options left span several medicinal product forms', () => {
      assertEquals(mostSpecific(SEVERAL_FORMS, {}), medication())
      assertEquals(
        mostSpecific(SEVERAL_FORMS, { strength: strengthsKey([mg(250)]) }),
        medication({ strengths: [mg(250)] }),
        'A 250mg capsule is oral and a 250mg powder parenteral',
      )
    })

    it('is the medicinal product picked, as entered, without options', () => {
      const without_options = mostSpecificMedication([], {
        medicinal_product_name: AMOXICILLIN,
        medication_id: null,
        form: TABLET,
        route: null,
        strengths: null,
      })
      assertEquals(without_options, medication({ form: concept(TABLET) }))
    })

    it('records what the strengths are per with them', () => {
      const liquids = [{ ...option(SUSPENSION, ORAL, 50, 'mL'), per: PER_ML }, { ...option(SOLUTION, ORAL, 50, 'mL'), per: PER_ML }]
      assertEquals(
        mostSpecific([...SEVERAL_FORMS, ...liquids], { route: 'Oral', strength: strengthsKey([mg(50)]) }),
        medication({
          snomed_concept: { atom: 'snomed_concept', name: ORAL_AMOXICILLIN, category: 'medicinal product form' },
          strengths: [mg(50)],
          per: PER_ML,
        }),
        'Both a 50 mg/mL suspension and a 50 mg/mL solution remain',
      )
    })

    it('keeps the brand picked', () => {
      const brand_id = '0b9e4f0e-6b1f-4f63-9a43-2f6b0d1c5e11'
      assertEquals(mostSpecific(SEVERAL_FORMS, { form: 'Powder' }, brand_id).medication_id, brand_id)
    })
  })

  describe('withImplied', () => {
    it('describes a clinical drug in full, as the medicinal product', () => {
      const recorded = mostSpecific(SEVERAL_FORMS, { form: 'Tablet', strength: strengthsKey([mg(875)]) })
      assertEquals(
        withImplied(recorded, SEVERAL_FORMS, AMOXICILLIN),
        medication({ form: concept(TABLET), route: concept(ORAL), strengths: [mg(875)] }),
      )
    })

    it('fills in the route a medicinal product form implies', () => {
      const recorded = mostSpecific(SEVERAL_FORMS, { form: 'Tablet' })
      assertEquals(
        withImplied(recorded, SEVERAL_FORMS, AMOXICILLIN),
        medication({ form: concept(TABLET), route: concept(ORAL) }),
      )
    })

    it('fills in what the recorded form implies of a medicinal product', () => {
      const recorded = medication({ form: concept(POWDER) })
      assertEquals(
        withImplied(recorded, SEVERAL_FORMS, AMOXICILLIN),
        medication({ form: concept(POWDER), route: concept(PARENTERAL), strengths: [mg(250)] }),
      )
    })

    it('fills in what the strengths are per', () => {
      const suspension = { ...option(SUSPENSION, ORAL, 50, 'mL'), per: PER_ML }
      assertEquals(
        withImplied(medication({ form: concept(SUSPENSION) }), [...SEVERAL_FORMS, suspension], AMOXICILLIN),
        medication({ form: concept(SUSPENSION), route: concept(ORAL), strengths: [mg(50)], per: PER_ML }),
      )
    })

    it('leaves a medication as recorded when its options are not known', () => {
      const recorded = medication({ snomed_concept: { atom: 'snomed_concept', name: 'amoxicillin 875mg Tablet', category: 'clinical drug' } })
      assertEquals(withImplied(recorded, [], AMOXICILLIN), recorded)
    })
  })

  describe('enteredSchedule', () => {
    const BLANK = {
      dosage: '',
      dosage_units: 'tablet',
      frequency: '',
      frequency_every: '',
      frequency_every_units: 'hour' as const,
      start: '',
      end: '',
    }

    it('is null when nothing was entered', () => {
      assertEquals(enteredSchedule(BLANK), null)
    })

    it('gives only what was entered', () => {
      assertEquals(enteredSchedule({ ...BLANK, dosage: '0.5', start: '2026-11-01' }), {
        dosage: { value: 0.5, units: 'tablet' },
        frequency: null,
        duration: null,
        start: '2026-11-01',
      })
    })

    it('takes the duration from the start to the end', () => {
      assertEquals(enteredSchedule({ ...BLANK, start: '2026-11-01', end: '2026-11-05' }), {
        dosage: null,
        frequency: null,
        duration: { value: 5, units: 'day' },
        start: '2026-11-01',
      })
    })

    it('has no duration when it is taken indefinitely, or the end is not on or after the start', () => {
      for (const end of ['', '2026-10-31']) {
        assertEquals(enteredSchedule({ ...BLANK, dosage: '2', dosage_units: 'oral drop', start: '2026-11-01', end }), {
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

    it('is written into a taking_medication s-expression', () => {
      const schedule = enteredSchedule({ ...BLANK, dosage: '1', frequency: 'od', start: '2026-11-01', end: '2026-11-05' })!
      const taking: Lang['taking_medication'] = {
        atom: 'taking_medication',
        medication: mostSpecific(SEVERAL_FORMS, { form: 'Tablet' }),
        taken_for: null,
        schedules: [schedule],
        notes: null,
      }
      const s_expression = inverseSExpression(taking)
      assertEquals(
        s_expression,
        `(taking_medication (medication (snomed_concept "${ORAL_AMOXICILLIN}" "medicinal product form") (form (snomed_concept "Tablet" "basic dose form"))) ` +
          `(schedule (dosage 1 "tablet") (frequency od) (duration 5 "day") (start "2026-11-01")))`,
      )
      assertEquals(parseExpressionExpectingAtom(s_expression, 'taking_medication'), taking)
    })
  })

  describe('durationBetween', () => {
    it('includes both the start and the end', () => {
      assertEquals(durationBetween('2026-12-01', '2026-12-01'), { value: 1, units: 'day' })
      assertEquals(durationBetween('2026-12-01', '2026-12-10'), { value: 10, units: 'day' })
    })

    it('is in the largest units it is a whole number of', () => {
      assertEquals(durationBetween('2026-12-01', '2026-12-07'), { value: 1, units: 'week' })
      assertEquals(durationBetween('2026-12-01', '2026-12-28'), { value: 4, units: 'week' })
      assertEquals(durationBetween('2026-01-15', '2026-04-14'), { value: 3, units: 'month' })
      assertEquals(durationBetween('2026-01-01', '2026-01-31'), { value: 1, units: 'month' })
      assertEquals(durationBetween('2026-02-01', '2026-02-28'), { value: 1, units: 'month' })
      assertEquals(durationBetween('2025-03-01', '2027-02-28'), { value: 2, units: 'year' })
      assertEquals(durationBetween('2026-01-15', '2027-04-14'), { value: 15, units: 'month' })
    })

    it('counts days across a change of month or year', () => {
      assertEquals(durationBetween('2026-12-30', '2027-01-02'), { value: 4, units: 'day' })
    })

    it('is null unless both are dates and the end is on or after the start', () => {
      assertEquals(durationBetween('2026-12-02', '2026-12-01'), null)
      assertEquals(durationBetween('', '2026-12-01'), null)
      assertEquals(durationBetween('2026-12-01', ''), null)
    })
  })
})
