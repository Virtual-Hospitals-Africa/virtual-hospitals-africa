import { useEffect, useRef } from 'preact/hooks'
import { useSignal } from '@preact/signals'
import { Editor, Extension } from '@tiptap/core'
import { Selection } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import type { DOMOutputSpec } from '@tiptap/pm/model'
import { MENTION_DRAG_TYPE, MessageBody, MessageMentionAttrs } from '../../../shared/message_body.ts'
import { MESSAGE_BODY_STARTER_KIT, MessageMention } from '../../../shared/message_body_extensions.ts'
import { ListBulletIcon } from '../../../components/library/icons/heroicons/outline.tsx'
import { ArrowUpIcon } from '../../../components/library/icons/heroicons/mini.tsx'
import { MessageBodyView } from '../../../components/messaging/MessageBodyView.tsx'
import { LinkedRecord, messageContentsFromDocument } from '../../../shared/message_contents.ts'
import cls from '../../../util/cls.ts'
import { FINDING_ICON_PATHS, MENTION_ICON_CLASS, mentionChipClassName } from '../../../components/messaging/mention_chip_style.ts'

const SVG = 'http://www.w3.org/2000/svg'

// The finding icon, as the thread's chips have it
const FINDING_ICON: DOMOutputSpec = [
  `${SVG} svg`,
  { viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true', class: MENTION_ICON_CLASS },
  ...FINDING_ICON_PATHS.map((d): DOMOutputSpec => [`${SVG} path`, { d, 'fill-rule': 'evenodd', 'clip-rule': 'evenodd' }]),
]

type Suggestion = {
  items: MessageMentionAttrs[]
  selected: number
  // Where the @ and the query typed after it are on screen, read again as the page scrolls
  anchor(): DOMRect | null
  pick(item: MessageMentionAttrs): void
}

const MAX_SUGGESTIONS = 8
const MENU_WIDTH = 320
const MENU_MAX_HEIGHT = 320
const MENU_GAP = 6
const VIEWPORT_MARGIN = 8

const MENTION_KIND_DOT: Record<MessageMentionAttrs['kind'], string> = {
  encounter: 'bg-sky-400',
  finding: 'bg-amber-400',
  diagnosis: 'bg-rose-400',
  concept: 'bg-gray-400',
}

// As Notion does, the menu opens just under the line being typed, starting at the @, so it never
// covers what's being typed. It flips above the line when there isn't room below, and stays on screen.
function menuPosition(anchor: DOMRect) {
  const space_below = innerHeight - anchor.bottom
  const above = space_below < MENU_MAX_HEIGHT + MENU_GAP && anchor.top > space_below
  const left = Math.max(VIEWPORT_MARGIN, Math.min(anchor.left, innerWidth - MENU_WIDTH - VIEWPORT_MARGIN))
  return above ? { left, bottom: innerHeight - anchor.top + MENU_GAP } : { left, top: anchor.bottom + MENU_GAP }
}

function matches(query: string) {
  const lower = query.toLowerCase()
  return ({ label }: MessageMentionAttrs) => label.toLowerCase().includes(lower)
}

// Dropped between or below lines, a mention goes at the end of the line before, as text dropped in a text box does,
// rather than on a new line of its own. A space separates it from a word it would otherwise run into.
function mentionDrop(view: EditorView, event: DragEvent, attrs: MessageMentionAttrs) {
  const dropped_at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? view.state.selection.to
  const $dropped_at = view.state.doc.resolve(dropped_at)
  const position = $dropped_at.parent.isTextblock ? dropped_at : Selection.near($dropped_at, -1).from
  const $position = view.state.doc.resolve(position)
  const before = $position.parent.textBetween(0, $position.parentOffset, undefined, ' ').slice(-1)
  const after = $position.parent.textBetween($position.parentOffset, $position.parent.content.size, undefined, ' ').slice(0, 1)
  const space = (character: string) => character && !/\s/.test(character) ? [{ type: 'text', text: ' ' }] : []
  return {
    position,
    content: [...space(before), { type: 'mention', attrs }, ...space(after)],
  }
}

function isMentionAttrs(value: unknown): value is MessageMentionAttrs {
  return !!value && typeof value === 'object' && 'kind' in value && 'id' in value && 'label' in value
}

type EditorSetup = {
  initial_body: MessageBody
  // TODO: replace with a search endpoint covering SNOMED concepts too
  mention_options: MessageMentionAttrs[]
  class_name: string
  // Run on Enter, unless a mention is being picked. Shift+Enter still breaks the line.
  onEnter?(editor: Editor): void
}

// A TipTap editor where typing @ suggests things to mention, and chips dragged from the patient drawer drop in as mentions
function useMessageEditor({ initial_body, mention_options, class_name, onEnter }: EditorSetup) {
  const element = useRef<HTMLDivElement>(null)
  const editor = useSignal<Editor | null>(null)
  const suggestion = useSignal<Suggestion | null>(null)
  // Re-rendering on each change shows which marks are on, and whether there's anything to send
  const version = useSignal(0)

  useEffect(() => {
    function showSuggestion(props: {
      items: MessageMentionAttrs[]
      clientRect?: (() => DOMRect | null) | null
      command(item: MessageMentionAttrs): void
    }) {
      const { clientRect } = props
      suggestion.value = clientRect && props.items.length
        ? {
          items: props.items,
          selected: 0,
          anchor: clientRect,
          pick: props.command,
        }
        : null
    }

    // The menu is fixed to the screen, so it's placed again as the page or the form scrolls under it
    function repositionSuggestion() {
      if (suggestion.value) suggestion.value = { ...suggestion.value }
    }
    addEventListener('scroll', repositionSuggestion, true)
    addEventListener('resize', repositionSuggestion)

    // Ahead of the editor's own Enter, which would start a new paragraph. While a mention is being picked,
    // Enter is left to the menu to choose the suggestion.
    const enter_extension = onEnter && Extension.create({
      name: 'enterToSend',
      priority: 1000,
      addKeyboardShortcuts: () => ({
        Enter: ({ editor }) => {
          if (suggestion.value) return false
          onEnter(editor)
          return true
        },
      }),
    })

    const instance = new Editor({
      element: element.current!,
      extensions: [
        MESSAGE_BODY_STARTER_KIT,
        MessageMention.configure({
          HTMLAttributes: { class: mentionChipClassName('on_light') },
          // A chip like those in the thread. Its text, as in a message's preview, is still @ and the label.
          renderHTML: ({ options, node }) => [
            'span',
            options.HTMLAttributes,
            FINDING_ICON,
            ['span', { class: 'truncate' }, String(node.attrs.label ?? node.attrs.id)],
          ],
          suggestion: {
            items: ({ query }) => mention_options.filter(matches(query)).slice(0, MAX_SUGGESTIONS),
            render: () => ({
              onStart: showSuggestion,
              onUpdate: showSuggestion,
              onExit: () => suggestion.value = null,
              onKeyDown: ({ event }) => {
                const current = suggestion.value
                if (!current) return false
                if (event.key === 'Escape') {
                  suggestion.value = null
                  return true
                }
                const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
                if (step) {
                  suggestion.value = { ...current, selected: (current.selected + step + current.items.length) % current.items.length }
                  return true
                }
                if (event.key !== 'Enter' && event.key !== 'Tab') return false
                const item = current.items.find((_, i) => i === current.selected)
                if (item) current.pick(item)
                return true
              },
            }),
          },
        }),
        ...(enter_extension ? [enter_extension] : []),
      ],
      content: initial_body,
      editorProps: {
        attributes: { class: class_name },
        // A chip dragged from the patient drawer becomes a mention where it's dropped
        handleDrop: (view, event) => {
          const dragged = event.dataTransfer?.getData(MENTION_DRAG_TYPE)
          if (!dragged) return false
          const attrs: unknown = JSON.parse(dragged)
          if (!isMentionAttrs(attrs)) return false
          const { position, content } = mentionDrop(view, event, attrs)
          event.preventDefault()
          instance.chain().focus().insertContentAt(position, content).run()
          return true
        },
      },
      onTransaction: () => version.value++,
    })
    editor.value = instance
    return () => {
      removeEventListener('scroll', repositionSuggestion, true)
      removeEventListener('resize', repositionSuggestion)
      instance.destroy()
    }
  }, [])

  const menu = suggestion.value && <MentionMenu suggestion={suggestion.value} select={(selected) => suggestion.value = { ...suggestion.value!, selected }} />

  return { element, editor: editor.value, version: version.value, menu }
}

const EDITOR_LIST_CLASSES = '[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5'

const DRAFT_CLASSES = `min-h-[200px] px-4 py-3 text-sm focus:outline-none ${EDITOR_LIST_CLASSES}`

// The records a draft mentions, by the labels it was written with
function mentionedRecords(node: MessageBody): Record<string, LinkedRecord> {
  const { id, label } = node.attrs ?? {}
  return Object.assign(
    node.type === 'mention' ? { [id]: { visible: true, label: label ?? id, invalid_reason: null } } : {},
    ...(node.content ?? []).map(mentionedRecords),
  )
}

/**
 * The message being written in a draft, as a TipTap document posted as JSON in a hidden input.
 */
export default function MessageEditor({ name, initial_body, mention_options }: {
  name: string
  initial_body: MessageBody
  mention_options: MessageMentionAttrs[]
}) {
  const { element, editor, version, menu } = useMessageEditor({
    initial_body,
    mention_options,
    class_name: DRAFT_CLASSES,
  })

  const toolbar_buttons = [
    { title: 'Bold', label: <span className='font-bold'>B</span>, active: 'bold', run: (e: Editor) => e.chain().focus().toggleBold().run() },
    { title: 'Italic', label: <span className='italic'>I</span>, active: 'italic', run: (e: Editor) => e.chain().focus().toggleItalic().run() },
    {
      title: 'Bullet list',
      label: <ListBulletIcon className='w-5 h-5' />,
      active: 'bulletList',
      run: (e: Editor) => e.chain().focus().toggleBulletList().run(),
    },
    {
      title: 'Numbered list',
      label: <span className='text-xs font-semibold'>1.</span>,
      active: 'orderedList',
      run: (e: Editor) => e.chain().focus().toggleOrderedList().run(),
    },
  ]

  return (
    <div className='relative rounded-md outline-1 -outline-offset-1 focus-within:outline-2 focus-within:-outline-offset-2' data-version={version}>
      <input type='hidden' name={name} value={JSON.stringify(editor?.getJSON() ?? initial_body)} />
      <div className='flex items-center gap-1 px-3 py-2 border-b border-gray-200'>
        {toolbar_buttons.map(({ title, label, active, run }) => (
          <button
            key={title}
            type='button'
            title={title}
            onClick={() => editor && run(editor)}
            className={cls(
              'flex h-8 min-w-8 items-center justify-center rounded px-2 text-gray-700 hover:bg-gray-200',
              editor?.isActive(active) && 'bg-gray-200',
            )}
          >
            {label}
          </button>
        ))}
        <span className='ml-auto text-xs text-gray-400'>Type @ to mention, or drag from the patient drawer</span>
      </div>
      <div ref={element} id='message-editor' />
      {/* The editor only runs in the browser. Until it starts, this keeps the form from jumping and the text from blinking. */}
      {!editor && (
        <div id='message-editor-preview' className={DRAFT_CLASSES}>
          <MessageBodyView contents={messageContentsFromDocument(initial_body)} linked_records={mentionedRecords(initial_body)} />
        </div>
      )}
      {menu}
    </div>
  )
}

export type SentReply = { body: MessageBody; body_text: string }

const EMPTY_BODY: MessageBody = { type: 'doc', content: [{ type: 'paragraph' }] }

/**
 * A reply in a chat: one growing line where Enter sends and Shift+Enter breaks the line,
 * with the same @mentions and drawer drops as a draft.
 */
export function ReplyEditor({ mention_options, onSend }: {
  mention_options: MessageMentionAttrs[]
  onSend(reply: SentReply): void
}) {
  function send(editor: Editor) {
    const body_text = editor.getText({ blockSeparator: '\n' }).trim()
    if (!body_text) return
    onSend({ body: editor.getJSON(), body_text })
    editor.commands.clearContent(true)
    editor.commands.focus()
  }

  const { element, editor, version, menu } = useMessageEditor({
    initial_body: EMPTY_BODY,
    mention_options,
    class_name: `px-4 py-2 text-sm leading-6 focus:outline-none ${EDITOR_LIST_CLASSES}`,
    onEnter: send,
  })
  const is_empty = !editor || !editor.getText().trim()

  return (
    <form
      id='message-send-form'
      className='flex shrink-0 items-end gap-2 border-t border-gray-200 bg-white px-3 py-3'
      data-version={version}
      onSubmit={(event) => {
        event.preventDefault()
        if (editor) send(editor)
      }}
    >
      <div className='relative min-h-10 flex-1 overflow-y-auto rounded-2xl border border-gray-300 bg-gray-50 focus-within:border-indigo-400 focus-within:bg-white focus-within:ring-1 focus-within:ring-indigo-400 max-h-40'>
        {is_empty && <span className='pointer-events-none absolute left-4 top-2 text-sm leading-6 text-gray-400'>Message</span>}
        <div ref={element} id='reply-editor' aria-label='Message' />
      </div>
      <button
        type='submit'
        aria-label='Send'
        disabled={is_empty}
        className='flex size-10 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-white transition-colors hover:bg-indigo-600 disabled:bg-gray-200 disabled:text-gray-400'
      >
        <ArrowUpIcon className='size-5' />
      </button>
      {menu}
    </form>
  )
}

function MentionMenu({ suggestion: { items, selected, anchor, pick }, select }: {
  suggestion: Suggestion
  select(index: number): void
}) {
  const rect = anchor()
  if (!rect) return null
  return (
    <div
      id='mention-suggestions'
      className='fixed z-50 flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg'
      style={{ ...menuPosition(rect), width: MENU_WIDTH, maxHeight: MENU_MAX_HEIGHT }}
    >
      <div className='px-3 pt-2 pb-1 text-xs font-medium text-gray-500'>Mention</div>
      <ul role='listbox' className='overflow-y-auto pb-1'>
        {items.map((item, i) => (
          <li
            key={`${item.kind}:${item.id}`}
            role='option'
            aria-selected={i === selected}
            // Keeps the selected item in view as the arrow keys move past the menu's edge
            ref={(element) => {
              if (i === selected) element?.scrollIntoView({ block: 'nearest' })
            }}
          >
            <button
              type='button'
              // Keeps the editor focused so the mention lands where the @ was typed
              onMouseDown={(event) => {
                event.preventDefault()
                pick(item)
              }}
              onMouseEnter={() => select(i)}
              className={cls(
                'mx-1 flex w-[calc(100%-0.5rem)] items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-gray-800',
                i === selected && 'bg-gray-100',
              )}
            >
              <span className={cls('size-2 shrink-0 rounded-full', MENTION_KIND_DOT[item.kind])} />
              <span className='truncate'>{item.label}</span>
              <span className='ml-auto shrink-0 text-xs capitalize text-gray-400'>{item.kind}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
