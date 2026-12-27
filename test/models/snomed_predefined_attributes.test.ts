import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { afterAll } from 'std/testing/bdd.ts'
import db from '../../db/db.ts'
import { snomed_predefined_attributes } from '../../db/models/snomed_predefined_attributes.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'

const AMOX_CLAV_TABLET = {
  atom: 'snomed_concept',
  name:
    'Product containing precisely amoxicillin 200 milligram and clavulanic acid (as clavulanate potassium) 28.5 milligram/1 each conventional release oral tablet',
  category: 'clinical drug',
} as const

describeParallel('db/models/snomed_predefined_attributes.ts', () => {
  afterAll(() => db.destroy())

  itParallel('groups each ingredient with its own strength, and the product as a whole in group 0', async () => {
    assertEquals(await snomed_predefined_attributes.findAll(db, { snomed_concept: AMOX_CLAV_TABLET }), [
      {
        relationship_group: 0,
        s_expressions: [
          '(attribute (snomed_concept "Count of base of active ingredient" "attribute") 2)',
          '(attribute (snomed_concept "Has manufactured dose form" "attribute") (snomed_concept "Conventional release oral tablet" "dose form"))',
          '(attribute (snomed_concept "Has unit of presentation" "attribute") (snomed_concept "Tablet" "unit of presentation"))',
        ],
      },
      {
        relationship_group: 1,
        s_expressions: [
          '(attribute (snomed_concept "Has basis of strength substance" "attribute") (snomed_concept "Amoxicillin" "substance"))',
          '(attribute (snomed_concept "Has precise active ingredient" "attribute") (snomed_concept "Amoxicillin" "substance"))',
          '(attribute (snomed_concept "Has presentation strength denominator unit" "attribute") (snomed_concept "Tablet" "unit of presentation"))',
          '(attribute (snomed_concept "Has presentation strength denominator value" "attribute") 1)',
          '(attribute (snomed_concept "Has presentation strength numerator unit" "attribute") (snomed_concept "milligram" "qualifier value"))',
          '(attribute (snomed_concept "Has presentation strength numerator value" "attribute") 200)',
        ],
      },
      {
        relationship_group: 2,
        s_expressions: [
          '(attribute (snomed_concept "Has basis of strength substance" "attribute") (snomed_concept "Clavulanic acid" "substance"))',
          '(attribute (snomed_concept "Has precise active ingredient" "attribute") (snomed_concept "Clavulanate potassium" "substance"))',
          '(attribute (snomed_concept "Has presentation strength denominator unit" "attribute") (snomed_concept "Tablet" "unit of presentation"))',
          '(attribute (snomed_concept "Has presentation strength denominator value" "attribute") 1)',
          '(attribute (snomed_concept "Has presentation strength numerator unit" "attribute") (snomed_concept "milligram" "qualifier value"))',
          '(attribute (snomed_concept "Has presentation strength numerator value" "attribute") 28.5)',
        ],
      },
    ])
  })

  itParallel('gives a dose form exactly one group', async () => {
    const groups = await snomed_predefined_attributes.findAll(db, {
      snomed_concept: { atom: 'snomed_concept', name: 'Conventional release oral suspension', category: 'dose form' },
    })
    assertEquals(groups.map((group) => group.relationship_group), [0])
    assert(
      groups[0].s_expressions.includes(
        '(attribute (snomed_concept "Has basic dose form" "attribute") (snomed_concept "Suspension" "basic dose form"))',
      ),
    )
    assert(groups[0].s_expressions.some((s) => s.includes('"Has dose form intended site"') && s.includes('"Oral"')))
  })

  itParallel('lists each finding site of a disorder once, whichever groups it is in', async () => {
    const s_expressions = await snomed_predefined_attributes.sExpressions(db, {
      snomed_concept: { atom: 'snomed_concept', name: 'Hemorrhagic bronchopneumonia', category: 'disorder' },
    })
    assertEquals(s_expressions.filter((s) => s.includes('"Finding site"')), [
      '(attribute (snomed_concept "Finding site" "attribute") (snomed_concept "Bronchial structure" "body structure"))',
      '(attribute (snomed_concept "Finding site" "attribute") (snomed_concept "Structure of parenchyma of lung" "body structure"))',
    ])
  })
})
