import { JSX } from 'preact'
import { Signal } from '@preact/signals'
import { Button } from '../library/Button.tsx'
import { PlusIcon } from '../library/icons/heroicons/outline.tsx'

export const INBOX_CHECKBOX_CLASS = 'border-gray-300 text-indigo-600 focus:ring-indigo-600 w-4 h-4 border-1 rounded-sm'

// Above a list of conversations or drafts: what can be done to those selected in it, and starting a new one
export function InboxToolbar({ ids, selected_ids, buttons, new_thread_href }: {
  // Everything listed
  ids: string[]
  selected_ids: Signal<Set<string>>
  buttons: { id: string; title: string; icon: JSX.Element; onClick(): void }[]
  new_thread_href: string
}) {
  const all_selected = !!ids.length && ids.every((id) => selected_ids.value.has(id))
  return (
    <div className='h-16 px-2 flex items-center justify-between border-b'>
      <div className='flex items-center'>
        <input
          checked={all_selected}
          type='checkbox'
          aria-label='Select all'
          className={INBOX_CHECKBOX_CLASS}
          onInput={() => selected_ids.value = new Set(all_selected ? [] : ids)}
        />
        <span className='bg-gray-300 h-6 w-[.5px] mx-3'></span>
        <div className='flex items-center space-x-2'>
          {buttons.map(({ id, title, icon, onClick }) => (
            <button
              key={id}
              id={id}
              type='button'
              // Without a selection there is nothing to act on
              disabled={!selected_ids.value.size}
              onClick={onClick}
              // Labelled in words: an envelope alone doesn't say whether it marks read or unread
              className='inline-flex items-center gap-1.5 text-sm font-medium text-gray-700 px-2.5 py-1 border border-gray-300 rounded-lg shadow hover:bg-gray-200 transition duration-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent'
            >
              {icon}
              {title}
            </button>
          ))}
        </div>
      </div>
      <Button href={new_thread_href} title='New message' aria-label='New message' className='!px-2'>
        <PlusIcon className='h-5 w-5' />
      </Button>
    </div>
  )
}
