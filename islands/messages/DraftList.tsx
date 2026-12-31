import { Button } from '../../components/library/Button.tsx'
import { PlusIcon } from '../../components/library/icons/heroicons/outline.tsx'
import { InboxRow } from '../../components/messaging/InboxRow.tsx'
import { Priority } from '../../shared/priorities.ts'
import { Maybe } from '../../types.ts'

type ListedDraft = {
  id: string
  href: string
  // Whoever and wherever it's addressed to so far
  recipients: { display: string; avatar_url?: Maybe<string> }[]
  patient: { name: string | null } | null
  priority: Priority | null
  body_text: string
  updated_at: Date
}

// Messages you saved without sending, each opening where you left off
export default function DraftList({ drafts, new_thread_href }: { drafts: ListedDraft[]; new_thread_href: string }) {
  return (
    <>
      <div className='h-16 px-2 flex items-center justify-end border-b'>
        <Button href={new_thread_href} title='New message' aria-label='New message' className='!px-2'>
          <PlusIcon className='h-5 w-5' />
        </Button>
      </div>
      {!drafts.length && <p className='px-2 py-10 text-center text-sm text-gray-500'>No drafts</p>}
      {drafts.map(({ id, href, recipients, patient, priority, body_text, updated_at }) => (
        <InboxRow
          key={id}
          href={href}
          className='draft-row'
          person={recipients.find(() => true)}
          with_name={recipients.length
            ? recipients.map(({ display }) => display).join(', ')
            : <span className='font-normal text-gray-500 italic'>No recipients yet</span>}
          at={updated_at}
          patient={patient}
          preview={body_text || <span className='text-gray-400 italic'>Empty message</span>}
          priority={priority}
        />
      ))}
    </>
  )
}
