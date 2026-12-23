import { LinkedRecord, MessageContentBlock, MessageContents } from '../../shared/message_contents.ts'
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
export function MentionChip({ record, tone }: { record: LinkedRecord | undefined; tone: MentionTone }) {
  if (!record?.visible) {
    return (
      <span className={cls(mentionChipClassName(tone, true), 'font-medium italic')} data-state='restricted'>
        <ChipIcon paths={LOCK_ICON_PATHS} />
        {record ? 'Restricted record' : 'Record unavailable'}
      </span>
    )
  }
  const { label, invalid_reason } = record
  if (invalid_reason === 'ENTERED_IN_ERROR') {
    return (
      <span className={mentionChipClassName(tone, true)} data-state='entered_in_error' title='This record was entered in error'>
        <ChipIcon paths={FINDING_ICON_PATHS} />
        <span className='truncate line-through'>{label}</span>
        <ChipTag tone={tone}>Entered in error</ChipTag>
      </span>
    )
  }
  return (
    <span className={mentionChipClassName(tone)} data-state={invalid_reason === 'ALTERED' ? 'altered' : 'valid'}>
      <ChipIcon paths={FINDING_ICON_PATHS} />
      <span className='truncate'>{label}</span>
      {invalid_reason === 'ALTERED' && <ChipTag tone={tone} className='bg-amber-100 text-amber-800'>Updated</ChipTag>}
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
      return <MentionChip record={linked_records[block.id]} tone={tone} />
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
