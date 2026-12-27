import { describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assertThrows } from 'std/assert/assert_throws.ts'
import { parseExpressionExpectingAtom, sExpressionZodValidator } from '../../shared/s_expression.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { Lang, MedicationPer, MedicationStrength, taking_medication, TakingMedicationSchedule } from '../../shared/s_expression_schemas.ts'
import type { MedicationContainer, SingleScheduleDose } from '../../types.ts'
import {
  activeIngredientsDisplay,
  containersVolumeDisplay,
  dosageTotalDisplay,
  ingredientStrengthsDisplay,
  isMeasuredDosage,
  MedicationInFull,
  medicationLines,
  medicationShortDisplay,
  perDisplay,
  scheduleLines,
  schedulesInOrder,
} from '../../shared/medications.ts'

const NOTHING_KNOWN = { doses: null, container: null }

const CETIRIZINE = '(snomed_concept "Product containing only cetirizine" "medicinal product")'

// In normal form: the medication, what it is taken for, the schedules in order, then notes
const FULL = `(taking_medication (medication ${CETIRIZINE} ` +
  '(form (snomed_concept "Tablet" "basic dose form")) ' +
  '(route (snomed_concept "Oral" "intended site")) ' +
  '(strength (snomed_concept "Cetirizine" "substance") 10 "mg") ' +
  '(medication_id "0b9e4f0e-7c1b-4d0f-9d0a-1f2e3d4c5b6a")) ' +
  '(taken_for (snomed_concept "Seasonal allergic rhinitis" "disorder")) ' +
  '(schedule (dosage 1 "tablet") (frequency od) (duration 5 "day") (start "2026-11-01")) ' +
  '(notes "Taken at night"))'

function parsed(expression: string): Lang['taking_medication'] {
  return parseExpressionExpectingAtom(expression, 'taking_medication')
}

function rejects(expression: string) {
  assertThrows(() => parsed(expression))
}

describe('(taking_medication ...)', () => {
  it('parses a medication that is only a medicinal product', () => {
    assertEquals(parsed(`(taking_medication (medication ${CETIRIZINE}))`), {
      atom: 'taking_medication',
      medication: {
        atom: 'medication',
        snomed_concept: { atom: 'snomed_concept', name: 'Product containing only cetirizine', category: 'medicinal product' },
        form: null,
        route: null,
        doses: null,
        medication_id: null,
      },
      taken_for: null,
      schedules: [],
      notes: null,
    })
  })

  it('parses every part, taking what it is taken for as an active condition', () => {
    const { medication, taken_for, schedules, notes } = parsed(FULL)
    assertEquals(medication.form, { atom: 'snomed_concept', name: 'Tablet', category: 'basic dose form' })
    assertEquals(medication.route, { atom: 'snomed_concept', name: 'Oral', category: 'intended site' })
    assertEquals(medication.doses, {
      type: 'single',
      strengths: [{ value: 10, units: 'mg', ingredient: { atom: 'snomed_concept', name: 'Cetirizine', category: 'substance' } }],
      per: null,
    })
    assertEquals(medication.medication_id, '0b9e4f0e-7c1b-4d0f-9d0a-1f2e3d4c5b6a')
    assertEquals(taken_for, {
      atom: 'condition',
      snomed_concept: { atom: 'snomed_concept', name: 'Seasonal allergic rhinitis', category: 'disorder' },
      history: 'active',
      possible: false,
      negative: false,
    })
    assertEquals(schedules, [{
      dose_description: null,
      dosage: { value: 1, units: 'tablet' },
      frequency: 'od',
      duration: { value: 5, units: 'day' },
      start: '2026-11-01',
    }])
    assertEquals(notes, 'Taken at night')
  })

  it('takes a frequency of every so many units, writing it back as it was given', () => {
    const expression = `(taking_medication (medication ${CETIRIZINE}) (schedule (dosage 1 "tablet") (frequency (every 8 "hour"))))`
    assertEquals(parsed(expression).schedules, [{
      dose_description: null,
      dosage: { value: 1, units: 'tablet' },
      frequency: { every: { value: 8, units: 'hour' } },
      duration: null,
      start: null,
    }])
    assertEquals(inverseSExpression(parsed(expression)), expression)
  })

  it('takes the more specific levels of a medication', () => {
    for (const category of ['medicinal product form', 'clinical drug']) {
      const expression = `(taking_medication (medication (snomed_concept "X" "${category}")))`
      assertEquals(parsed(expression).medication.snomed_concept.category, category)
    }
  })

  it('takes the parts after the medication in any order, a strength per active ingredient, several schedules and fractional values', () => {
    const { medication, schedules } = parsed(
      '(taking_medication (medication (snomed_concept "Product containing only amoxicillin and clavulanic acid" "medicinal product") ' +
        '(strength (snomed_concept "Amoxicillin" "substance") 500 "mg") (strength (snomed_concept "Clavulanic acid" "substance") 125 "mg")) ' +
        '(schedule (dosage 2 "tablet") (duration 3 "day")) (notes "a") ' +
        '(schedule (dosage 0.5 "tablet")))',
    )
    assert(medication.doses?.type === 'single')
    assertEquals(medication.doses.strengths.map(({ value, units }) => ({ value, units })), [{ value: 500, units: 'mg' }, { value: 125, units: 'mg' }])
    assertEquals(schedules.map((schedule) => schedule.dosage), [{ value: 2, units: 'tablet' }, { value: 0.5, units: 'tablet' }])
  })

  it('takes a strength per active ingredient, naming it, and what they are per', () => {
    const node = parseExpressionExpectingAtom(
      '(medication (snomed_concept "Product containing only amoxicillin and clavulanic acid" "medicinal product") ' +
        '(strength (snomed_concept "Amoxicillin" "substance") 400 "mg") (strength (snomed_concept "Clavulanic acid" "substance") 57 "mg") (per 5 "mL"))',
      'medication',
    )
    assertEquals(node.doses, {
      type: 'single',
      strengths: [
        { value: 400, units: 'mg', ingredient: { atom: 'snomed_concept', name: 'Amoxicillin', category: 'substance' } },
        { value: 57, units: 'mg', ingredient: { atom: 'snomed_concept', name: 'Clavulanic acid', category: 'substance' } },
      ],
      per: { type: 'amount', amount: { value: 5, units: 'mL' } },
    })
    assertEquals(
      inverseSExpression(node),
      '(medication (snomed_concept "Product containing only amoxicillin and clavulanic acid" "medicinal product") ' +
        '(strength (snomed_concept "Amoxicillin" "substance") 400 "mg") (strength (snomed_concept "Clavulanic acid" "substance") 57 "mg") (per 5 "mL"))',
    )
  })

  it('takes a per of hours as a time', () => {
    const expression = '(medication (snomed_concept "Product containing only estradiol" "medicinal product") ' +
      '(strength (snomed_concept "Estradiol" "substance") 100 "mcg") (per 24 "hour"))'
    const node = parseExpressionExpectingAtom(expression, 'medication')
    assertEquals(node.doses?.per, { type: 'time', time: { value: 24, units: 'hour' } })
    assertEquals(inverseSExpression(node), expression)
  })

  it('has no strengths, rather than none, when none are given', () => {
    const node = parseExpressionExpectingAtom(`(medication ${CETIRIZINE})`, 'medication')
    assertEquals(node.doses, null)
  })

  describe('of a pack', () => {
    const MEDICATION_ID = '(medication_id "0b9e4f0e-7c1b-4d0f-9d0a-1f2e3d4c5b6a")'
    const dose = (description: string, value: number) => `(dose "${description}" (strength (snomed_concept "Aprepitant" "substance") ${value} "mg"))`
    const DOSES = `${dose('125 mg capsule', 125)} ${dose('80 mg capsule', 80)}`
    const pack = (doses: string, schedules = '') =>
      `(taking_medication (medication (snomed_concept "Product containing only aprepitant" "medicinal product") ${doses})${schedules})`

    it('takes the strengths of each of its doses, and which of them each schedule is of', () => {
      const expression = pack(
        `${DOSES} ${MEDICATION_ID}`,
        ' (schedule (dose "125 mg capsule") (dosage 1 "capsule")) (schedule (dose "80 mg capsule") (frequency od))',
      )
      const { medication, schedules } = parsed(expression)
      const ingredient = { atom: 'snomed_concept', name: 'Aprepitant', category: 'substance' } as const
      assertEquals(medication.doses, {
        type: 'multi',
        per: null,
        doses: [
          { description: '125 mg capsule', strengths: [{ value: 125, units: 'mg', ingredient }] },
          { description: '80 mg capsule', strengths: [{ value: 80, units: 'mg', ingredient }] },
        ],
      })
      assertEquals(schedules.map(({ dose_description }) => dose_description), ['125 mg capsule', '80 mg capsule'])
      assertEquals(inverseSExpression(parsed(expression)), expression)
    })

    it('is of a brand, each of its doses described apart from the others and with a strength', () => {
      rejects(pack(DOSES))
      rejects(pack(`${dose('Capsule', 125)} ${dose('Capsule', 80)} ${MEDICATION_ID}`))
      rejects(pack(`(dose "Capsule") ${MEDICATION_ID}`))
      rejects(pack(`(strength (snomed_concept "Aprepitant" "substance") 80 "mg") ${DOSES} ${MEDICATION_ID}`))
    })

    it('has only schedules of its own doses, and no other medication has one of any', () => {
      rejects(pack(`${DOSES} ${MEDICATION_ID}`, ' (schedule (dose "Pink tablet"))'))
      rejects(pack(`${DOSES} ${MEDICATION_ID}`, ' (schedule (frequency od))'))
      rejects(pack(MEDICATION_ID, ' (schedule (dose "125 mg capsule"))'))
    })
  })

  it('rejects a strength without its ingredient, and per without strength', () => {
    rejects(`(taking_medication (medication ${CETIRIZINE} (strength 10 "mg")))`)
    rejects(`(taking_medication (medication ${CETIRIZINE} (per 1 "mL")))`)
    rejects(
      `(taking_medication (medication ${CETIRIZINE} (strength (snomed_concept "Cetirizine" "substance") 10 "mg") (per 1 "mL") (per 1 "mL")))`,
    )
  })

  it('rejects what is not a medication the patient takes', () => {
    rejects('(taking_medication (medication (snomed_concept "Cough" "finding")))')
    rejects(`(taking_medication (medication ${CETIRIZINE}) (medication ${CETIRIZINE}))`)
    rejects(`(taking_medication (notes "a") (medication ${CETIRIZINE}))`)
    rejects(`(taking_medication (medication ${CETIRIZINE} (colour "red")))`)
    rejects(
      `(taking_medication (medication ${CETIRIZINE} (form (snomed_concept "Tablet" "basic dose form")) (form (snomed_concept "Tablet" "basic dose form"))))`,
    )
    rejects(`(taking_medication (medication ${CETIRIZINE} (medication_id "12")))`)
    rejects(`(taking_medication (medication ${CETIRIZINE}) (notes "a") (notes "b"))`)
    rejects(`(taking_medication (medication ${CETIRIZINE}) (schedule))`)
    rejects(`(taking_medication (medication ${CETIRIZINE}) (schedule (dosage 0 "tablet")))`)
    rejects(`(taking_medication (medication ${CETIRIZINE}) (schedule (dosage one "tablet")))`)
    rejects(`(taking_medication (medication ${CETIRIZINE}) (schedule (dosage 1 " tablet")))`)
    rejects(`(taking_medication (medication ${CETIRIZINE}) (schedule (dosage 1 "oral  drop")))`)
    rejects(`(taking_medication (medication ${CETIRIZINE}) (schedule (duration 5 "fortnight")))`)
    rejects(`(taking_medication (medication ${CETIRIZINE}) (schedule (start "yesterday")))`)
  })

  it('writes the normal form it was parsed from', () => {
    assertEquals(inverseSExpression(parsed(FULL)), FULL)
  })

  it('writes parts in one order however they were given', () => {
    assertEquals(
      inverseSExpression(
        parsed(
          `(taking_medication (medication ${CETIRIZINE} (strength (snomed_concept "Cetirizine" "substance") 10 "mg")) (notes "Taken at night") (schedule (dosage 1 "tablet")))`,
        ),
      ),
      `(taking_medication (medication ${CETIRIZINE} (strength (snomed_concept "Cetirizine" "substance") 10 "mg")) (schedule (dosage 1 "tablet")) (notes "Taken at night"))`,
    )
  })

  it('round trips notes with quotes, backslashes, parentheses and new lines', () => {
    const notes = 'Says "it helps" (a little)\nBuys it at C:\\pharmacy, 5 at a time'
    const node = { ...parsed(`(taking_medication (medication ${CETIRIZINE}))`), notes }
    assertEquals(parsed(inverseSExpression(node)).notes, notes)
  })

  it('validates a form field of medications', () => {
    assertEquals(sExpressionZodValidator(taking_medication).array().parse([FULL]), [parsed(FULL)])
    assertThrows(() => sExpressionZodValidator(taking_medication).array().parse(['(taking_medication (medication (snomed_concept "Cough" "finding")))']))
  })
})

describe('shared/medications.ts', () => {
  describe('schedulesInOrder', () => {
    const ids = (links: { id: string; follows_id: string | null }[]) => schedulesInOrder(links).map((link) => link.id)

    it('puts each schedule after the one it follows, however they come', () => {
      assertEquals(ids([{ id: 'c', follows_id: 'b' }, { id: 'a', follows_id: null }, { id: 'b', follows_id: 'a' }]), ['a', 'b', 'c'])
      assertEquals(ids([]), [])
    })

    it('keeps schedules that follow none, or the same one, in the order given, each with what follows it', () => {
      assertEquals(
        ids([{ id: 'a', follows_id: null }, { id: 'x', follows_id: null }, { id: 'b', follows_id: 'a' }, { id: 'b2', follows_id: 'a' }]),
        ['a', 'b', 'b2', 'x'],
      )
    })

    it('starts from a schedule following one that is not among them, and leaves none out when they only follow each other', () => {
      assertEquals(ids([{ id: 'b', follows_id: 'gone' }, { id: 'c', follows_id: 'b' }]), ['b', 'c'])
      assertEquals(ids([{ id: 'a', follows_id: 'b' }, { id: 'b', follows_id: 'a' }, { id: 'c', follows_id: null }]), ['c', 'a', 'b'])
    })
  })

  describe('isMeasuredDosage', () => {
    it('is measured in mL, g, mg, IU, whatever the case', () => {
      for (const units of ['mL', 'ml', ' g ', 'mg', 'IU']) assertEquals(isMeasuredDosage(units), true, units)
    })

    it('is counted in tablets, capsules, puffs and doses', () => {
      for (const units of ['tablet', 'capsule', 'actuation', 'dose', 'patch']) assertEquals(isMeasuredDosage(units), false, units)
    })
  })

  describe('activeIngredientsDisplay', () => {
    it('names the active ingredients of a medicinal product or medicinal product form', () => {
      assertEquals(activeIngredientsDisplay('Product containing only amoxicillin and clavulanic acid'), 'amoxicillin + clavulanic acid')
      assertEquals(activeIngredientsDisplay('Product containing only amoxicillin in oral dose form'), 'amoxicillin')
    })
  })

  describe('perDisplay', () => {
    it('says what a strength is per, leaving out a 1', () => {
      assertEquals(perDisplay({ type: 'amount', amount: { value: 1, units: 'mL' } }), 'mL')
      assertEquals(perDisplay({ type: 'amount', amount: { value: 5, units: 'mL' } }), '5 mL')
      assertEquals(perDisplay({ type: 'time', time: { value: 24, units: 'hour' } }), '24 h')
      assertEquals(perDisplay(null), null)
    })
  })

  describe('ingredientStrengthsDisplay', () => {
    const per_ml = { type: 'amount', amount: { value: 1, units: 'mL' } } as const

    it('gives a single ingredient its strength, per what it is measured in when not a unit of presentation', () => {
      assertEquals(ingredientStrengthsDisplay([{ name: 'Amoxicillin', strength: { value: 500, units: 'mg' } }], null), 'Amoxicillin 500 mg')
      assertEquals(ingredientStrengthsDisplay([{ name: 'Amoxicillin', strength: { value: 25, units: 'mg' } }], per_ml), 'Amoxicillin 25 mg/mL')
    })

    it('joins the ingredients of a combination, lowercasing all but the first', () => {
      assertEquals(
        ingredientStrengthsDisplay([
          { name: 'Amoxicillin', strength: { value: 400, units: 'mg' } },
          { name: 'Clavulanic acid', strength: { value: 57, units: 'mg' } },
        ], per_ml),
        'Amoxicillin 400 mg + clavulanic acid 57 mg per mL',
      )
    })
  })

  describe('medicationLines', () => {
    const AMOXICILLIN = { atom: 'snomed_concept', name: 'Amoxicillin', category: 'substance' } as const
    const CLAVULANIC_ACID = { atom: 'snomed_concept', name: 'Clavulanic acid', category: 'substance' } as const
    const BARE: MedicationInFull = {
      ingredients: [],
      doses: null,
      form: null,
      basic_dose_form: null,
      intended_site: null,
      brand: null,
    }
    const single = (strengths: MedicationStrength[], per: MedicationPer = null): SingleScheduleDose => ({ type: 'single', strengths, per })
    const AMOXICLAV_DOSE = single([{ value: 200, units: 'mg', ingredient: AMOXICILLIN }, { value: 28.5, units: 'mg', ingredient: CLAVULANIC_ACID }])
    const AMOXICLAV_TABLET: MedicationInFull = {
      ...BARE,
      ingredients: ['Amoxicillin', 'Clavulanic acid'],
      doses: AMOXICLAV_DOSE,
      form: 'Conventional release oral tablet',
    }

    it('names the medication, then its strength and form, then how it is taken', () => {
      assertEquals(
        medicationLines({
          ...BARE,
          ingredients: ['Amoxicillin'],
          doses: single([{ value: 25, units: 'mg', ingredient: AMOXICILLIN }], { type: 'amount', amount: { value: 1, units: 'mL' } }),
          form: 'Conventional release oral suspension',
        }, [{ dose_description: null, dosage: { value: 10, units: 'mL' }, frequency: 'qd', duration: null, start: null }]),
        { title: 'Amoxicillin', detail: '25 mg/mL conventional release oral suspension', schedule: ['10 mL = 250 mg', 'Every day'] },
      )
    })

    it('leaves a strength per tablet to the form', () => {
      assertEquals(
        medicationLines({
          ...BARE,
          ingredients: ['Amoxicillin'],
          doses: single([{ value: 500, units: 'mg', ingredient: AMOXICILLIN }]),
          form: 'Conventional release oral tablet',
        }, []).detail,
        '500 mg conventional release oral tablet',
      )
    })

    it('names each ingredient of a combination with its strength', () => {
      assertEquals(medicationLines(AMOXICLAV_TABLET, []), {
        title: 'Amoxicillin + clavulanic acid',
        detail: 'Amoxicillin 200 mg + clavulanic acid 28.5 mg conventional release oral tablet',
        schedule: [],
      })
    })

    it('gives a release rate per time', () => {
      assertEquals(
        medicationLines({
          ...BARE,
          ingredients: ['Estradiol'],
          doses: single([{ value: 100, units: 'mcg', ingredient: { atom: 'snomed_concept', name: 'Estradiol', category: 'substance' } }], {
            type: 'time',
            time: { value: 24, units: 'hour' },
          }),
          form: 'Prolonged-release transdermal patch',
        }, []).detail,
        '100 mcg/24 h prolonged-release transdermal patch',
      )
    })

    it('puts the brand after the medication', () => {
      const brand = {
        medication_id: '0b9e4f0e-6b1f-4f63-9a43-2f6b0d1c5e11',
        name: 'Augmentin',
        detail: '',
        clinical_drug_id: null,
        form: 'tablet',
        doses: AMOXICLAV_DOSE,
        dosage_units: 'tablet',
        container: null,
      }
      assertEquals(medicationLines({ ...AMOXICLAV_TABLET, brand }, []).title, 'Amoxicillin + clavulanic acid (Augmentin)')
    })

    it("says what a dose counted in the brand's container comes to, when its volume is known", () => {
      const schedule = (container: MedicationContainer | null, ...dosages: { value: number; units: string }[]) => {
        const brand = {
          medication_id: '0b9e4f0e-6b1f-4f63-9a43-2f6b0d1c5e11',
          name: 'ACCORD IRINOTECAN 100',
          detail: '',
          clinical_drug_id: null,
          form: 'vial',
          doses: single([]),
          dosage_units: 'mL',
          container,
        }
        const schedules = dosages.map((dosage) => ({ dose_description: null, dosage, frequency: 'od' as const, duration: null, start: null }))
        return medicationLines({ ...BARE, ingredients: ['Irinotecan'], brand }, schedules).schedule
      }
      const five_ml_vial = { units: 'vial', volume: { value: 5, units: 'mL' } }
      assertEquals(schedule(five_ml_vial, { value: 1, units: 'vial' }), ['1 vial (5 mL) once a day'])
      assertEquals(
        schedule(five_ml_vial, { value: 2, units: 'vial' }, { value: 0.5, units: 'vial' }),
        ['2 vials (10 mL) once a day', 'Then ½ vial (2.5 mL) once a day'],
      )
      assertEquals(schedule(five_ml_vial, { value: 3, units: 'mL' }), ['3 mL once a day'])
      assertEquals(schedule(null, { value: 1, units: 'vial' }), ['1 vial once a day'])
    })

    it('has the lines of one schedule after those of another', () => {
      const twice_daily = { dose_description: null, frequency: 'bd' as const, duration: null, start: null }
      const lines = medicationLines(AMOXICLAV_TABLET, [
        { ...twice_daily, dosage: { value: 2, units: 'tablet' }, duration: { value: 5, units: 'day' } },
        { ...twice_daily, dosage: { value: 1, units: 'tablet' } },
        { ...twice_daily, dosage: null, frequency: null },
        { ...twice_daily, dosage: { value: 0.5, units: 'tablet' } },
      ])
      assertEquals(lines.schedule, [
        '2 tablets = amoxicillin 400 mg + clavulanic acid 57 mg',
        '2 times daily for 5 days',
        'Then 1 tablet 2 times daily',
        'Then ½ tablet = amoxicillin 100 mg + clavulanic acid 14.25 mg',
        '2 times daily',
      ])
    })

    it('is just the title when nothing else is known', () => {
      assertEquals(medicationLines({ ...BARE, ingredients: ['Cetirizine'] }, []), { title: 'Cetirizine', detail: null, schedule: [] })
    })
  })

  describe('containersVolumeDisplay', () => {
    it('is what that many hold together, exactly', () => {
      const of = (value: number) => ({ units: 'cartridge', volume: { value, units: 'mL' } })
      assertEquals(containersVolumeDisplay(0.5, of(5)), '2.5 mL')
      assertEquals(containersVolumeDisplay(3, of(1.7)), '5.1 mL')
      assertEquals(containersVolumeDisplay(0.25, of(1.7)), '0.425 mL')
      assertEquals(containersVolumeDisplay(10, of(100)), '1000 mL')
    })
  })

  describe('dosageTotalDisplay', () => {
    const strength = (name: string, value: number, units = 'mg'): MedicationStrength => ({
      value,
      units,
      ingredient: { atom: 'snomed_concept', name, category: 'substance' },
    })
    const per = (value: number, units: string): MedicationPer => ({ type: 'amount', amount: { value, units } })
    const total = (value: number, units: string, strengths: MedicationStrength[], of_per: MedicationPer, container: MedicationContainer | null = null) =>
      dosageTotalDisplay({ dosage: { value, units }, dose_description: null }, { doses: { type: 'single', strengths, per: of_per }, container })
    const FIVE_ML_VIAL = { units: 'vial', volume: { value: 5, units: 'mL' } }
    const IRINOTECAN = [strength('Irinotecan', 20)]

    it('is of the volume in a container, even of one', () => {
      assertEquals(total(0.5, 'vial', IRINOTECAN, per(1, 'mL'), FIVE_ML_VIAL), '½ vial (2.5 mL) = 50 mg')
      assertEquals(total(1, 'vial', IRINOTECAN, per(1, 'mL'), FIVE_ML_VIAL), '1 vial (5 mL) = 100 mg')
      assertEquals(total(3, 'mL', IRINOTECAN, per(1, 'mL'), FIVE_ML_VIAL), '3 mL = 60 mg')
    })

    it('is of each ingredient', () => {
      const co_amoxiclav = [strength('Amoxicillin', 40), strength('Clavulanic acid', 5.7)]
      assertEquals(total(5, 'mL', co_amoxiclav, per(1, 'mL')), '5 mL = amoxicillin 200 mg + clavulanic acid 28.5 mg')
    })

    it('goes by how much the strength is per', () => {
      assertEquals(total(10, 'mL', [strength('Amoxicillin', 125)], per(5, 'mL')), '10 mL = 250 mg')
      assertEquals(total(5, 'mL', [strength('Amoxicillin', 125)], per(5, 'mL')), null)
    })

    it('is left out when it is only the strength', () => {
      assertEquals(total(1, 'tablet', [strength('Amoxicillin', 500)], null), null)
      assertEquals(total(1, 'mL', IRINOTECAN, per(1, 'mL')), null)
    })

    it('stays in the units of the strength, exactly', () => {
      assertEquals(total(2, 'tablet', [strength('Paracetamol', 500)], null), '2 tablets = 1000 mg')
      assertEquals(total(3, 'tablet', [strength('Digoxin', 0.1)], null), '3 tablets = 0.3 mg')
    })

    it('is not known of a container of unknown volume, a rate, a dose measured out of what is counted, or no strength', () => {
      assertEquals(total(2, 'vial', IRINOTECAN, per(1, 'mL')), null)
      assertEquals(total(2, 'patch', [strength('Estradiol', 100, 'mcg')], { type: 'time', time: { value: 24, units: 'hour' } }), null)
      assertEquals(total(2, 'mL', [strength('Cefuroxime', 1500)], null), null)
      assertEquals(total(2, 'tablet', [], null), null)
      assertEquals(dosageTotalDisplay({ dosage: { value: 2, units: 'tablet' }, dose_description: null }, NOTHING_KNOWN), null)
    })

    it('is of the dose of a pack that is taken', () => {
      const doses = {
        type: 'multi' as const,
        per: null,
        doses: [
          { description: 'Pink tablet', strengths: [strength('Drospirenone', 3), strength('Ethinylestradiol', 0.02)] },
          { description: 'Yellow tablet', strengths: [strength('Levomefolic acid', 0.451)] },
        ],
      }
      const dosage = { value: 2, units: 'tablet' }
      const lines = (dose_description: string | null) =>
        scheduleLines({ dose_description, dosage, frequency: 'od', duration: null, start: null }, { doses, container: null })
      assertEquals(lines('Pink tablet'), ['Pink tablet: 2 tablets = drospirenone 6 mg + ethinylestradiol 0.04 mg', 'Once a day'])
      assertEquals(lines('Yellow tablet'), ['Yellow tablet: 2 tablets = 0.902 mg', 'Once a day'])
      assertEquals(lines(null), ['2 tablets once a day'])
    })
  })

  describe('scheduleLines', () => {
    it('does not pluralise measured units', () => {
      const display = (dosage: TakingMedicationSchedule['dosage'], frequency: 'qd' | 'bd') =>
        scheduleLines({ dose_description: null, dosage, frequency, duration: null, start: null }, NOTHING_KNOWN)
      assertEquals(display({ value: 10, units: 'mL' }, 'qd'), ['10 mL every day'])
      assertEquals(display({ value: 2, units: 'tablet' }, 'bd'), ['2 tablets 2 times daily'])
    })

    it('says a fraction as it is chosen, unless it is measured', () => {
      const display = (dosage: TakingMedicationSchedule['dosage']) =>
        scheduleLines({ dose_description: null, dosage, frequency: null, duration: null, start: null }, NOTHING_KNOWN)
      assertEquals(display({ value: 0.25, units: 'tablet' }), ['¼ tablet'])
      assertEquals(display({ value: 0.5, units: 'mL' }), ['0.5 mL'])
    })

    it('says which dose of a pack it is of, when there is anything to say of it', () => {
      const pink = { dose_description: 'Pink tablet', dosage: null, frequency: null, duration: null, start: null }
      assertEquals(scheduleLines({ ...pink, dosage: { value: 1, units: 'tablet' }, frequency: 'od' }, NOTHING_KNOWN), ['Pink tablet: 1 tablet once a day'])
      assertEquals(scheduleLines(pink, NOTHING_KNOWN), [])
    })

    it('pluralizes how long it is taken for, and joins one schedule to the next', () => {
      const { schedules } = parsed(
        `(taking_medication (medication ${CETIRIZINE}) (schedule (dosage 2 "tablet") (duration 1 "week")) (schedule (dosage 1 "tablet") (duration 5 "day")))`,
      )
      const in_full = {
        ingredients: ['Cetirizine'],
        doses: null,
        form: null,
        basic_dose_form: null,
        intended_site: null,
        brand: null,
      }
      assertEquals(medicationLines(in_full, schedules).schedule, ['2 tablets for 1 week', 'Then 1 tablet for 5 days'])
    })

    it('says a frequency of every so many units as the frequencies a prescription is written for are said', () => {
      const display = (every: string) =>
        scheduleLines(
          parsed(`(taking_medication (medication ${CETIRIZINE}) (schedule (dosage 1 "tablet") (frequency (every ${every}))))`).schedules[0],
          NOTHING_KNOWN,
        )
      assertEquals(display('8 "hour"'), ['1 tablet every 8 hours'])
      assertEquals(display('1 "day"'), ['1 tablet every day'])
      assertEquals(display('2 "week"'), ['1 tablet every 2 weeks'])
    })
  })

  describe('medicationShortDisplay', () => {
    const short = (s_expression: string) => {
      const { doses, ...medication } = parsed(s_expression).medication
      return medicationShortDisplay({ ...medication, strengths: doses?.type === 'single' ? doses.strengths : null })
    }

    it('describes a medication by strength, active ingredients and form', () => {
      assertEquals(short(FULL), '10mg cetirizine tablet')
    })

    it('names every active ingredient and strength of a combination', () => {
      assertEquals(
        short(`
          (taking_medication
            (medication
              (snomed_concept "Product containing only amoxicillin and clavulanic acid" "medicinal product")
              (strength (snomed_concept "Amoxicillin" "substance") 500 "mg")
              (strength (snomed_concept "Clavulanic acid" "substance") 125 "mg")))
        `),
        '500mg/125mg amoxicillin + clavulanic acid',
      )
    })

    it('shows the route of a medicinal product form as its form', () => {
      assertEquals(
        short('(taking_medication (medication (snomed_concept "Product containing only amoxicillin in oral dose form" "medicinal product form")))'),
        'amoxicillin oral',
      )
    })

    it('is just the active ingredient when nothing else is known', () => {
      assertEquals(short(`(taking_medication (medication ${CETIRIZINE}))`), 'cetirizine')
    })
  })
})
