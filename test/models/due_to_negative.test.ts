import { afterAll } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { NO_QUALIFIER } from '../../shared/snomed_concepts.ts'

/*
  S1 of docs/superpowers/plans/2026-11-30-due-to-no-findings.md. A (no X) due_to is a due_to_findings
  row whose due_to has negative = true and whose value is null (the value No is what negative says).
*/
describeParallel('negative due_tos (seeded)', () => {
  afterAll(() => db.destroy())

  itParallel('S1: every (no …) due_to is negative, and only those are', async () => {
    const due_tos = await db.selectFrom('due_to').select(['s_expression', 'negative']).execute()
    const no_due_tos = due_tos.filter((due_to) => due_to.s_expression.startsWith('(no '))
    assertEquals(no_due_tos.length > 0, true, 'the seed holds (no …) due_tos')
    assertEquals(no_due_tos.filter((due_to) => !due_to.negative).map((due_to) => due_to.s_expression), [], 'a (no …) due_to that is not negative')
    assertEquals(
      due_tos.filter((due_to) => due_to.negative && !due_to.s_expression.startsWith('(no ')).map((due_to) => due_to.s_expression),
      [],
      'a negative due_to that is not a (no …)',
    )
  })

  itParallel('S1b: every negative due_to is a due_to_findings row with no value, or a due_to_conditions row', async () => {
    const negative = await db.selectFrom('due_to')
      .leftJoin('due_to_findings', 'due_to_findings.id', 'due_to.id')
      .leftJoin('due_to_conditions', 'due_to_conditions.id', 'due_to.id')
      .where('due_to.negative', '=', true)
      .select([
        'due_to.s_expression',
        'due_to_findings.id as finding_id',
        'due_to_findings.value_snomed_concept_id',
        'due_to_conditions.id as condition_id',
      ])
      .execute()
    assertEquals(
      negative.filter((row) => !row.finding_id && !row.condition_id).map((row) => row.s_expression),
      [],
      'a negative due_to that is neither a finding nor a condition',
    )
    assertEquals(negative.filter((row) => row.value_snomed_concept_id !== null).map((row) => row.s_expression), [], 'a negative due_to with a value')
  })

  itParallel('S1c: no due_to_findings row has the value No', async () => {
    const rows = await db.selectFrom('due_to_findings')
      .where('value_snomed_concept_id', '=', NO_QUALIFIER.id)
      .select('id')
      .execute()
    assertEquals(rows.length, 0)
  })

  itParallel('S1d: a qualified (no X (qualifier Q)) due_to is somehow qualified and has its qualifier row', async () => {
    const rows = await db.selectFrom('due_to')
      .innerJoin('due_to_findings', 'due_to_findings.id', 'due_to.id')
      .where('due_to.negative', '=', true)
      .where('due_to.s_expression', 'like', '(no %(qualifier%')
      .select((eb) => [
        'due_to.s_expression',
        'due_to_findings.is_somehow_qualified',
        eb.selectFrom('due_to_qualifiers')
          .whereRef('due_to_qualifiers.due_to_id', '=', 'due_to.id')
          .select((eb) => eb.fn.countAll<string>().as('count'))
          .as('qualifiers'),
      ])
      .execute()
    assertEquals(rows.length > 0, true, 'the seed holds qualified (no …) due_tos')
    for (const row of rows) {
      assertEquals(row.is_somehow_qualified, true, row.s_expression)
      assertEquals(Number(row.qualifiers) > 0, true, row.s_expression)
    }
  })
})
