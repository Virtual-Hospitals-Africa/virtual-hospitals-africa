import { Kysely, sql } from 'kysely'
import type { DB } from '../../db.d.ts'

// TODO: fold into 20230129024001_messages.ts at the next db:rebuild.
// Whoever writes a message has read it. Sending now records that; this records it for messages sent before.

export async function up(db: Kysely<DB>) {
  await sql`
    INSERT INTO message_reads (message_id, participant_id)
    SELECT messages.id, messages.sender_participant_id
      FROM messages
     WHERE messages.sender_participant_id IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM message_reads
          WHERE message_reads.message_id = messages.id
            AND message_reads.participant_id = messages.sender_participant_id
       )
  `.execute(db)
}

// Not undone: a sender having read their own message is true either way
export async function down(_db: Kysely<DB>) {}
