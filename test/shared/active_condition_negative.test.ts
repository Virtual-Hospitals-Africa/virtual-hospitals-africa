import { describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assertNotEquals } from 'std/assert/assert_not_equals.ts'
import { asResult } from '../../util/asResult.ts'
import { parseWithSchema } from '../../shared/s_expression.ts'
import { any_query_evidence } from '../../shared/s_expression_schemas.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { dueToInsert } from '../../shared/rules.ts'
import { allPositiveEvidenceToLookFor } from '../../db/models/s_expression_evidence.ts'

/*
  Language and due_to rows of (no (active (condition X))); rows L1 to L6 of
  docs/superpowers/plans/2026-11-30-due-to-no-findings.md. The node is a condition with `negative: true`;
  `(no (condition X))` is the same as `(no (active (condition X)))` because a bare condition is active.
*/

const X = '(snomed_concept "Diabetes mellitus" "disorder")'
const Q = '(clinical_finding (snomed_concept "Cough" "finding"))'

type Loose = Record<string, unknown>
const parse = (s_expression: string) => parseWithSchema(s_expression, any_query_evidence) as unknown as Loose

describe('(no (active (condition X)))', () => {
  it('L1: parses to a condition with negative: true, the positive form to negative: false, and each prints back as the form it was parsed from', () => {
    const negative = parse(`(no (active (condition ${X})))`)
    assertEquals(negative.atom, 'condition')
    assertEquals(negative.negative, true)
    assertEquals(negative.history, 'active')
    assertEquals(inverseSExpression(negative as never), `(no (active (condition ${X})))`)

    const positive = parse(`(active (condition ${X}))`)
    assertEquals(positive.atom, 'condition')
    assertEquals(positive.negative, false)
    assertEquals(positive.history, 'active')
    assertEquals(inverseSExpression(positive as never), `(active (condition ${X}))`)
  })

  it('L1b: the negative and positive forms print differently, as evidence is keyed by the printed form', () => {
    const negative = inverseSExpression(parse(`(no (active (condition ${X})))`) as never)
    const positive = inverseSExpression(parse(`(active (condition ${X}))`) as never)
    assertNotEquals(negative, positive)
  })

  it('L1c: a bare condition is active, so (no (condition X)) is (no (active (condition X)))', () => {
    assertEquals(parse(`(no (condition ${X}))`), parse(`(no (active (condition ${X})))`))
    assertEquals(parse(`(condition ${X})`), parse(`(active (condition ${X}))`))
    assertEquals(inverseSExpression(parse(`(no (condition ${X}))`) as never), `(no (active (condition ${X})))`)
  })

  it('L1d: the history level survives the negative form, in both directions', () => {
    const negative = parse(`(no (history (condition ${X})))`)
    assertEquals(negative.negative, true)
    assertEquals(negative.history, 'ever')
    assertEquals(inverseSExpression(negative as never), `(no (history (condition ${X})))`)

    const positive = parse(`(history (condition ${X}))`)
    assertEquals(positive.negative, false)
    assertEquals(positive.history, 'ever')
    assertEquals(inverseSExpression(positive as never), `(history (condition ${X}))`)
  })

  it('L1e: parsing what a node prints gives the node back', () => {
    for (
      const s_expression of [
        `(no (active (condition ${X})))`,
        `(no (history (condition ${X})))`,
        `(active (condition ${X}))`,
        `(active (condition ${X} possible))`,
        `(history (condition ${X}))`,
      ]
    ) {
      const node = parse(s_expression)
      assertEquals(parse(inverseSExpression(node as never)), node, s_expression)
    }
  })

  it('L1f: both polarities in one expression are kept apart', () => {
    const rule = parse(`(and (active (condition ${X})) (no (active (condition ${X}))))`)
    const [positive, negative] = rule.expressions as Loose[]
    assertEquals(positive.negative, false)
    assertEquals(negative.negative, true)
    assertEquals(
      inverseSExpression(rule as never),
      `(and (active (condition ${X})) (no (active (condition ${X}))))`,
    )
  })

  it('L2: a condition is one due_to of its own, carrying its polarity and history, not an expansion', () => {
    const forms = [
      [`(active (condition ${X}))`, false, 'active'],
      [`(no (active (condition ${X})))`, true, 'active'],
      [`(history (condition ${X}))`, false, 'ever'],
      [`(no (history (condition ${X})))`, true, 'ever'],
    ] as const
    for (const [s_expression, negative, history] of forms) {
      const inserts = dueToInsert(parse(s_expression) as never) as unknown as Loose[]
      assertEquals(inserts.length, 1, s_expression)
      assertEquals(inserts[0].type, 'condition', s_expression)
      assertEquals(inserts[0].s_expression, s_expression)
      assertEquals(inserts[0].negative, negative, s_expression)
      assertEquals(inserts[0].history, history, s_expression)
      assertEquals(inserts[0].possible, false, s_expression)
      assertEquals(inserts[0].always_applies_if_present, true, s_expression)
    }
  })

  it('L2b: possible is carried by a positive condition', () => {
    const [insert] = dueToInsert(parse(`(active (condition ${X} possible))`) as never) as unknown as Loose[]
    assertEquals(insert.type, 'condition')
    assertEquals(insert.possible, true)
  })

  it('L5: (no (active (condition X possible))) is a parse error', () => {
    const result = asResult(() => parse(`(no (active (condition ${X} possible)))`))
    assert(!result.success)
  })

  it('L5b: (no (no (condition X))) is a parse error, the node cannot be negated twice', () => {
    const result = asResult(() => parse(`(no (no (condition ${X})))`))
    assert(!result.success)
  })

  it('L6: allPositiveEvidenceToLookFor yields the positive form of the negative node, as it does for (no X)', () => {
    const rule = parse(`(and ${Q} (no (active (condition ${X}))))`)
    const positive = [...allPositiveEvidenceToLookFor(rule as never)] as unknown as Loose[]
    assert(positive.length > 0, 'the Cough clause is positive evidence')
    const conditions = positive.filter((node) => node.atom === 'condition')
    assertEquals(conditions.length, 1)
    assertEquals(conditions[0].negative, false)
    assertEquals(inverseSExpression(conditions[0] as never), `(active (condition ${X}))`)
  })

  it('L3: dueToInsert of (and Q (no (active (condition X)))) gives Q and one negative condition, neither always applying', () => {
    const inserts = dueToInsert(parse(`(and ${Q} (no (active (condition ${X}))))`) as never) as unknown as Loose[]
    assertEquals(inserts.map((insert) => [insert.type, insert.negative, insert.always_applies_if_present]), [
      ['finding', false, false],
      ['condition', true, false],
    ])
    assertEquals(inserts[1].history, 'active')
    assertEquals(inserts[1].s_expression, `(no (active (condition ${X})))`)
  })

  it('L4: dueToInsert of (no (clinical_finding X)) gives one negative insert for this encounter only', () => {
    const inserts = dueToInsert(parse(`(no (clinical_finding ${X}))`) as never) as unknown as Loose[]
    assertEquals(inserts.length, 1)
    assertEquals(inserts[0].type, 'finding')
    assertEquals(inserts[0].negative, true)
    assertEquals(inserts[0].history, 'this_encounter')
  })

  it('L4b: a qualified (no X (qualifier Q)) is somehow qualified; a bare one is not', () => {
    const bare = dueToInsert(parse(`(no (clinical_finding ${X}))`) as never) as unknown as Loose[]
    const qualified = dueToInsert(
      parse(`(no (clinical_finding ${X} (qualifier (snomed_concept "Known present" "qualifier value"))))`) as never,
    ) as unknown as Loose[]
    assertEquals(bare[0].is_somehow_qualified, false)
    assertEquals(qualified[0].negative, true)
    assertEquals(qualified[0].is_somehow_qualified, true)
  })
})
