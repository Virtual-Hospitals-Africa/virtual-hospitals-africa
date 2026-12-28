import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type { ClinicalDrugOption, MedicinalProductBrand, MultiScheduleDose, SingleScheduleDose } from '../../types.ts'
import type { Lang, MedicationPer, MedicationStrength } from '../../shared/s_expression_schemas.ts'
import { medicationInFull } from '../../shared/medication_in_full.ts'
import { medicationLines, packDoseDisplay } from '../../shared/medications.ts'

function concept<Category extends Lang['snomed_concept']['category']>(name: string, category: Category) {
  return { atom: 'snomed_concept' as const, name, category }
}

function medication(
  snomed_concept: Lang['medication']['snomed_concept'],
  recorded: Partial<Pick<Lang['medication'], 'form' | 'route' | 'doses'>> = {},
): Lang['medication'] {
  return { atom: 'medication', snomed_concept, form: null, route: null, doses: null, medication_id: null, ...recorded }
}

function single(strengths: MedicationStrength[], per: MedicationPer = null): SingleScheduleDose {
  return { type: 'single', strengths, per }
}

function strength(name: string, value: number, units = 'mg') {
  return { value, units, ingredient: concept(name, 'substance') }
}

// A clinical drug as an option, of ingredients each as its name, value and units
function option(
  { name, product_form = null, dose_form, form, routes = ['Oral'], ingredients, per = null }: {
    name: string
    product_form?: string | null
    dose_form: string
    form: string
    routes?: string[]
    ingredients: [string, number, string?][]
    per?: MedicationPer
  },
): ClinicalDrugOption {
  return {
    clinical_drug: { snomed_concept_id: name, name, category: 'clinical drug' },
    medicinal_product_form: product_form ? { snomed_concept_id: product_form, name: product_form, category: 'medicinal product form' } : null,
    manufactured_dose_form: { name: dose_form, category: 'dose form' },
    form: { name: form, category: 'basic dose form' },
    routes: routes.map((name) => ({ name, category: 'intended site' })),
    ingredients: ingredients.map(([name, value, units = 'mg']) => ({
      snomed_concept_id: name,
      name,
      category: 'substance',
      strength_of: { name, category: 'substance' },
      strength: { value, units },
    })),
    dosage_units: form.toLowerCase(),
    per,
  }
}

const PER_ML = { type: 'amount', amount: { value: 1, units: 'mL' } } as const
const AMOXICILLIN = concept('Product containing only amoxicillin', 'medicinal product')
const ORAL_AMOXICILLIN = concept('Product containing only amoxicillin in oral dose form', 'medicinal product form')

const SUSPENSION = option({
  name: 'Product containing precisely amoxicillin 25 milligram/1 milliliter conventional release oral suspension',
  product_form: ORAL_AMOXICILLIN.name,
  dose_form: 'Conventional release oral suspension',
  form: 'Suspension',
  ingredients: [['Amoxicillin', 25]],
  per: PER_ML,
})
const TABLET = option({
  name: 'Product containing precisely amoxicillin 500 milligram/1 each conventional release oral tablet',
  product_form: ORAL_AMOXICILLIN.name,
  dose_form: 'Conventional release oral tablet',
  form: 'Tablet',
  ingredients: [['Amoxicillin', 500]],
})
const TABLET_875 = option({
  name: 'Product containing precisely amoxicillin 875 milligram/1 each conventional release oral tablet',
  product_form: ORAL_AMOXICILLIN.name,
  dose_form: 'Conventional release oral tablet',
  form: 'Tablet',
  ingredients: [['Amoxicillin', 875]],
})
const DISPERSIBLE = option({
  name: 'Product containing precisely amoxicillin 500 milligram/1 each tablet for conventional release oral suspension',
  product_form: ORAL_AMOXICILLIN.name,
  dose_form: 'Tablet for oral suspension',
  form: 'Tablet',
  ingredients: [['Amoxicillin', 500]],
})

function brand(registered: Partial<MedicinalProductBrand>): MedicinalProductBrand {
  return {
    medication_id: '0b9e4f0e-6b1f-4f63-9a43-2f6b0d1c5e11',
    name: 'AMOXIL',
    detail: '',
    clinical_drug_id: null,
    form: 'lozenge',
    doses: single([strength('Amoxicillin', 300)]),
    dosage_units: 'lozenge',
    container: null,
    ...registered,
  }
}

describe('shared/medication_in_full.ts', () => {
  it('describes a clinical drug: its strength, what it is per, and its dose form', () => {
    assertEquals(medicationInFull(medication(concept(SUSPENSION.clinical_drug.name, 'clinical drug')), { options: [SUSPENSION], brand: null }), {
      ingredients: ['Amoxicillin'],
      doses: single([strength('Amoxicillin', 25)], PER_ML),
      form: 'Conventional release oral suspension',
      basic_dose_form: 'Suspension',
      intended_site: 'Oral',
      brand: null,
    })
  })

  it('names the ingredients, with their strengths, in the order the product does', () => {
    const name = 'Product containing precisely artemether 20 milligram and lumefantrine 120 milligram/1 each conventional release oral tablet'
    const tablet = option({ name, dose_form: 'Conventional release oral tablet', form: 'Tablet', ingredients: [['Lumefantrine', 120], ['Artemether', 20]] })
    const in_full = medicationInFull(medication(concept(name, 'clinical drug')), { options: [tablet], brand: null })
    assertEquals(in_full.ingredients, ['Artemether', 'Lumefantrine'])
    assertEquals(in_full.doses, single([strength('Artemether', 20), strength('Lumefantrine', 120)]))

    const medicinal_product = concept('Product containing only artemether and lumefantrine', 'medicinal product')
    assertEquals(medicationLines(medicationInFull(medication(medicinal_product), { options: [], brand: null }), []).title, 'Artemether + lumefantrine')
  })

  it('gives a release rate per time', () => {
    const per = { type: 'time', time: { value: 24, units: 'hour' } } as const
    const patch = option({
      name: 'estradiol patch',
      dose_form: 'Prolonged-release transdermal patch',
      form: 'Patch',
      routes: ['Transdermal'],
      ingredients: [['Estradiol', 100, 'mcg']],
      per,
    })
    const in_full = medicationInFull(medication(concept('estradiol patch', 'clinical drug')), { options: [patch], brand: null })
    assertEquals(in_full.doses, single([strength('Estradiol', 100, 'mcg')], per))
  })

  it('names the dose form in full when all it may be share one, else the basic form recorded', () => {
    const tablet = medication(AMOXICILLIN, { form: concept('Tablet', 'basic dose form') })
    assertEquals(medicationInFull(tablet, { options: [SUSPENSION, TABLET, TABLET_875], brand: null }).form, 'Conventional release oral tablet')
    assertEquals(medicationInFull(tablet, { options: [SUSPENSION, TABLET, DISPERSIBLE], brand: null }).form, 'Tablet')
  })

  it('uses what was recorded, and nothing the medication may or may not be', () => {
    const options = [SUSPENSION, TABLET, TABLET_875]
    const nothing_recorded = medicationInFull(medication(AMOXICILLIN), { options, brand: null })
    assertEquals([nothing_recorded.form, nothing_recorded.doses, nothing_recorded.intended_site], [null, null, 'Oral'])

    const recorded = medicationInFull(
      medication(AMOXICILLIN, {
        form: concept('Tablet', 'basic dose form'),
        route: concept('Oral', 'intended site'),
        doses: single([strength('Amoxicillin', 875)]),
      }),
      { options: [], brand: null },
    )
    assertEquals(recorded, {
      ingredients: ['Amoxicillin'],
      doses: single([strength('Amoxicillin', 875)]),
      form: 'Tablet',
      basic_dose_form: 'Tablet',
      intended_site: 'Oral',
      brand: null,
    })
  })

  it('has no route for a dose form that is for several sites, unless one is recorded', () => {
    const drops = option({
      name: 'drops',
      dose_form: 'Conventional release ear and eye drops',
      form: 'Drops',
      routes: ['Ocular', 'Otic'],
      ingredients: [['Dexamethasone', 1]],
      per: PER_ML,
    })
    const details = { options: [drops], brand: null }
    const snomed_concept = concept('drops', 'clinical drug')
    assertEquals(medicationInFull(medication(snomed_concept), details).intended_site, null)
    const for_the_eye = medicationInFull(medication(snomed_concept, { route: concept('Ocular', 'intended site') }), details)
    assertEquals([for_the_eye.intended_site, for_the_eye.form], ['Ocular', 'Conventional release ear and eye drops'])
  })

  describe('a medicinal product form', () => {
    it('is shown by its route when that is all that is known', () => {
      const in_full = medicationInFull(medication(ORAL_AMOXICILLIN), { options: [SUSPENSION, TABLET], brand: null })
      assertEquals([in_full.ingredients, in_full.form, in_full.basic_dose_form, in_full.intended_site], [['amoxicillin'], 'oral', null, 'Oral'])
    })

    it('says its route itself when it has no clinical drugs', () => {
      const parenteral = concept('Product containing only amoxicillin in parenteral dose form', 'medicinal product form')
      const in_full = medicationInFull(medication(parenteral), { options: [], brand: null })
      assertEquals([in_full.form, in_full.intended_site], ['parenteral', 'Parenteral'])
    })

    it('is what the clinical drugs it is given agree on, though they name another of the forms they are under', () => {
      const otic = concept('Product containing only amoxicillin in otic dose form', 'medicinal product form')
      const in_full = medicationInFull(medication(otic), { options: [SUSPENSION], brand: null })
      assertEquals([in_full.form, in_full.doses], ['Conventional release oral suspension', single([strength('Amoxicillin', 25)], PER_ML)])
    })

    it('says a dose form that is more than its route', () => {
      const oxygen = concept('Product containing only oxygen in conventional release gas for inhalation', 'medicinal product form')
      const lines = medicationLines(medicationInFull(medication(oxygen), { options: [], brand: null }), [])
      assertEquals(lines, { title: 'Oxygen', detail: 'conventional release gas for inhalation', schedule: [] })
    })
  })

  describe('a brand', () => {
    it('is the clinical drug it was found to be, even recorded only as its medicinal product', () => {
      const matched = brand({ clinical_drug_id: TABLET.clinical_drug.snomed_concept_id, form: 'tablet' })
      const lines = medicationLines(medicationInFull(medication(AMOXICILLIN), { options: [SUSPENSION, TABLET], brand: matched }), [])
      assertEquals(lines, { title: 'Amoxicillin (AMOXIL)', detail: '500 mg conventional release oral tablet', schedule: [] })
    })

    it('not found to be a clinical drug is of the form and strength it is registered in, though its product has only one', () => {
      const unmatched = brand({})
      const in_full = medicationInFull(medication(AMOXICILLIN), { options: [TABLET], brand: unmatched })
      assertEquals(in_full, {
        ingredients: ['Amoxicillin'],
        doses: single([strength('Amoxicillin', 300)]),
        form: 'lozenge',
        basic_dose_form: 'lozenge',
        intended_site: null,
        brand: unmatched,
      })
    })

    it('shows the strength it is registered in over one chosen before it', () => {
      const unmatched = brand({})
      const chosen = medication(AMOXICILLIN, { doses: single([strength('Amoxicillin', 500)]) })
      assertEquals(medicationLines(medicationInFull(chosen, { options: [TABLET, SUSPENSION], brand: unmatched }), []).detail, '300 mg lozenge')
    })

    it('says what it is of a product with no clinical drugs', () => {
      const suspension = brand({ form: 'suspension', doses: single([strength('Amoxicillin', 30)], PER_ML) })
      const lines = medicationLines(medicationInFull(medication(AMOXICILLIN), { options: [], brand: suspension }), [])
      assertEquals(lines, { title: 'Amoxicillin (AMOXIL)', detail: '30 mg/mL suspension', schedule: [] })
    })

    it('that is a pack is of all the ingredients of its doses, whichever of them are recorded', () => {
      const pink = { description: 'Pink tablet', strengths: [strength('Ethinylestradiol', 0.02), strength('Drospirenone', 3)] }
      const yellow = { description: 'Yellow tablet', strengths: [strength('Levomefolic acid', 0.451)] }
      const doses: MultiScheduleDose = { type: 'multi', per: null, doses: [pink, yellow] }
      const doses_with_detail = doses.doses.map((dose) => ({ ...dose, detail: packDoseDisplay(dose, doses.per) }))
      const pack = brand({ name: 'RUBAZ PLUS', form: 'tablet', doses: { ...doses, doses: doses_with_detail } })
      const product = concept('Product containing only drospirenone and ethinylestradiol and levomefolic acid', 'medicinal product')
      const recorded = medication(product, { doses: { ...doses, doses: [yellow] } })
      const in_full = medicationInFull(recorded, { options: [], brand: pack })
      assertEquals(in_full.ingredients, ['Drospirenone', 'Ethinylestradiol', 'Levomefolic acid'])
      assertEquals(medicationLines(in_full, []), {
        title: 'Drospirenone + ethinylestradiol + levomefolic acid (RUBAZ PLUS)',
        detail: 'Pink tablet (drospirenone 3 mg + ethinylestradiol 0.02 mg), yellow tablet (levomefolic acid 0.451 mg)',
        schedule: [],
      })
    })
  })
})
