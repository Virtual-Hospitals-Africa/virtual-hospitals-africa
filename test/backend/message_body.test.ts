import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assertThrows } from 'std/assert/assert_throws.ts'
import { parseMessageBody } from '../../backend/message_body.ts'
import { MessageBody } from '../../shared/message_body.ts'

function withMention(kind: string): MessageBody {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'See ' }, { type: 'mention', attrs: { kind, id: 'r-1', label: 'Fever' } }] }],
  }
}

describe('backend/message_body.ts', () => {
  it('turns a posted document into the contents a message stores, with its text', () => {
    const { contents, body_text } = parseMessageBody(withMention('finding'))
    assertEquals(contents, ['See ', { type: 'patient_record_link', id: 'r-1' }])
    assertEquals(body_text, 'See @Fever')
  })

  it('rejects a mention of anything but a patient finding', () => {
    assertThrows(() => parseMessageBody(withMention('diagnosis')), Error, 'Only patient findings can be mentioned')
  })
})
