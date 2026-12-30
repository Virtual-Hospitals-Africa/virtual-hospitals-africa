import { DialogTitle } from '@headlessui/react'
import { ComponentChildren } from 'preact'
import { Button } from '../components/library/Button.tsx'
import { StandardModal } from './StandardModal.tsx'

// Asks whether to go through with something that takes effect at once
export function ConfirmModal({ open, title, confirm_id, confirm_text, onConfirm, onCancel, children }: {
  open: boolean
  title: string
  confirm_id: string
  confirm_text: string
  onConfirm(): void
  onCancel(): void
  children: ComponentChildren
}) {
  return (
    <StandardModal open={open} onClose={onCancel}>
      <div className='flex flex-col gap-4 p-6'>
        <DialogTitle className='pr-8 text-base font-semibold leading-[22px] text-gray-800'>{title}</DialogTitle>
        <p className='text-sm leading-5 text-gray-600'>{children}</p>
        <div className='flex gap-2'>
          <Button type='button' variant='tertiary' className='flex-1' onClick={onCancel}>Cancel</Button>
          <Button id={confirm_id} type='button' variant='destructive' className='flex-1' onClick={onConfirm}>{confirm_text}</Button>
        </div>
      </div>
    </StandardModal>
  )
}

// Warns before a record is marked as entered in error
export function RemoveConfirmModal({ open, removing, recorded_by, onConfirm, onCancel }: {
  open: boolean
  removing: string
  // When it was someone else
  recorded_by?: string
  onConfirm(): void
  onCancel(): void
}) {
  return (
    <ConfirmModal
      open={open}
      title={`Remove ${removing}?`}
      confirm_id='confirm-remove'
      confirm_text='Remove'
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      {recorded_by ? `${recorded_by} recorded this. Only remove it if it was entered in error.` : 'It will be marked as entered in error.'}
    </ConfirmModal>
  )
}
