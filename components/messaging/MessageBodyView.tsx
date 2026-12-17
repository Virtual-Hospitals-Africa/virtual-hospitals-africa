import { ComponentChildren } from 'preact'
import { MessageBody } from '../../shared/message_body.ts'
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

function MarkedText({ node }: { node: MessageBody }) {
  return (node.marks ?? []).reduce<ComponentChildren>(
    (children, mark) => mark.type === 'bold' ? <strong>{children}</strong> : mark.type === 'italic' ? <em>{children}</em> : children,
    node.text,
  )
}

function Nodes({ nodes = [], tone }: { nodes?: MessageBody[]; tone: MentionTone }) {
  return <>{nodes.map((node, i) => <BodyNode key={i} node={node} tone={tone} />)}</>
}

function BodyNode({ node, tone }: { node: MessageBody; tone: MentionTone }) {
  switch (node.type) {
    case 'paragraph':
      return (
        <p className='min-h-[1lh]'>
          <Nodes nodes={node.content} tone={tone} />
        </p>
      )
    case 'text':
      return <MarkedText node={node} />
    case 'hardBreak':
      return <br />
    case 'bulletList':
      return (
        <ul className='list-disc pl-5'>
          <Nodes nodes={node.content} tone={tone} />
        </ul>
      )
    case 'orderedList':
      return (
        <ol className='list-decimal pl-5'>
          <Nodes nodes={node.content} tone={tone} />
        </ol>
      )
    case 'listItem':
      return (
        <li>
          <Nodes nodes={node.content} tone={tone} />
        </li>
      )
    case 'mention':
      return <MentionChip label={String(node.attrs?.label ?? node.attrs?.id ?? '')} tone={tone} />
    default:
      return <Nodes nodes={node.content} tone={tone} />
  }
}

// Renders a message document as elements rather than HTML, so nothing in a message can inject markup
export function MessageBodyView({ body, tone = 'on_light' }: { body: MessageBody; tone?: MentionTone }) {
  return (
    <div className='break-words space-y-1'>
      <Nodes nodes={body.content} tone={tone} />
    </div>
  )
}
