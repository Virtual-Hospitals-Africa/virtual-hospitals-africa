import { LinkedRecord, MessageContentBlock, MessageContents } from '../../shared/message_contents.ts'
import cls from '../../util/cls.ts'

// A mention takes its colours from the bubble it's in, standing out from the text without clashing with it
export type MentionTone = 'on_light' | 'on_dark'

const MENTION_TONE_CLASSES: Record<MentionTone, string> = {
  on_light: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  on_dark: 'bg-white/20 text-white ring-white/30',
}

export function MentionChip({ label, tone }: { label: string; tone: MentionTone }) {
  return (
    <span
      className={cls(
        'mention inline-flex items-center rounded-md px-1.5 py-px font-medium ring-1 ring-inset align-baseline',
        MENTION_TONE_CLASSES[tone],
      )}
    >
      @{label}
    </span>
  )
}

// Only web links, so a message can't carry a javascript: or data: URL
const isWebLink = (href: string) => /^https?:\/\//i.test(href)

type ViewProps = { linked_records: Record<string, LinkedRecord>; tone: MentionTone }

function Blocks({ contents, ...props }: ViewProps & { contents: MessageContents }) {
  return <>{contents.map((block, i) => <Block key={i} block={block} {...props} />)}</>
}

function Block({ block, linked_records, tone }: ViewProps & { block: MessageContentBlock }) {
  if (typeof block === 'string') return <>{block}</>
  // A run of blocks, as a list item holding text and a record link
  if (Array.isArray(block)) return <Blocks contents={block} linked_records={linked_records} tone={tone} />
  switch (block.type) {
    case 'text': {
      const italic = block.italics ? <em>{block.text}</em> : block.text
      return block.bold ? <strong>{italic}</strong> : <>{italic}</>
    }
    case 'link':
      return isWebLink(block.href) ? <a href={block.href} target='_blank' rel='noopener noreferrer' className='underline'>{block.text}</a> : <>{block.text}</>
    case 'patient_record_link':
      // TODO: show records entered in error, altered, or not visible to the reader
      return <MentionChip label={linked_records[block.id]?.label ?? 'Record unavailable'} tone={tone} />
    case 'list': {
      const List = block.ordered ? 'ol' : 'ul'
      return (
        <List className={cls('pl-5', block.ordered ? 'list-decimal' : 'list-disc')}>
          {block.items.map((item, i) => (
            <li key={i}>
              <Block block={item} linked_records={linked_records} tone={tone} />
            </li>
          ))}
        </List>
      )
    }
  }
}

// Renders a message's contents as elements rather than HTML, so nothing in a message can inject markup
export function MessageBodyView({ contents, linked_records, tone = 'on_light' }: {
  contents: MessageContents
  linked_records: Record<string, LinkedRecord>
  tone?: MentionTone
}) {
  return (
    <div className='break-words whitespace-pre-wrap'>
      <Blocks contents={contents} linked_records={linked_records} tone={tone} />
    </div>
  )
}
