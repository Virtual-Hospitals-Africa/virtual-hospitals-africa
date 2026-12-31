import type { JSONContent } from '@tiptap/core'

// What a message can mention, so a chip can say what it is
export type MessageMentionKind = 'encounter' | 'finding' | 'diagnosis' | 'concept'

export type MessageMentionAttrs = {
  kind: MessageMentionKind
  id: string
  label: string
}

// A message body is one TipTap document, with mentions inline by kind and id
export type MessageBody = JSONContent

export function messageBodyFromText(text: string): MessageBody {
  return {
    type: 'doc',
    // Forms send a textarea's line breaks as \r\n
    content: text.split(/\r\n|\r|\n/).map((line) => line ? { type: 'paragraph', content: [{ type: 'text', text: line }] } : { type: 'paragraph' }),
  }
}

// Ends in a space, ready to type after
export function messageBodyFromMention(attrs: MessageMentionAttrs): MessageBody {
  return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'mention', attrs }, { type: 'text', text: ' ' }] }] }
}

export const MENTION_DRAG_TYPE = 'application/x-vha-mention'

// A patient record as something a message can mention. Evaluations are diagnoses; the rest are findings.
export function recordMention(record: { id: string; type: string; displays: { full: string } }): MessageMentionAttrs {
  return {
    kind: record.type === 'evaluation' ? 'diagnosis' : 'finding',
    id: record.id,
    label: record.displays.full,
  }
}
