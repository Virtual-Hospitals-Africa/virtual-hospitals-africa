import { Kysely, sql } from 'kysely'
import type { DB } from '../../db.d.ts'
import { MessageBody, messageBodyFromText } from '../../shared/message_body.ts'
import { messageContentsFromDocument } from '../../shared/message_contents.ts'

// TODO: fold into 20261216190000_message_bodies_as_documents.ts at the next db:rebuild.
// A sent message's body was the editor's TipTap document; it is now the contents of shared/message_contents.ts.
// Drafts keep the document, as that is what the editor reopens.

export async function up(db: Kysely<DB>) {
  const sent = await sql<{ id: string; body: MessageBody }>`SELECT id, body FROM messages WHERE body->>'type' = 'doc'`.execute(db)
  for (const { id, body } of sent.rows) {
    await sql`UPDATE messages SET body = ${JSON.stringify(messageContentsFromDocument(body))}::jsonb WHERE id = ${id}`.execute(db)
  }
}

// Back to a document of the message's plain text, as a linked record's label isn't stored
export async function down(db: Kysely<DB>) {
  const sent = await sql<{ id: string; body_text: string }>`SELECT id, body_text FROM messages WHERE jsonb_typeof(body) = 'array'`.execute(db)
  for (const { id, body_text } of sent.rows) {
    await sql`UPDATE messages SET body = ${JSON.stringify(messageBodyFromText(body_text))}::jsonb WHERE id = ${id}`.execute(db)
  }
}
