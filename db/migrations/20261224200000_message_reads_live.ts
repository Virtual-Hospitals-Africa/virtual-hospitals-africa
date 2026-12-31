import { Kysely, sql } from 'kysely'
import type { DB } from '../../db.d.ts'

// A participant reads a message once, and their open pages hear when what they've read in a thread changes,
// so the thread's row in the inbox and the Messaging link's bubble on each of them stay right
export async function up(db: Kysely<DB>) {
  // Two pages marking the same message read at once each wrote a read; the first stands
  await sql`
    DELETE FROM message_reads AS later
    USING message_reads AS earlier
    WHERE later.message_id = earlier.message_id
      AND later.participant_id = earlier.participant_id
      AND (later.created_at, later.id) > (earlier.created_at, earlier.id)
  `.execute(db)

  await db.schema.alterTable('message_reads')
    .addUniqueConstraint('message_reads_once_per_participant', ['message_id', 'participant_id'])
    .execute()

  // Postgres delivers identical payloads once per transaction, so marking a whole thread read notifies once
  await sql`
    CREATE OR REPLACE FUNCTION notify_message_reads_changed()
    RETURNS TRIGGER AS $$
    DECLARE
      changed message_reads;
    BEGIN
      changed := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
      PERFORM pg_notify('message_reads_changed', json_build_object(
        'thread_id', (SELECT thread_id FROM messages WHERE id = changed.message_id),
        'employment_ids', (
          SELECT coalesce(json_agg(row_id), '[]'::json)
          FROM message_thread_participants
          WHERE id = changed.participant_id AND table_name = 'employment'
        )
      )::text);
      RETURN NULL;
    END;
    $$ LANGUAGE plpgsql;
  `.execute(db)

  await sql`
    CREATE TRIGGER message_reads_changed_trigger
    AFTER INSERT OR DELETE ON message_reads
    FOR EACH ROW
    EXECUTE FUNCTION notify_message_reads_changed();
  `.execute(db)
}

export async function down(db: Kysely<DB>) {
  await sql`DROP TRIGGER IF EXISTS message_reads_changed_trigger ON message_reads`.execute(db)
  await sql`DROP FUNCTION IF EXISTS notify_message_reads_changed`.execute(db)
  await db.schema.alterTable('message_reads').dropConstraint('message_reads_once_per_participant').execute()
}
