import { DialogTitle } from '@headlessui/react'
import { useSignal } from '@preact/signals'
import { StandardModal } from '../StandardModal.tsx'
import { Button } from '../../components/library/Button.tsx'
import { pluralize } from '../../util/pluralize.ts'
import { toggled } from '../../util/toggled.ts'
import { InboxToolbar } from '../../components/messaging/InboxToolbar.tsx'
import { TrashIcon } from '../../components/library/icons/heroicons/outline.tsx'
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
  const selected_ids = useSignal<Set<string>>(new Set())
  const confirming = useSignal(false)
  const deleting = useSignal(false)
  const selected_count = selected_ids.value.size

  async function deleteSelected() {
    deleting.value = true
    const form = new FormData()
    form.set('action', 'delete')
    form.set('draft_ids', JSON.stringify([...selected_ids.value]))
    await fetch('/app/messaging/drafts', { method: 'POST', body: form, headers: { accept: 'application/json' } }).catch(() => {})
    // The tab's count is outside this list, and whatever went wrong the server has the truth
    location.reload()
  }

  return (
    <>
      <InboxToolbar
        ids={drafts.map(({ id }) => id)}
        selected_ids={selected_ids}
        buttons={[{ id: 'drafts-delete', title: 'Delete', icon: <TrashIcon className='h-4 w-4' />, onClick: () => confirming.value = true }]}
        new_thread_href={new_thread_href}
      />
      {!drafts.length && <p className='px-2 py-10 text-center text-sm text-gray-500'>No drafts</p>}
      {drafts.map(({ id, href, recipients, patient, priority, body_text, updated_at }) => (
        <InboxRow
          key={id}
          href={href}
          className='draft-row'
          is_selected={selected_ids.value.has(id)}
          toggleSelection={() => selected_ids.value = toggled(selected_ids.value, id)}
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
      {/* TODO: use ConfirmModal, which this follows, once the consultation workflow brings it */}
      <StandardModal open={confirming.value}>
        <div id='drafts-delete-modal' className='flex flex-col gap-4 p-6'>
          <DialogTitle className='text-base font-semibold text-gray-800'>
            Delete {selected_count} {pluralize('draft', selected_count)}?
          </DialogTitle>
          <p className='text-sm text-gray-600'>This can't be undone.</p>
          <div className='flex gap-2'>
            <Button type='button' variant='tertiary' className='flex-1' disabled={deleting.value} onClick={() => confirming.value = false}>
              Cancel
            </Button>
            <Button id='drafts-delete-confirm' type='button' variant='destructive' className='flex-1' disabled={deleting.value} onClick={deleteSelected}>
              Delete
            </Button>
          </div>
        </div>
      </StandardModal>
    </>
  )
}
