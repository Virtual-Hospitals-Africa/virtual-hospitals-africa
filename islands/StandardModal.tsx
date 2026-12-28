import { Dialog, DialogTitle, Transition } from '@headlessui/react'
import { ComponentChildren, Fragment } from 'preact'

/*
  A modal over the page, which dims behind it. Dismissing it (a click outside, Escape) does
  nothing: it closes only through its own buttons, so what was entered in it isn't lost to a
  stray click. Its contents are usually a StandardModalForm.
*/
export function StandardModal({ open, afterLeave, children }: {
  open: boolean
  // Once it has finished animating closed
  afterLeave?(): void
  children: ComponentChildren
}) {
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

        <div className='fixed inset-0 z-10 overflow-y-auto'>
          <div className='flex min-h-full items-center justify-center p-4'>
            <Transition.Child
              as={Fragment}
              enter='ease-out duration-300'
              enterFrom='opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95'
              enterTo='opacity-100 translate-y-0 sm:scale-100'
              leave='ease-in duration-200'
              leaveFrom='opacity-100 translate-y-0 sm:scale-100'
              leaveTo='opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95'
            >
              <Dialog.Panel className='relative w-full max-w-2xl transform overflow-hidden rounded-2xl bg-white shadow-xl transition-all'>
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
      <div className='px-6 pt-8 pb-4 text-center'>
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
