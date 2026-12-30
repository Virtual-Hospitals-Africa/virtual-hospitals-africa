import { DialogTitle } from '@headlessui/react'
import { ComponentChildren } from 'preact'
import { RowContents } from '../components/library/RecordRow.tsx'
import { StandardModal } from './StandardModal.tsx'

// A few choices rising from the bottom of the screen
export function Sheet({ open, title, onClose, children }: {
  open: boolean
  title: string
  onClose(): void
  children: ComponentChildren
}) {
  return (
    <StandardModal open={open} onClose={onClose} placement='bottom'>
      <div className='px-4 pb-6 pt-2'>
        <div className='mx-auto h-1 w-9 rounded-full bg-gray-400 md:hidden' />
        <DialogTitle className='pb-2 pr-10 pt-4 text-base font-semibold leading-[22px] text-gray-800'>{title}</DialogTitle>
        {children}
      </div>
    </StandardModal>
  )
}

export function SheetOption({ id, title, detail, onSelect }: { id: string; title: string; detail?: string; onSelect(): void }) {
  return (
    <button
      type='button'
      id={id}
      onClick={onSelect}
      className='flex w-full border-b border-gray-200 px-1 py-3.5 text-left last:border-b-0 hover:bg-gray-50'
    >
      <RowContents title={title} subtitle={detail} />
    </button>
  )
}
