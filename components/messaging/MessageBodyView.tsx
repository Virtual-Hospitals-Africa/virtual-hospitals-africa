import { LinkedRecord, MessageContentBlock, MessageContents } from '../../shared/message_contents.ts'
import { RecordChipWithPopover } from '../../islands/RecordChipWithPopover.tsx'
import cls from '../../util/cls.ts'
import { FINDING_ICON_PATHS, LOCK_ICON_PATHS, MENTION_ICON_CLASS, mentionChipClassName, MentionTone } from './mention_chip_style.ts'

export type { MentionTone }

function ChipIcon({ paths }: { paths: string[] }) {
  return (
    <svg viewBox='0 0 20 20' fill='currentColor' aria-hidden='true' className={MENTION_ICON_CLASS}>
      {paths.map((d) => <path key={d} fill-rule='evenodd' clip-rule='evenodd' d={d} />)}
    </svg>
  )
}

const TAG_TONES: Record<MentionTone, string> = {
  on_light: 'bg-white/80 text-gray-600',
  on_dark: 'bg-white/25 text-white',
}

// Says what became of a record since the message was sent
function ChipTag({ children, tone, className }: { children: string; tone: MentionTone; className?: string }) {
  return <span className={cls('rounded-full px-1.5 text-[0.8em] font-medium', className ?? TAG_TONES[tone])}>{children}</span>
}

/*
  A record linked in a message, as it stands for the reader now:
  - still valid: its label
  - entered in error: struck through, so nobody acts on it, but kept so the message still reads
  - altered: its label, marked as since updated
  - not visible to the reader, or gone: no label at all
*/
export function MentionChip({ record: linked, organization_id, tone }: {
  record: LinkedRecord | undefined
  organization_id?: string
  tone: MentionTone
}) {
  if (!linked?.visible) {
    return (
      <span className={cls(mentionChipClassName(tone, true), 'font-medium italic')} data-state='restricted'>
        <ChipIcon paths={LOCK_ICON_PATHS} />
        {linked ? 'Restricted record' : 'Record unavailable'}
      </span>
    )
  }
  const { label, invalid_reason, record } = linked
  const entered_in_error = invalid_reason === 'ENTERED_IN_ERROR'
  const chip = {
    className: mentionChipClassName(tone, entered_in_error),
    'data-state': invalid_reason?.toLowerCase() ?? 'valid',
    title: entered_in_error ? 'This record was entered in error' : undefined,
    children: (
      <>
        <ChipIcon paths={FINDING_ICON_PATHS} />
        <span className={cls('truncate', entered_in_error && 'line-through')}>{label}</span>
        {entered_in_error && <ChipTag tone={tone}>Entered in error</ChipTag>}
        {invalid_reason === 'ALTERED' && <ChipTag tone={tone} className='bg-amber-100 text-amber-800'>Updated</ChipTag>}
      </>
    ),
  }
  // Opens and drags as the patient drawer's chips do, though one that no longer stands isn't for mentioning again
  return record && organization_id
    ? <RecordChipWithPopover record={record} organization_id={organization_id} draggable={!invalid_reason} {...chip} />
    : <span {...chip} />
}

// Only web links, so a message can't carry a javascript: or data: URL
const isWebLink = (href: string) => /^https?:\/\//i.test(href)

type ViewProps = { linked_records: Record<string, LinkedRecord>; organization_id?: string; tone: MentionTone }

function Blocks({ contents, ...props }: ViewProps & { contents: MessageContents }) {
  return <>{contents.map((block, i) => <Block key={i} block={block} {...props} />)}</>
}

function Block({ block, ...props }: ViewProps & { block: MessageContentBlock }) {
  if (typeof block === 'string') return <>{block}</>
  // A run of blocks, as a list item holding text and a record link
  if (Array.isArray(block)) return <Blocks contents={block} {...props} />
  switch (block.type) {
    case 'text': {
      const italic = block.italics ? <em>{block.text}</em> : block.text
      return block.bold ? <strong>{italic}</strong> : <>{italic}</>
    }
    case 'link':
      return isWebLink(block.href) ? <a href={block.href} target='_blank' rel='noopener noreferrer' className='underline'>{block.text}</a> : <>{block.text}</>
    case 'patient_record_link':
      return <MentionChip record={props.linked_records[block.id]} organization_id={props.organization_id} tone={props.tone} />
    case 'list': {
      const List = block.ordered ? 'ol' : 'ul'
      return (
        <List className={cls('pl-5', block.ordered ? 'list-decimal' : 'list-disc')}>
          {block.items.map((item, i) => (
            <li key={i}>
              <Block block={item} {...props} />
            </li>
          ))}
        </List>
      )
    }
  }
}

// Renders a message's contents as elements rather than HTML, so nothing in a message can inject markup
export function MessageBodyView({ contents, tone = 'on_light', ...props }: {
  contents: MessageContents
  linked_records: Record<string, LinkedRecord>
  // Where the reader works. With it, a linked record opens its details when clicked.
  organization_id?: string
  tone?: MentionTone
}) {
  return (
    <div className='break-words whitespace-pre-wrap'>
      <Blocks contents={contents} tone={tone} {...props} />
    </div>
  )
}
