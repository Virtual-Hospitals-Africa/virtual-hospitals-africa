import { Dialog, DialogTitle, Transition } from '@headlessui/react'
import { ComponentChildren, Fragment } from 'preact'
import { ChevronRightIcon } from '../../components/library/icons/heroicons/outline.tsx'
import { ModalCloseButton } from '../StandardModal.tsx'

// A few choices rising from the bottom of the screen, over a page which dims behind them. As with
// a StandardModal, a click outside does nothing.
export function Sheet({ open, title, onClose, children }: {
  open: boolean
  title: string
  onClose(): void
  children: ComponentChildren
}) {
  return (
    <Transition.Root show={open} as={Fragment}>
      <Dialog className='relative z-50' onClose={() => {}}>
        <Transition.Child
          as={Fragment}
          enter='ease-out duration-200'
          enterFrom='opacity-0'
          enterTo='opacity-100'
          leave='ease-in duration-150'
          leaveFrom='opacity-100'
          leaveTo='opacity-0'
        >
          <div className='fixed inset-0 bg-gray-500/75' />
        </Transition.Child>
        <div className='fixed inset-0 flex items-end justify-center md:items-center'>
          <Transition.Child
            as={Fragment}
            enter='ease-out duration-200'
            enterFrom='translate-y-full'
            enterTo='translate-y-0'
            leave='ease-in duration-150'
            leaveFrom='translate-y-0'
            leaveTo='translate-y-full'
          >
            <Dialog.Panel className='relative w-full max-w-xl rounded-t-2xl bg-white px-4 pb-6 pt-2 shadow-xl md:rounded-2xl'>
              <ModalCloseButton onClose={onClose} />
              <div className='mx-auto h-1 w-9 rounded-full bg-gray-400 md:hidden' />
              <DialogTitle className='pb-2 pr-10 pt-4 text-base font-semibold leading-[22px] text-gray-800'>{title}</DialogTitle>
              {children}
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition.Root>
  )
}

export function SheetOption({ id, title, detail, onSelect }: { id: string; title: string; detail?: string; onSelect(): void }) {
  return (
    <button
      type='button'
      id={id}
      onClick={onSelect}
      className='flex w-full items-center gap-3 border-b border-gray-200 px-1 py-3.5 text-left last:border-b-0 hover:bg-gray-50'
    >
      <span className='flex flex-1 flex-col gap-0.5'>
        <span className='text-sm font-medium leading-5 text-gray-800'>{title}</span>
        {detail && <span className='text-xs text-gray-500'>{detail}</span>}
      </span>
      <ChevronRightIcon className='size-5 shrink-0 text-indigo-700' />
    </button>
  )
}
