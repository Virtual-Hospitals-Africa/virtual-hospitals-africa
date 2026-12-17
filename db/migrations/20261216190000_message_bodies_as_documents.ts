import { Kysely, sql } from 'kysely'
import type { DB } from '../../db.d.ts'

// TODO: fold into 20230129024001_messages.ts and 20251107191200_message_drafts.ts at the next db:rebuild.
// Kept separate so it could be applied without rolling back the snomed migrations after those.

// Existing plain text bodies become a document of one paragraph
const TEXT_AS_DOCUMENT = sql`CASE WHEN body = '' THEN '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb
  ELSE jsonb_build_object('type', 'doc', 'content', jsonb_build_array(
    jsonb_build_object('type', 'paragraph', 'content', jsonb_build_array(jsonb_build_object('type', 'text', 'text', body)))
  )) END`

export async function up(db: Kysely<DB>) {
  // A message's body is a TipTap document with mentions inline, and its plain text for previews and search
  await db.schema.alterTable('messages')
    .addColumn('body_text', 'text', (col) => col.notNull().defaultTo(''))
    .execute()
  await sql`UPDATE messages SET body_text = body`.execute(db)
  await db.schema.alterTable('messages')
    .alterColumn('body_text', (col) => col.dropDefault())
    .execute()
  await sql`ALTER TABLE messages ALTER COLUMN body TYPE jsonb USING ${TEXT_AS_DOCUMENT}`.execute(db)
  await sql`ALTER TABLE message_drafts ALTER COLUMN body TYPE jsonb USING ${TEXT_AS_DOCUMENT}`.execute(db)
}

export async function down(db: Kysely<DB>) {
  await sql`ALTER TABLE message_drafts ALTER COLUMN body TYPE text USING body::text`.execute(db)
  await sql`ALTER TABLE messages ALTER COLUMN body TYPE text USING body_text`.execute(db)
  await db.schema.alterTable('messages')
    .dropColumn('body_text')
    .execute()
}
