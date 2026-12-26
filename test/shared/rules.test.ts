import { describe, it } from 'std/testing/bdd.ts'
import { parseWithSchema } from '../../shared/s_expression.ts'
import { isSnomedConceptValue } from '../../shared/s_expression_inverse.ts'
import { any_query_evidence, comparator, task } from '../../shared/s_expression_schemas.ts'
import { dueToInsert, getRuleByDescription } from '../../shared/rules.ts'
import assertLength from '../../util/assertLength.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assert } from 'std/assert/assert.ts'
import { assertThrows } from 'std/assert/assert_throws.ts'

describe('shared/rules.ts', () => {
  it('returns a single event_time_comparison insert for an onset comparison of an active_condition', () => {
    const parsed = parseWithSchema(
      `(>= (onset (active (condition (snomed_concept "Constipation" "finding")))) (time_ago 24 hour))`,
      comparator,
    )
    const inserts = dueToInsert(parsed)
    assertLength(inserts, 1)
    assert(inserts[0].type === 'event_time_comparison')
    const { duration, ...rest } = inserts[0]
    assertEquals(duration.value, 24)
    assertEquals(duration.units, 'hour')
    assertEquals(rest, {
      type: 'event_time_comparison',
      s_expression: `(>= (onset (active (condition (snomed_concept "Constipation" "finding")))) (time_ago 24 hour))`,
      event_snomed_concept: { atom: 'snomed_concept', name: 'Time of onset', category: 'observable entity' },
      root_snomed_concept: null,
      specific_snomed_concept: { atom: 'snomed_concept', name: 'Constipation', category: 'finding' },
      qualifiers: [],
      attributes: [],
      comparator: '>=',
      always_applies_if_present: true,
      history: 'this_encounter',
      negative: false,
    })
  })

  it('returns a single event_time_comparison insert for an onset comparison of a clinical_finding', () => {
    const parsed = parseWithSchema(
      `(>= (onset (clinical_finding (snomed_concept "Constipation" "finding"))) (time_ago 24 hour))`,
      comparator,
    )
    const inserts = dueToInsert(parsed)
    assertLength(inserts, 1)
    assert(inserts[0].type === 'event_time_comparison')
    assertEquals(inserts[0].root_snomed_concept, { atom: 'snomed_concept', name: 'Clinical finding', category: 'finding' })
    assertEquals(inserts[0].specific_snomed_concept, { atom: 'snomed_concept', name: 'Constipation', category: 'finding' })
    assertEquals(inserts[0].history, 'this_encounter')
  })

  it("carries the qualifiers and attributes of an onset comparison's finding subject", () => {
    const parsed = parseWithSchema(
      `(>= (onset (clinical_finding (snomed_concept "Itching" "finding") (finding_site (snomed_concept "Nasal structure" "body structure")) (qualifier (snomed_concept "Recurrent" "qualifier value")))) (time_ago 4 week))`,
      comparator,
    )
    const inserts = dueToInsert(parsed)
    assertLength(inserts, 1)
    assert(inserts[0].type === 'event_time_comparison')
    assertEquals(inserts[0].qualifiers.map((q) => q.specific_snomed_concept.name), ['Recurrent'])
    assertEquals(inserts[0].attributes.map((a) => [a.specific_snomed_concept.name, isSnomedConceptValue(a.value) && a.value.name]), [
      ['Finding site', 'Nasal structure'],
    ])
  })

  it("keeps the excluding field within a task's due_to", () => {
    const urgent_face_symptom_task = parseWithSchema(
      `
      (task
        "Check for urgent face symptom conditions"
        adult
        (clinical_finding (finding_site (snomed_concept "Face structure" "body structure"))
          (excluding (clinical_finding (snomed_concept "Eye / vision finding" "finding")))
          (excluding (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure"))))
          (excluding (clinical_finding (finding_site (snomed_concept "Ear structure" "body structure"))))
          (excluding (clinical_finding (snomed_concept "Nose finding" "finding")))
          (excluding (clinical_finding (finding_site (snomed_concept "Nasal structure" "body structure"))))
          (excluding (clinical_finding (finding_site (snomed_concept "Structure of mouth and/or pharynx" "body structure"))))
          (excluding (clinical_finding (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure"))))
        )
        (check_for
          (clinical_finding (snomed_concept "Weakness of face muscles" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "New" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
          (clinical_finding (snomed_concept "Muscle weakness of upper limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "New" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
          (clinical_finding (snomed_concept "Weakness of muscle of lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "New" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
          (clinical_finding (snomed_concept "Numbness of face" "finding"))
          (clinical_finding (snomed_concept "Numbness of limbs" "finding"))
          (clinical_finding (snomed_concept "Difficulty talking" "finding"))
          (clinical_finding (snomed_concept "Visual disturbance" "disorder"))
          (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
          (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
          (clinical_finding (snomed_concept "Difficulty breathing" "finding"))
          (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
          (clinical_finding (snomed_concept "Collapse" "finding"))
          (clinical_finding (snomed_concept "Abdominal pain" "finding"))
          (clinical_finding (snomed_concept "Vomiting" "disorder"))
          (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
          (clinical_finding (snomed_concept "Blood in urine" "finding"))
          (clinical_finding (snomed_concept "Proteinuria" "finding"))
          (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "New" "qualifier value")))
          (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
          (clinical_finding (snomed_concept "Cellulitis of face" "disorder"))
        )
      )
    `,
      task,
    )

    assert(urgent_face_symptom_task.due_to.atom === 'finding')
    assert(urgent_face_symptom_task.due_to.excluding.length)
  })

  describe('a (no …) due_to', () => {
    const DIABETES = '(snomed_concept "Diabetes mellitus" "disorder")'

    it('is a finding insert marked negative, with no value, that a Yes finding is not', () => {
      const [no_finding, ...rest] = dueToInsert(parseWithSchema(`(no (clinical_finding ${DIABETES}))`, any_query_evidence))
      assertEquals(rest.length, 0)
      assert(no_finding.type === 'finding')
      assertEquals(no_finding.negative, true)
      // The parsed node's value is No; that is what negative says, so the due_to stores none
      assertEquals(no_finding.value_snomed_concept, null)
      assertEquals(no_finding.is_somehow_qualified, false)
      assertEquals(no_finding.always_applies_if_present, true)
      assertEquals(no_finding.history, 'this_encounter')
      assertEquals(no_finding.specific_snomed_concept, { atom: 'snomed_concept', name: 'Diabetes mellitus', category: 'disorder' })

      const [finding, ...others] = dueToInsert(parseWithSchema(`(clinical_finding ${DIABETES})`, any_query_evidence))
      assertEquals(others.length, 0)
      assert(finding.type === 'finding')
      assertEquals(finding.negative, false)
    })

    it('is somehow qualified, and does not always apply, when it carries a qualifier', () => {
      const [no_finding] = dueToInsert(
        parseWithSchema(
          `(no (clinical_finding ${DIABETES} (qualifier (snomed_concept "Known present" "qualifier value"))))`,
          any_query_evidence,
        ),
      )
      assert(no_finding.type === 'finding')
      assertEquals(no_finding.negative, true)
      assertEquals(no_finding.is_somehow_qualified, true)
      assertEquals(no_finding.always_applies_if_present, false)
    })

    it('keeps the history of the finding it negates', () => {
      const [no_finding] = dueToInsert(parseWithSchema(`(no (history (clinical_finding ${DIABETES})))`, any_query_evidence))
      assert(no_finding.type === 'finding')
      assertEquals(no_finding.negative, true)
      assertEquals(no_finding.history, 'ever')
    })

    it('inside an and stays negative and does not always apply', () => {
      const inserts = dueToInsert(
        parseWithSchema(
          `(and (clinical_finding (snomed_concept "Cough" "finding")) (no (clinical_finding ${DIABETES})))`,
          any_query_evidence,
        ),
      )
      assertEquals(inserts.map((insert) => [insert.type, insert.negative, insert.always_applies_if_present]), [
        ['finding', false, false],
        ['finding', true, false],
      ])
    })
  })

  it.skip('TODO: handle common symptoms by finding site differently', () => {
    const urgent_face_symptom_task = getRuleByDescription('Check for urgent face symptom conditions')
    assert(urgent_face_symptom_task.due_to.atom === 'finding')
    assert(urgent_face_symptom_task.due_to.excluding.length)
  })

  /*
    The due_to tables hold the whole predicate of each due_to, so the matcher never reads an
    s_expression. A due_to whose shape they cannot hold is refused rather than over-matched.
  */
  describe('refuses a due_to the due_to tables cannot hold whole', () => {
    const refuses = (s_expression: string, message: string) =>
      assertThrows(() => dueToInsert(parseWithSchema(s_expression, any_query_evidence)), Error, message)

    it('excluding a negative finding', () => {
      refuses(
        '(clinical_finding (snomed_concept "Wound" "disorder") (excluding (no (clinical_finding (snomed_concept "Bite - wound" "disorder")))))',
        'can only exclude a plain finding',
      )
    })

    it('excluding from a finding site', () => {
      refuses(
        '(finding (snomed_concept "Clinical finding" "finding") (finding_site (snomed_concept "Nasal structure" "body structure")) (excluding (clinical_finding (snomed_concept "Rhinitis" "disorder"))))',
        'A finding site due_to cannot exclude',
      )
    })

    it('an evaluation of something', () => {
      refuses(
        '(evaluation (snomed_concept "Diagnosis" "observable entity") (snomed_concept "Diabetes mellitus" "disorder") (evaluates (clinical_finding (snomed_concept "Nausea" "finding"))))',
        'cannot say what an evaluation evaluates',
      )
    })

    it('an onset of a finding with a value', () => {
      refuses(
        '(>= (onset (finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Nausea" "finding") (snomed_concept "Severe (severity modifier)" "qualifier value"))) (time_ago 1 day))',
        'cannot have a value',
      )
    })
  })
})
