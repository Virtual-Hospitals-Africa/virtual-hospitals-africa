import { Kysely } from 'kysely'
import type { DB } from '../../db.d.ts'

// TODO: fold into 20230129024001_messages.ts at the next db:rebuild.

export async function up(db: Kysely<DB>) {
  // When a participant archived the thread: hidden from their inbox only, until someone writes in it again
  await db.schema.alterTable('message_thread_participants')
    .addColumn('archived_at', 'timestamptz')
    .execute()
}

export async function down(db: Kysely<DB>) {
  await db.schema.alterTable('message_thread_participants')
    .dropColumn('archived_at')
    .execute()
}
