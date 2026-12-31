import { IdSelection, TrxOrDbOrQueryCreator } from '../../types.ts'
import { jsonArrayFrom } from '../helpers.ts'
import { events } from './events.ts'
import { base, QueryResult } from './_base.ts'
import isString from '../../util/isString.ts'
import { assertOr400 } from '../../util/assertOr.ts'
import { MessageContents, messageContentsFromText } from '../../shared/message_contents.ts'

function baseQuery(
  trx: TrxOrDbOrQueryCreator,
  opts: { thread_id?: string | string[] | IdSelection },
) {
  return trx
    .selectFrom('messages')
    .orderBy('messages.created_at', 'desc')
    .selectAll('messages')
    .select((eb) => [
      eb.ref('messages.body').$castTo<MessageContents>().as('body'),
      jsonArrayFrom(
        eb.selectFrom('message_reads')
          .whereRef('message_reads.message_id', '=', 'messages.id')
          .select([
            'message_reads.participant_id',
            'message_reads.created_at as read_at',
          ]),
      ).as('reads'),
    ])
    .$if(!!opts.thread_id, (qb) =>
      qb.where(
        'messages.thread_id',
        isString(opts.thread_id) ? '=' : 'in',
        opts.thread_id!,
      ))
}

export type IntermediateMessage = QueryResult<typeof baseQuery>

export const messages = base({
  top_level_table: 'messages' as const,
  baseQuery,
  formatResult: (x: IntermediateMessage): IntermediateMessage => x,
  async send(
    trx: TrxOrDbOrQueryCreator,
    { id, thread_id, sender_participant_id, contents, body_text }: {
      // Chosen by the browser, so the message it shows while sending is the one that arrives live
      id?: string
      thread_id: string
      contents: MessageContents
      body_text: string
      sender_participant_id: string | IdSelection
    },
  ) {
    const message = await trx.insertInto('messages')
      .values({
        id,
        thread_id,
        // pg would send an array as a Postgres array rather than JSON
        body: JSON.stringify(contents),
        body_text,
        sender_participant_id,
      })
      .onConflict((oc) => oc.column('id').doNothing())
      .returningAll()
      .executeTakeFirst()

    // A retry of a message that was sent, though the browser never heard so, sends nothing more
    if (!message) {
      const sent = await trx.selectFrom('messages').where('id', '=', id!).selectAll().executeTakeFirstOrThrow()
      assertOr400(sent.thread_id === thread_id, 'A message with this id was sent elsewhere')
      return sent
    }

    // Whoever writes a message has read it
    if (message.sender_participant_id) {
      await trx.insertInto('message_reads')
        .values({ message_id: message.id, participant_id: message.sender_participant_id })
        .onConflict((oc) => oc.columns(['message_id', 'participant_id']).doNothing())
        .execute()
    }

    await events.insert(trx, {
      type: 'MessageSend',
      data: {
        message_id: message.id,
      },
    })
    return message
  },
  sendFromSystem(
    trx: TrxOrDbOrQueryCreator,
    { body, ...values }: {
      thread_id: string
      body: string
      created_at?: Date
    },
  ) {
    return trx.insertInto('messages')
      .values({
        ...values,
        body: JSON.stringify(messageContentsFromText(body)),
        body_text: body,
        is_from_system: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow()
  },
})
