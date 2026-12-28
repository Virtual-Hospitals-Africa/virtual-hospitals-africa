import { useSignal } from '@preact/signals'
import { ReviewerCard } from '../../components/consultation/ReviewerCard.tsx'
import { Spinner } from '../../components/library/Spinner.tsx'
import { ChevronRightIcon } from '../../components/library/icons/heroicons/outline.tsx'
import type { Reviewer, ReviewerTab, SpecialtyResult } from '../../shared/consultation/reviews.ts'
import cls from '../../util/cls.ts'
import { SearchInput } from '../form/inputs/search.tsx'
import useAsyncSearch from '../useAsyncSearch.tsx'

const TABS: { tab: ReviewerTab; label: string }[] = [
  { tab: 'people', label: 'People' },
  { tab: 'facilities', label: 'Facilities' },
  { tab: 'specialties', label: 'Specialties' },
]

function isReviewer(result: Reviewer | SpecialtyResult): result is Reviewer {
  return 'kind' in result
}

export default function ReviewerSearch({ search_route, reviewers_route, suggested }: {
  search_route: string
  reviewers_route: string
  suggested: Reviewer[]
}) {
  const tab = useSignal<ReviewerTab>('people')
  const { search, loading, setQuery, ...async_search } = useAsyncSearch<Reviewer | SpecialtyResult>({
    search_route: `${search_route}?tab=${tab.value}`,
    skip_blank_search: true,
    debounce_milliseconds: 300,
  })
  const results = async_search.results as (Reviewer | SpecialtyResult)[]
  const searching = !!search.query.trim()

  function hrefOf({ id }: Reviewer) {
    return `${reviewers_route}/${id}`
  }

  return (
    <div
      className='flex flex-col gap-2 md:max-w-xl'
      onKeyDown={(event) => {
        // Which would otherwise submit the page, skipping the step
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault()
      }}
    >
      <SearchInput
        name={null}
        value={search.query}
        placeholder='Search people, facilities or specialties'
        inputClassName='h-[42px]!'
        onInput={(event) => setQuery(event.currentTarget.value)}
      />
      {!searching && (
        <section id='suggested-reviewers' className='flex flex-col gap-2'>
          <h3 className='pt-1 text-xs text-gray-600'>Suggested</h3>
          {suggested.map((reviewer) => <ReviewerCard key={reviewer.id} reviewer={reviewer} href={hrefOf(reviewer)} />)}
        </section>
      )}
      {searching && (
        <>
          <div role='tablist' aria-label='Results' className='flex border-b border-gray-200'>
            {TABS.map((option) => (
              <button
                key={option.tab}
                type='button'
                role='tab'
                id={`reviewers-tab-${option.tab}`}
                aria-selected={tab.value === option.tab}
                onClick={() => tab.value = option.tab}
                className={cls(
                  '-mb-px flex-1 border-b-2 py-2 text-sm font-medium leading-5',
                  tab.value === option.tab ? 'border-indigo-700 text-indigo-700' : 'border-transparent text-gray-400',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div role='tabpanel' id='reviewer-results' aria-labelledby={`reviewers-tab-${tab.value}`} aria-live='polite' className='flex flex-col gap-2'>
            {results.map((result) =>
              isReviewer(result) ? <ReviewerCard key={result.id} reviewer={result} href={hrefOf(result)} /> : (
                <button
                  key={result.id}
                  type='button'
                  className='specialty-result flex items-center gap-3 rounded-lg border border-gray-200 px-4 py-3 text-left hover:bg-gray-50'
                  onClick={() => {
                    tab.value = 'people'
                    setQuery(result.name)
                  }}
                >
                  <span className='flex flex-1 flex-col gap-0.5'>
                    <span className='text-sm font-medium leading-5 text-gray-800'>{result.name}</span>
                    <span className='text-xs text-gray-600'>{result.description}</span>
                  </span>
                  <ChevronRightIcon className='size-5 text-indigo-700' />
                </button>
              )
            )}
            {loading && <Spinner className='mx-auto my-4 text-indigo-700' aria-hidden='true' />}
            {!loading && !results.length && <p className='px-1 py-2.5 text-sm text-gray-500'>No results</p>}
          </div>
        </>
      )}
    </div>
  )
}
