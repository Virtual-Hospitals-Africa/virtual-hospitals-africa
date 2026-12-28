import { DialogTitle } from '@headlessui/react'
import { Spinner } from '../../components/library/Spinner.tsx'
import { XMarkIcon } from '../../components/library/icons/heroicons/outline.tsx'
import capitalize from '../../util/capitalize.ts'
import { SearchInput } from '../form/inputs/search.tsx'
import { StandardModal } from '../StandardModal.tsx'
import useAsyncSearch from '../useAsyncSearch.tsx'

export type SearchModalResult = {
  id?: string
  name: string
  description?: string | null
  category?: string | null
}

type SearchModalProps<T extends SearchModalResult> = {
  title: string
  placeholder: string
  search_route: string
  onSelect(result: T): void
  onClose(): void
}

function SearchModalContents<T extends SearchModalResult>(
  { title, placeholder, search_route, onSelect, onClose }: SearchModalProps<T>,
) {
  const { search, loading, loadMore, setQuery, ...async_search } = useAsyncSearch<T>({
    search_route,
    skip_blank_search: true,
    debounce_milliseconds: 300,
  })
  const results = async_search.results as T[]
  const no_results = !loading && !!search.query.trim() && !results.length

  return (
    <div className='flex flex-col h-[80vh] px-6 pt-8 pb-4 gap-4'>
      <button
        type='button'
        aria-label='Close'
        className='absolute right-4 top-4 flex size-8 items-center justify-center text-gray-400 hover:text-gray-600'
        onClick={onClose}
      >
        <XMarkIcon className='size-5' />
      </button>
      <DialogTitle className='text-xl font-bold text-gray-900 text-center'>{title}</DialogTitle>
      <SearchInput
        name={null}
        value={search.query}
        placeholder={placeholder}
        inputClassName='h-12!'
        onInput={(event) => setQuery(event.currentTarget.value)}
      />
      <ul className='flex-1 overflow-y-auto flex flex-col' aria-live='polite'>
        {results.map((result) => {
          const description = result.description ?? result.category
          return (
            <li key={result.id ?? result.name}>
              <button
                type='button'
                className='search-modal-result flex w-full flex-col gap-0.5 rounded-md px-1 py-2.5 text-left hover:bg-gray-50'
                onClick={() => onSelect(result)}
              >
                <span className='text-sm font-medium leading-5 text-gray-800'>{result.name}</span>
                {description && <span className='text-xs text-gray-400'>{capitalize(description, { just_first: true })}</span>}
              </button>
            </li>
          )
        })}
        {loading && (
          <li className='flex justify-center py-4'>
            <Spinner className='text-indigo-700' aria-hidden='true' />
          </li>
        )}
        {no_results && <li className='px-1 py-2.5 text-sm text-gray-500'>No results</li>}
        {loadMore && (
          <li>
            <button type='button' className='px-1 py-2.5 text-sm font-medium text-indigo-700' onClick={loadMore}>Show more</button>
          </li>
        )}
      </ul>
    </div>
  )
}

// Finds one thing to add, whose details are then asked for elsewhere
export function SearchModal<T extends SearchModalResult>({ open, ...props }: SearchModalProps<T> & { open: boolean }) {
  return (
    <StandardModal open={open}>
      {open && <SearchModalContents {...props} />}
    </StandardModal>
  )
}
