import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { activeIngredientsDisplay, ingredientStrengthsDisplay } from '../../shared/medications.ts'

describe('shared/medications.ts', () => {
  describe('activeIngredientsDisplay', () => {
    it('names the active ingredients of a medicinal product or medicinal product form', () => {
      assertEquals(activeIngredientsDisplay('Product containing only amoxicillin and clavulanic acid'), 'amoxicillin + clavulanic acid')
      assertEquals(activeIngredientsDisplay('Product containing only amoxicillin in oral dose form'), 'amoxicillin')
    })
  })

  describe('ingredientStrengthsDisplay', () => {
    it('gives a single ingredient its strength, per what it is measured in when not a unit of presentation', () => {
      assertEquals(ingredientStrengthsDisplay([{ name: 'Amoxicillin', strength: { value: 500, units: 'mg' } }], null), 'Amoxicillin 500 mg')
      assertEquals(ingredientStrengthsDisplay([{ name: 'Amoxicillin', strength: { value: 25, units: 'mg' } }], 'mL'), 'Amoxicillin 25 mg/mL')
    })

    it('joins the ingredients of a combination, lowercasing all but the first', () => {
      assertEquals(
        ingredientStrengthsDisplay([
          { name: 'Amoxicillin', strength: { value: 400, units: 'mg' } },
          { name: 'Clavulanic acid', strength: { value: 57, units: 'mg' } },
        ], 'mL'),
        'Amoxicillin 400 mg + clavulanic acid 57 mg per mL',
      )
    })
  })
})
