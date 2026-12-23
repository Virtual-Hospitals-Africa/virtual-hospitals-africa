import { generateText, getSchema } from '@tiptap/core'
import { Node } from '@tiptap/pm/model'
import { MessageBody } from '../shared/message_body.ts'
import { MESSAGE_BODY_EXTENSIONS } from '../shared/message_body_extensions.ts'
import { MessageContents, messageContentsFromDocument } from '../shared/message_contents.ts'
import { assertOr400 } from '../util/assertOr.ts'

const MESSAGE_BODY_SCHEMA = getSchema(MESSAGE_BODY_EXTENSIONS)

function mentionKinds(node: MessageBody): unknown[] {
  return [...(node.type === 'mention' ? [node.attrs?.kind] : []), ...(node.content ?? []).flatMap(mentionKinds)]
}

/**
 * A message body posted by a client, which the form parser has already read from JSON, checked against
 * the editor's schema so that only nodes we know how to render are stored. Returned with its plain text for
 * previews and search, and as the contents a sent message stores. The document itself is what a draft keeps.
 */
export function parseMessageBody(body: MessageBody): { body: MessageBody; body_text: string; contents: MessageContents } {
  assertOr400(body.type === 'doc', 'Message body must be a document')
  // Throws on any node or mark the editor can't produce
  Node.fromJSON(MESSAGE_BODY_SCHEMA, body).check()
  assertOr400(mentionKinds(body).every((kind) => kind === 'finding'), 'Only patient findings can be mentioned')
  return { body, body_text: messageBodyText(body), contents: messageContentsFromDocument(body) }
}

export function messageBodyText(body: MessageBody): string {
  return generateText(body, MESSAGE_BODY_EXTENSIONS, { blockSeparator: '\n' }).trim()
}
