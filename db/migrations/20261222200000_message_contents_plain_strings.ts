import { Kysely, sql } from 'kysely'
import type { DB } from '../../db.d.ts'

// TODO: fold into 20261216190000_message_bodies_as_documents.ts at the next db:rebuild, with 20261222190000_message_contents.ts.
// Contents as Will sketched them: plain text as a string, and a list item as one block, or an array of blocks
// when it holds several. Rewrites messages stored by 20261222190000, where every text was a text block and
// every list item an array. Contents already in this shape are left as they are.

type Block = string | Block[] | { type: string; bold?: boolean; italics?: boolean; text?: string; items?: Block[] }

function asOneBlock(blocks: Block[]): Block {
  const [only, ...rest] = blocks
  return only !== undefined && !rest.length ? only : blocks
}

function rewritten(block: Block): Block {
  if (typeof block === 'string') return block
  if (Array.isArray(block)) return block.map(rewritten)
  if (block.type === 'text' && !block.bold && !block.italics) return block.text ?? ''
  if (block.type === 'list') {
    return { ...block, items: (block.items ?? []).map((item) => Array.isArray(item) ? asOneBlock(item.map(rewritten)) : rewritten(item)) }
  }
  return block
}

export async function up(db: Kysely<DB>) {
  const sent = await sql<{ id: string; body: Block[] }>`SELECT id, body FROM messages WHERE jsonb_typeof(body) = 'array'`.execute(db)
  for (const { id, body } of sent.rows) {
    const contents = body.map(rewritten)
    if (JSON.stringify(contents) === JSON.stringify(body)) continue
    await sql`UPDATE messages SET body = ${JSON.stringify(contents)}::jsonb WHERE id = ${id}`.execute(db)
  }
}

// Not undone: no code reads the earlier shape
export async function down(_db: Kysely<DB>) {}
