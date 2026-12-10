import { Kysely } from 'kysely'
import type { DB } from '../../db.d.ts'

export async function up(db: Kysely<DB>) {
  await db.schema.createType('age_determination').asEnum(['adult', 'older child', 'younger child']).execute()
}

export async function down(db: Kysely<DB>) {
  await db.schema.dropType('age_determination').execute()
}
