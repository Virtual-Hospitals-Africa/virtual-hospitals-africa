import { describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { asResult } from '../../util/asResult.ts'
import { parseWithSchema } from '../../shared/s_expression.ts'
import { any_query_evidence } from '../../shared/s_expression_schemas.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { conditionAsOr } from '../../shared/s_expression_condition_as_or.ts'
import { dueToInsert } from '../../shared/rules.ts'
import { allPositiveEvidenceToLookFor } from '../../db/models/s_expression_evidence.ts'

/*
  Language, expansion and due_to rows of (no (active_condition X)); rows L1 to L6 of
  docs/superpowers/plans/2026-11-30-due-to-no-findings.md. `negative` is not on the types until plan
  Task 1, so the nodes are read through a loose type here.
*/

const X = '(snomed_concept "Diabetes mellitus" "disorder")'
const Q = '(clinical_finding (snomed_concept "Cough" "finding"))'

type Loose = Record<string, unknown>
const parse = (s_expression: string) => parseWithSchema(s_expression, any_query_evidence) as unknown as Loose

describe('(no (active_condition X))', () => {
  it('L1: parses to an active_condition with negative: true, the positive form to negative: false, and both print back identically', () => {
    const negative = parse(`(no (active_condition ${X}))`)
    assertEquals(negative.atom, 'active_condition')
    assertEquals(negative.negative, true)
    assertEquals(inverseSExpression(negative as never), `(no (active_condition ${X}))`)

    const positive = parse(`(active_condition ${X})`)
    assertEquals(positive.atom, 'active_condition')
    assertEquals(positive.negative, false)
    assertEquals(inverseSExpression(positive as never), `(active_condition ${X})`)
  })

  it('L2: the negative node expands to an or of No findings that look at any encounter; the positive expansion has no No', () => {
    const negative = conditionAsOr(parse(`(no (active_condition ${X}))`) as never) as unknown as Loose
    assertEquals(negative.atom, 'or')
    const disjuncts = negative.expressions as Loose[]
    assert(disjuncts.length >= 2, 'a clinical_finding No and the status-attribute No')
    for (const disjunct of disjuncts) {
      assertEquals(disjunct.atom, 'finding')
      assertEquals(disjunct.existence, 'No')
      assertEquals(disjunct.history, true)
    }

    const positive = conditionAsOr(parse(`(active_condition ${X})`) as never) as unknown as Loose
    const positive_disjuncts = positive.expressions as Loose[]
    assert(positive_disjuncts.every((disjunct) => disjunct.existence !== 'No'))
  })

  it('L5: (no (active_condition X possible)) is a parse error', () => {
    const result = asResult(() => parse(`(no (active_condition ${X} possible))`))
    assert(!result.success)
  })

  it('L6: allPositiveEvidenceToLookFor does not contain the negative node', () => {
    const rule = parse(`(and ${Q} (no (active_condition ${X})))`)
    const positive = [...allPositiveEvidenceToLookFor(rule as never)]
    assert(positive.length > 0, 'the Cough clause is positive evidence')
    assert(
      !positive.some((node) => (node as unknown as Loose).atom === 'active_condition' && (node as unknown as Loose).negative === true),
      'the negative active_condition is not positive evidence',
    )
  })

  it('L3: dueToInsert of (and Q (no (active_condition X))) gives two no_finding inserts that read any encounter', () => {
    const inserts = dueToInsert(parse(`(and ${Q} (no (active_condition ${X})))`) as never) as unknown as Loose[]
    const no_findings = inserts.filter((insert) => insert.type === 'no_finding')
    assertEquals(no_findings.length, 2)
    for (const insert of no_findings) {
      assertEquals(insert.history, true)
      assertEquals(insert.is_somehow_qualified, false)
      assertEquals(insert.always_applies_if_present, false)
    }
  })

  it('L4: dueToInsert of (no (clinical_finding X)) gives one no_finding insert for this encounter only', () => {
    const inserts = dueToInsert(parse(`(no (clinical_finding ${X}))`) as never) as unknown as Loose[]
    assertEquals(inserts.length, 1)
    assertEquals(inserts[0].type, 'no_finding')
    assertEquals(inserts[0].history, false)
  })

  it('L4b: a qualified (no X (qualifier Q)) is somehow qualified; a bare one is not', () => {
    const bare = dueToInsert(parse(`(no (clinical_finding ${X}))`) as never) as unknown as Loose[]
    const qualified = dueToInsert(
      parse(`(no (clinical_finding ${X} (qualifier (snomed_concept "Known present" "qualifier value"))))`) as never,
    ) as unknown as Loose[]
    assertEquals(bare[0].is_somehow_qualified, false)
    assertEquals(qualified[0].type, 'no_finding')
    assertEquals(qualified[0].is_somehow_qualified, true)
  })
})
