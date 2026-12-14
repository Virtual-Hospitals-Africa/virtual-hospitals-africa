import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { evaluateEvidence } from '../../db/models/rules_with_evidence.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'

describeParallel('db/models/rules.ts', () => {
  itParallel('can evaluate evidence', () => {
    const evaluated = evaluateEvidence({
      'atom': 'condition',
      'snomed_concept': { 'atom': 'snomed_concept', 'name': 'Bite - wound', 'category': 'disorder' },
      'history': 'active',
      'possible': true,
      'negative': false,
    }, [
      {
        'patient_record_id': 'b72525b4-c972-4a86-af4f-c4e66c53bf89',
        // A record tagged with the due_to itself, as the tags store it
        's_expression': '(active (condition (snomed_concept "Bite - wound" "disorder") possible))',
        'always_applies_if_present': true,
        'history': 'active',
      },
    ])

    assertEquals(evaluated.satisfies, true)
  })
})
