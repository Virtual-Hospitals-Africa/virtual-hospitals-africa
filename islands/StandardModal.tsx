import { Dialog, DialogTitle, Transition } from '@headlessui/react'
import { ComponentChildren, Fragment } from 'preact'
import { XMarkIcon } from '../components/library/icons/heroicons/outline.tsx'
import cls from '../util/cls.ts'

const PLACEMENTS = {
  center: {
    scroller: 'overflow-y-auto',
    container: 'items-center p-4',
    hidden: 'opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95',
    shown: 'opacity-100 translate-y-0 sm:scale-100',
    panel: 'max-w-2xl rounded-2xl',
  },
  bottom: {
    scroller: 'overflow-hidden',
    container: 'h-full items-end md:items-center',
    hidden: 'translate-y-full',
    shown: 'translate-y-0',
    panel: 'max-w-xl rounded-t-2xl md:rounded-2xl',
  },
}

function ModalCloseButton({ onClose }: { onClose(): void }) {
  return (
    <button
      type='button'
      aria-label='Close'
      className='absolute right-4 top-4 flex size-8 items-center justify-center text-gray-400 hover:text-gray-600'
      onClick={onClose}
    >
      <XMarkIcon className='size-5' />
    </button>
  )
}

/*
  A modal over the page, which dims behind it. Dismissing it (a click outside, Escape) does
  nothing: it closes only through its own buttons, so what was entered in it isn't lost to a
  stray click. Its contents are usually a StandardModalForm.
*/
export function StandardModal({ open, placement = 'center', onClose, afterLeave, children }: {
  open: boolean
  // At the bottom, it rises from the edge of a phone's screen
  placement?: keyof typeof PLACEMENTS
  // Called by the X at the top right, leaving everything as it was before the modal opened
  onClose(): void
  // Once it has finished animating closed
  afterLeave?(): void
  children: ComponentChildren
}) {
  const { scroller, container, hidden, shown, panel } = PLACEMENTS[placement]
  return (
    <Transition.Root show={open} as={Fragment} afterLeave={afterLeave}>
      <Dialog className='relative z-50' onClose={() => {}}>
        <Transition.Child
          as={Fragment}
          enter='ease-out duration-300'
          enterFrom='opacity-0'
          enterTo='opacity-100'
          leave='ease-in duration-200'
          leaveFrom='opacity-100'
          leaveTo='opacity-0'
        >
          <div className='fixed inset-0 bg-gray-500/75 transition-opacity' />
        </Transition.Child>

        <div className={cls('fixed inset-0 z-10', scroller)}>
          <div className={cls('flex min-h-full justify-center', container)}>
            <Transition.Child
              as={Fragment}
              enter='ease-out duration-300'
              enterFrom={hidden}
              enterTo={shown}
              leave='ease-in duration-200'
              leaveFrom={shown}
              leaveTo={hidden}
            >
              <Dialog.Panel className={cls('relative w-full transform overflow-hidden bg-white shadow-xl transition-all', panel)}>
                <ModalCloseButton onClose={onClose} />
                {children}
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition.Root>
  )
}

// A titled form whose fields scroll between its title and its footer's buttons
export function StandardModalForm({ id, title, subtitle, above_footer, footer, onSubmit, children }: {
  id?: string
  title: ComponentChildren
  subtitle?: ComponentChildren
  // Stays in view while the fields scroll
  above_footer?: ComponentChildren
  footer: ComponentChildren
  onSubmit(): void
  children: ComponentChildren
}) {
  return (
    <form
      id={id}
      className='flex flex-col max-h-[90vh]'
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <div className='px-12 pt-8 pb-4 text-center'>
        <DialogTitle className='text-xl font-bold text-gray-900'>{title}</DialogTitle>
        {subtitle && <p className='mt-1 text-sm text-gray-500'>{subtitle}</p>}
      </div>
      <div className='overflow-y-auto flex-1 px-6 pb-4 flex flex-col gap-5'>
        {children}
      </div>
      {above_footer && <div className='border-t border-gray-200 px-6 py-2.5 shadow-[0px_-4px_12px_0px_#00000014]'>{above_footer}</div>}
      <div className='flex gap-3 border-t border-gray-100 px-6 py-4'>
        {footer}
      </div>
    </form>
  )
}
