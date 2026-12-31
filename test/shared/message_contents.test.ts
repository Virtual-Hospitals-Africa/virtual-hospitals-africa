import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { linkedRecordIds, messageContentsFromDocument, messageContentsFromText } from '../../shared/message_contents.ts'
import { MessageBody } from '../../shared/message_body.ts'

const paragraph = (...content: MessageBody[]): MessageBody => ({ type: 'paragraph', content })
function textNode(text: string, marks: string[] = []): MessageBody {
  return { type: 'text', text, marks: marks.map((type) => ({ type })) }
}
const mention = (kind: string, id: string, label: string): MessageBody => ({ type: 'mention', attrs: { kind, id, label } })
const doc = (...content: MessageBody[]): MessageBody => ({ type: 'doc', content })

describe('shared/message_contents.ts', () => {
  describe('messageContentsFromDocument', () => {
    it('links a mentioned finding by id alone, inline with the text around it', () => {
      assertEquals(
        messageContentsFromDocument(doc(paragraph(textNode('Can you look at '), mention('finding', 'f-123', 'Jaundice'), textNode('?')))),
        ['Can you look at ', { type: 'patient_record_link', id: 'f-123' }, '?'],
      )
    })

    it('keeps plain text as strings and styled text as text blocks, merging neighbours of the same style', () => {
      assertEquals(
        messageContentsFromDocument(doc(paragraph(textNode('Very '), textNode('urgent', ['bold']), textNode(' now', ['bold']), textNode(' ok', ['italic'])))),
        ['Very ', { type: 'text', bold: true, italics: false, text: 'urgent now' }, { type: 'text', bold: false, italics: true, text: ' ok' }],
      )
    })

    it('separates paragraphs and line breaks with a newline', () => {
      assertEquals(
        messageContentsFromDocument(doc(paragraph(textNode('One')), paragraph(), paragraph(textNode('Two'), { type: 'hardBreak' }, textNode('Three')))),
        ['One\n\nTwo\nThree'],
      )
    })

    it('makes a list whose items are one block, or a run of blocks when text and a record link share an item', () => {
      const item = (...content: MessageBody[]): MessageBody => ({ type: 'listItem', content: [paragraph(...content)] })
      assertEquals(
        messageContentsFromDocument(doc(
          paragraph(textNode('Plan:')),
          { type: 'orderedList', content: [item(textNode('Recheck '), mention('finding', 'f-1', 'Fever')), item(textNode('Fluids'))] },
          paragraph(textNode('Thanks')),
        )),
        [
          'Plan:',
          { type: 'list', ordered: true, items: [['Recheck ', { type: 'patient_record_link', id: 'f-1' }], 'Fluids'] },
          'Thanks',
        ],
      )
    })

    it('keeps a mention of anything but a finding as its label', () => {
      assertEquals(
        messageContentsFromDocument(doc(paragraph(mention('diagnosis', 'd-1', 'Malaria')))),
        ['@Malaria'],
      )
    })
  })

  it('messageContentsFromText keeps line breaks as newlines', () => {
    assertEquals(messageContentsFromText('Hello\r\nthere'), ['Hello\nthere'])
  })

  it('linkedRecordIds finds links in text, runs and lists', () => {
    assertEquals(
      linkedRecordIds([
        'See ',
        { type: 'patient_record_link', id: 'f-1' },
        { type: 'list', ordered: false, items: [{ type: 'patient_record_link', id: 'f-2' }, ['and ', { type: 'patient_record_link', id: 'f-3' }]] },
      ]),
      ['f-1', 'f-2', 'f-3'],
    )
  })
})
