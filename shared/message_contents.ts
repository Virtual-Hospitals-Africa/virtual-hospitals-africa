import type { MessageBody } from './message_body.ts'
import type { RenderedFindingRelativeToHealthWorker } from '../types.ts'

/*
  What a sent message stores: plain blocks, with a patient record linked only by id, so it is looked up
  live for whoever reads the message (still valid? may they see it?). Only patient findings for now.
  Blocks run inline; a line break is '\n' in text. A list stands on its own lines.
  Plain text is a string; text with a style is a text block. An array is a run of blocks shown inline,
  which is how a list item holds text and a record link together, e.g. ["Recheck ", { type: "patient_record_link", id }].
*/
export type MessageContentBlock =
  | string
  | { type: 'text'; bold: boolean; italics: boolean; text: string }
  | { type: 'link'; href: string; text: string }
  | { type: 'patient_record_link'; id: string }
  | { type: 'list'; ordered: boolean; items: MessageContentBlock[] }
  | MessageContentBlock[]

export type MessageContents = MessageContentBlock[]

// A linked record as a reader sees it, looked up when the message is shown.
// One the reader has no access to carries nothing of the record, not even its label.
export type LinkedRecord =
  | {
    visible: true
    label: string
    // As RecordInvalidReason in db/models/patient_records_base.ts, which shared code can't import
    invalid_reason: 'ENTERED_IN_ERROR' | 'ALTERED' | null
    // What clicking the link shows. Absent until the server has looked the record up, as for a message still sending.
    record?: RenderedFindingRelativeToHealthWorker
  }
  | { visible: false }

const text = (value: string, marks: { bold?: boolean; italics?: boolean } = {}): MessageContentBlock =>
  marks.bold || marks.italics ? { type: 'text', bold: !!marks.bold, italics: !!marks.italics, text: value } : value

const hasMark = (node: MessageBody, mark: string) => !!node.marks?.some(({ type }) => type === mark)

// Neighbouring text of the same style becomes one block
function merged(contents: MessageContents): MessageContents {
  return contents.reduce<MessageContents>((blocks, block) => {
    const previous = blocks.at(-1)
    if (typeof previous === 'string' && typeof block === 'string') {
      return [...blocks.slice(0, -1), previous + block]
    }
    const same_style = !!previous && typeof previous === 'object' && !Array.isArray(previous) && previous.type === 'text' &&
      typeof block === 'object' && !Array.isArray(block) && block.type === 'text' &&
      previous.bold === block.bold && previous.italics === block.italics
    return same_style ? [...blocks.slice(0, -1), { ...previous, text: previous.text + block.text }] : [...blocks, block]
  }, [])
}

// A list item of one block is that block; of several, the run of them
function asOneBlock(contents: MessageContents): MessageContentBlock {
  const [only, ...rest] = contents
  return only !== undefined && !rest.length ? only : contents
}

function inlineContents(nodes: MessageBody[] = []): MessageContents {
  return nodes.flatMap((node): MessageContents => {
    switch (node.type) {
      case 'text':
        return [text(node.text ?? '', { bold: hasMark(node, 'bold'), italics: hasMark(node, 'italic') })]
      case 'hardBreak':
        return ['\n']
      case 'mention':
        // Only findings link to a record; anything else mentioned is kept as its label
        return node.attrs?.kind === 'finding' ? [{ type: 'patient_record_link', id: String(node.attrs.id) }] : [`@${node.attrs?.label ?? ''}`]
      default:
        return []
    }
  })
}

const isList = (node: MessageBody) => node.type === 'bulletList' || node.type === 'orderedList'

function blockContents(nodes: MessageBody[] = []): MessageContents {
  return nodes.flatMap((node, i): MessageContents => {
    const content: MessageContents = isList(node)
      ? [{
        type: 'list',
        ordered: node.type === 'orderedList',
        items: (node.content ?? []).map((item) => asOneBlock(merged(blockContents(item.content)))),
      }]
      : inlineContents(node.content)
    // Paragraphs one after another are separated by a line break; a list is on its own lines already
    const previous = nodes.at(i - 1)
    const after_paragraph = i > 0 && !!previous && !isList(previous) && !isList(node)
    return after_paragraph ? ['\n', ...content] : content
  })
}

// The editor's TipTap document as the contents a message stores
export function messageContentsFromDocument(document: MessageBody): MessageContents {
  return merged(blockContents(document.content))
}

export function messageContentsFromText(value: string): MessageContents {
  // Forms send a textarea's line breaks as \r\n
  return [value.replace(/\r\n|\r/g, '\n')]
}

export function linkedRecordIds(contents: MessageContents): string[] {
  return contents.flatMap((block): string[] => {
    if (typeof block === 'string') return []
    if (Array.isArray(block)) return linkedRecordIds(block)
    if (block.type === 'patient_record_link') return [block.id]
    if (block.type === 'list') return linkedRecordIds(block.items)
    return []
  })
}
