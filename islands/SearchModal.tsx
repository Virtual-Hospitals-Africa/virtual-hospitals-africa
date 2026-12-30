import { DialogTitle } from '@headlessui/react'
import { Button } from '../components/library/Button.tsx'
import { Spinner } from '../components/library/Spinner.tsx'
import capitalize from '../util/capitalize.ts'
import { SearchInput } from './form/inputs/search.tsx'
import { StandardModal } from './StandardModal.tsx'
import useAsyncSearch from './useAsyncSearch.tsx'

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
}

function SearchModalContents<T extends SearchModalResult>(
  { title, placeholder, search_route, onSelect }: SearchModalProps<T>,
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
            <Button type='button' variant='ghostlink' size='sm' className='mx-1' onClick={loadMore}>Show more</Button>
          </li>
        )}
      </ul>
    </div>
  )
}

// Finds one thing to add, whose details are then asked for elsewhere
export function SearchModal<T extends SearchModalResult>({ open, onClose, ...props }: SearchModalProps<T> & { open: boolean; onClose(): void }) {
  return (
    <StandardModal open={open} onClose={onClose}>
      {open && <SearchModalContents {...props} />}
    </StandardModal>
  )
}
