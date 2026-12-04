import { afterAll } from 'std/testing/bdd.ts'
import { sql } from 'kysely'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { NO_QUALIFIER } from '../../shared/snomed_concepts.ts'

/*
  S1 of docs/superpowers/plans/2026-11-30-due-to-no-findings.md. The table is read with raw SQL
  because it is not in db.d.ts until Will runs db:rebuild and db:codegen (plan Task 2).
*/
describeParallel('due_to_no_findings (seeded)', () => {
  afterAll(() => db.destroy())

  itParallel('S1: every (no …) due_to is in due_to_no_findings and not in due_to_findings', async () => {
    const { rows } = await sql<{ s_expression: string; in_no: boolean; in_findings: boolean }>`
      select due_to.s_expression,
             exists(select 1 from due_to_no_findings where due_to_no_findings.id = due_to.id) as in_no,
             exists(select 1 from due_to_findings where due_to_findings.id = due_to.id) as in_findings
      from due_to
      where due_to.s_expression like '(no %'
    `.execute(db)
    assertEquals(rows.length > 0, true, 'the seed holds (no …) due_tos')
    assertEquals(rows.filter((row) => !row.in_no).map((row) => row.s_expression), [], 'missing from due_to_no_findings')
    assertEquals(rows.filter((row) => row.in_findings).map((row) => row.s_expression), [], 'still in due_to_findings')
  })

  itParallel('S1b: due_to_no_findings holds only (no …) due_tos', async () => {
    const { rows } = await sql<{ s_expression: string }>`
      select due_to.s_expression
      from due_to_no_findings
      inner join due_to on due_to.id = due_to_no_findings.id
      where due_to.s_expression not like '(no %'
    `.execute(db)
    assertEquals(rows.map((row) => row.s_expression), [])
  })

  itParallel('S1c: no due_to_findings row has the value No', async () => {
    const { rows } = await sql<{ id: string }>`
      select id from due_to_findings where value_snomed_concept_id = ${NO_QUALIFIER.id}
    `.execute(db)
    assertEquals(rows.length, 0)
  })

  itParallel('S1d: a qualified (no X (qualifier Q)) due_to is somehow qualified and has its qualifier row', async () => {
    const { rows } = await sql<{ s_expression: string; is_somehow_qualified: boolean; qualifiers: string }>`
      select due_to.s_expression,
             due_to_no_findings.is_somehow_qualified,
             (select count(*) from due_to_qualifiers where due_to_qualifiers.due_to_id = due_to.id)::text as qualifiers
      from due_to_no_findings
      inner join due_to on due_to.id = due_to_no_findings.id
      where due_to.s_expression like '(no %(qualifier%'
    `.execute(db)
    assertEquals(rows.length > 0, true, 'the seed holds qualified (no …) due_tos')
    for (const row of rows) {
      assertEquals(row.is_somehow_qualified, true, row.s_expression)
      assertEquals(Number(row.qualifiers) > 0, true, row.s_expression)
    }
  })
})
