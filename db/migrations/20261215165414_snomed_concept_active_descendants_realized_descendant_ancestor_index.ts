import { Kysely } from 'kysely'
import type { DB } from '../../db.d.ts'

/*
  Lookups by descendant_id, as in "is any ancestor of this concept asked about by a rule?", read
  the ancestor_id straight from the index rather than visiting the table for each ancestor. The
  primary key (ancestor_id, descendant_id) already serves lookups the other way around.

  It replaces the index on descendant_id alone, which it covers.
*/
export async function up(db: Kysely<DB>) {
  await db.schema
    .createIndex('snomed_concept_active_descendants_realized_descendant_ancestor')
    .on('snomed_concept_active_descendants_realized')
    .columns(['descendant_id', 'ancestor_id'])
    .execute()

  await db.schema
    .dropIndex('idx_snomed_concept_active_descendants_realized_descendant_id')
    .execute()
}

export async function down(db: Kysely<DB>) {
  await db.schema
    .createIndex('idx_snomed_concept_active_descendants_realized_descendant_id')
    .on('snomed_concept_active_descendants_realized')
    .column('descendant_id')
    .execute()

  await db.schema
    .dropIndex('snomed_concept_active_descendants_realized_descendant_ancestor')
    .execute()
}
