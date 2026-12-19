import { sql } from 'kysely'
import { define } from '../define.ts'
import type { TrxOrDb } from '../../../types.ts'

const TABLE = 'snomed_concept_active_descendants_realized'

/*
  Every active concept paired with itself and each of its active descendants, built in one pass.

  The recursion uses `union` rather than `union all` so a descendant reachable by several paths, which
  is common as SNOMED concepts have many parents, is visited once per ancestor rather than once per path.

  Indexes other than the primary key are dropped for the load and rebuilt afterwards, as building them
  once over the finished table is far cheaper than maintaining them row by row. Rows go in primary key
  order so that index only ever appends.
*/
async function generate(trx: TrxOrDb) {
  const { rows: secondary_indexes } = await sql<{ indexname: string; indexdef: string }>`
    select indexname, indexdef
      from pg_indexes
     where schemaname = current_schema()
       and tablename = ${TABLE}
       and indexname not in (
         select conname from pg_constraint where conrelid = ${TABLE}::regclass
       )
  `.execute(trx)

  for (const { indexname } of secondary_indexes) {
    await sql`drop index ${sql.id(indexname)}`.execute(trx)
  }

  await sql`
    insert into snomed_concept_active_descendants_realized (ancestor_id, descendant_id)
    with recursive closure(ancestor_id, descendant_id) as (
      select id, id from snomed_concept where active

        union

      select closure.ancestor_id, sr.source_id
        from closure
        join snomed_relationship sr on sr.destination_id = closure.descendant_id
        join snomed_concept sc on sc.id = sr.source_id
       where sr.active
         and sc.active
         and sr.type_id = 116680003 -- "is a"
    )
    select ancestor_id, descendant_id
      from closure
     order by ancestor_id, descendant_id
  `.execute(trx)

  for (const { indexdef } of secondary_indexes) {
    await sql.raw(indexdef).execute(trx)
  }
}

export default define(
  [TABLE],
  // In a transaction so an interrupted load leaves the indexes as they were
  (trx) => trx.isTransaction ? generate(trx) : trx.transaction().execute(generate),
  { never_dump: true },
)
