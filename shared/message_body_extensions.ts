import StarterKit from '@tiptap/starter-kit'
import Mention from '@tiptap/extension-mention'

// Kept apart from message_body.ts so that showing a message doesn't load the editor

// The kind is kept on the node so the same id can't be mistaken for another kind of thing
export const MessageMention = Mention.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      kind: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-kind'),
        renderHTML: (attributes) => ({ 'data-kind': attributes.kind }),
      },
    }
  },
})

// Only what messages need. Both the editor and the server read bodies with these, so the two agree on what's valid.
export const MESSAGE_BODY_STARTER_KIT = StarterKit.configure({
  heading: false,
  codeBlock: false,
  code: false,
  blockquote: false,
  horizontalRule: false,
  link: false,
  underline: false,
  strike: false,
})

export const MESSAGE_BODY_EXTENSIONS = [MESSAGE_BODY_STARTER_KIT, MessageMention]
