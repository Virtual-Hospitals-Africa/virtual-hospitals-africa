import { Kysely, sql } from 'kysely'
import type { DB } from '../../db.d.ts'

// Tells listening app servers a message was sent, and to whom, so pages open in a browser can show it live
export async function up(db: Kysely<DB>) {
  await sql`
    CREATE OR REPLACE FUNCTION notify_message_inserted()
    RETURNS TRIGGER AS $$
    BEGIN
      PERFORM pg_notify('message_inserted', json_build_object(
        'id', NEW.id,
        'thread_id', NEW.thread_id,
        -- Who is in the thread, so each server hands the message to their open pages
        'employment_ids', (
          SELECT coalesce(json_agg(DISTINCT row_id), '[]'::json)
          FROM message_thread_participants
          WHERE thread_id = NEW.thread_id AND table_name = 'employment'
        )
      )::text);
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `.execute(db)

  await sql`
    CREATE TRIGGER message_inserted_trigger
    AFTER INSERT ON messages
    FOR EACH ROW
    EXECUTE FUNCTION notify_message_inserted();
  `.execute(db)
}

export async function down(db: Kysely<DB>) {
  await sql`DROP TRIGGER IF EXISTS message_inserted_trigger ON messages`.execute(db)
  await sql`DROP FUNCTION IF EXISTS notify_message_inserted`.execute(db)
}
