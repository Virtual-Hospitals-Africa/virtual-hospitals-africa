import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assertThrows } from 'std/assert/assert_throws.ts'
import { parseExpressionExpectingAtom, sExpressionZodValidator } from '../../shared/s_expression.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { Lang, taking_medication } from '../../shared/s_expression_schemas.ts'
import {
  activeIngredientsDisplay,
  ingredientStrengthsDisplay,
  isMeasuredDosage,
  medicationDisplay,
  MedicationInFull,
  medicationLines,
  perDisplay,
  scheduleDisplay,
  schedulesInOrder,
} from '../../shared/medications.ts'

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
        strengths: null,
        per: null,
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
    assertEquals(medication.strengths, [{ value: 10, units: 'mg', ingredient: { atom: 'snomed_concept', name: 'Cetirizine', category: 'substance' } }])
    assertEquals(medication.per, null)
    assertEquals(medication.medication_id, '0b9e4f0e-7c1b-4d0f-9d0a-1f2e3d4c5b6a')
    assertEquals(taken_for, {
      atom: 'condition',
      snomed_concept: { atom: 'snomed_concept', name: 'Seasonal allergic rhinitis', category: 'disorder' },
      history: 'active',
      possible: false,
      negative: false,
    })
    assertEquals(schedules, [{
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
    assertEquals(medication.strengths?.map(({ value, units }) => ({ value, units })), [{ value: 500, units: 'mg' }, { value: 125, units: 'mg' }])
    assertEquals(schedules.map((schedule) => schedule.dosage), [{ value: 2, units: 'tablet' }, { value: 0.5, units: 'tablet' }])
  })

  it('takes a strength per active ingredient, naming it, and what they are per', () => {
    const node = parseExpressionExpectingAtom(
      '(medication (snomed_concept "Product containing only amoxicillin and clavulanic acid" "medicinal product") ' +
        '(strength (snomed_concept "Amoxicillin" "substance") 400 "mg") (strength (snomed_concept "Clavulanic acid" "substance") 57 "mg") (per 5 "mL"))',
      'medication',
    )
    assertEquals(node.strengths, [
      { value: 400, units: 'mg', ingredient: { atom: 'snomed_concept', name: 'Amoxicillin', category: 'substance' } },
      { value: 57, units: 'mg', ingredient: { atom: 'snomed_concept', name: 'Clavulanic acid', category: 'substance' } },
    ])
    assertEquals(node.per, { type: 'amount', amount: { value: 5, units: 'mL' } })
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
    assertEquals(node.per, { type: 'time', time: { value: 24, units: 'hour' } })
    assertEquals(inverseSExpression(node), expression)
  })

  it('has no strengths, rather than none, when none are given', () => {
    const node = parseExpressionExpectingAtom(`(medication ${CETIRIZINE})`, 'medication')
    assertEquals(node.strengths, null)
    assertEquals(node.per, null)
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
      strengths: null,
      per: null,
      form: null,
      basic_dose_form: null,
      intended_site: null,
      brand_name: null,
    }
    const AMOXICLAV_TABLET: MedicationInFull = {
      ...BARE,
      ingredients: ['Amoxicillin', 'Clavulanic acid'],
      strengths: [{ value: 200, units: 'mg', ingredient: AMOXICILLIN }, { value: 28.5, units: 'mg', ingredient: CLAVULANIC_ACID }],
      form: 'Conventional release oral tablet',
    }

    it('names the medication, then its strength and form, then how it is taken', () => {
      assertEquals(
        medicationLines({
          ...BARE,
          ingredients: ['Amoxicillin'],
          strengths: [{ value: 25, units: 'mg', ingredient: AMOXICILLIN }],
          per: { type: 'amount', amount: { value: 1, units: 'mL' } },
          form: 'Conventional release oral suspension',
        }, [{ dosage: { value: 10, units: 'mL' }, frequency: 'qd', duration: null, start: null }]),
        { title: 'Amoxicillin', detail: '25 mg/mL conventional release oral suspension', schedule: '10 mL every day' },
      )
    })

    it('leaves a strength per tablet to the form', () => {
      assertEquals(
        medicationLines({
          ...BARE,
          ingredients: ['Amoxicillin'],
          strengths: [{ value: 500, units: 'mg', ingredient: AMOXICILLIN }],
          form: 'Conventional release oral tablet',
        }, []).detail,
        '500 mg conventional release oral tablet',
      )
    })

    it('names each ingredient of a combination with its strength', () => {
      assertEquals(medicationLines(AMOXICLAV_TABLET, []), {
        title: 'Amoxicillin + clavulanic acid',
        detail: 'Amoxicillin 200 mg + clavulanic acid 28.5 mg conventional release oral tablet',
        schedule: null,
      })
    })

    it('gives a release rate per time', () => {
      assertEquals(
        medicationLines({
          ...BARE,
          ingredients: ['Estradiol'],
          strengths: [{ value: 100, units: 'mcg', ingredient: { atom: 'snomed_concept', name: 'Estradiol', category: 'substance' } }],
          per: { type: 'time', time: { value: 24, units: 'hour' } },
          form: 'Prolonged-release transdermal patch',
        }, []).detail,
        '100 mcg/24 h prolonged-release transdermal patch',
      )
    })

    it('puts the brand after the medication', () => {
      assertEquals(medicationLines({ ...AMOXICLAV_TABLET, brand_name: 'Augmentin' }, []).title, 'Amoxicillin + clavulanic acid (Augmentin)')
    })

    it('is just the title when nothing else is known', () => {
      assertEquals(medicationLines({ ...BARE, ingredients: ['Cetirizine'] }, []), { title: 'Cetirizine', detail: null, schedule: null })
    })
  })

  describe('scheduleDisplay', () => {
    it('does not pluralise measured units', () => {
      assertEquals(scheduleDisplay({ dosage: { value: 10, units: 'mL' }, frequency: 'qd', duration: null, start: null }), '10 mL every day')
      assertEquals(scheduleDisplay({ dosage: { value: 2, units: 'tablet' }, frequency: 'bd', duration: null, start: null }), '2 tablets 2 times daily')
    })
  })

  describe('medicationDisplay', () => {
    it('describes a medication by strength, active ingredients and form, then how it is taken', () => {
      assertEquals(medicationDisplay(parsed(FULL)), {
        strength: '10mg',
        name: 'cetirizine',
        form: 'tablet',
        schedule: '1 tablet once a day for 5 days',
        short: '10mg cetirizine tablet',
        full: '10mg cetirizine tablet, 1 tablet once a day for 5 days',
      })
    })

    it('names every active ingredient and strength of a combination, pluralizes, and joins schedules', () => {
      const node = parsed(
        '(taking_medication (medication (snomed_concept "Product containing only amoxicillin and clavulanic acid" "medicinal product") ' +
          '(strength (snomed_concept "Amoxicillin" "substance") 500 "mg") (strength (snomed_concept "Clavulanic acid" "substance") 125 "mg")) (schedule (dosage 2 "tablet") (duration 1 "week")) (schedule (dosage 1 "tablet")))',
      )
      assertEquals(medicationDisplay(node).full, '500mg/125mg amoxicillin + clavulanic acid, 2 tablets for 1 week, then 1 tablet')
    })

    it('says a frequency of every so many units as the frequencies a prescription is written for are said', () => {
      const display = (every: string) =>
        medicationDisplay(parsed(`(taking_medication (medication ${CETIRIZINE}) (schedule (dosage 1 "tablet") (frequency (every ${every}))))`))
          .schedule
      assertEquals(display('8 "hour"'), '1 tablet every 8 hours')
      assertEquals(display('1 "day"'), '1 tablet every day')
      assertEquals(display('2 "week"'), '1 tablet every 2 weeks')
    })

    it('shows the route of a medicinal product form as its form', () => {
      const node = parsed('(taking_medication (medication (snomed_concept "Product containing only amoxicillin in oral dose form" "medicinal product form")))')
      assertEquals(medicationDisplay(node).short, 'amoxicillin oral')
    })

    it('is just the active ingredient when nothing else is known', () => {
      assertEquals(medicationDisplay(parsed(`(taking_medication (medication ${CETIRIZINE}))`)).full, 'cetirizine')
    })
  })
})
