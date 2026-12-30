import { useSignal } from '@preact/signals'
import { ReviewerCard } from '../../components/consultation/ReviewerCard.tsx'
import { RecordRow } from '../../components/library/RecordRow.tsx'
import { Spinner } from '../../components/library/Spinner.tsx'
import { TabList } from '../../components/library/TabList.tsx'
import type { Reviewer, ReviewerTab, SpecialtyResult } from '../../shared/consultation/reviews.ts'
import { SearchInput } from '../form/inputs/search.tsx'
import useAsyncSearch from '../useAsyncSearch.tsx'

const TABS: { key: ReviewerTab; label: string }[] = [
  { key: 'people', label: 'People' },
  { key: 'facilities', label: 'Facilities' },
  { key: 'specialties', label: 'Specialties' },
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
          <TabList label='Results' id_prefix='reviewers-tab' tabs={TABS} selected={tab.value} onSelect={(key) => tab.value = key} full_width />
          <div role='tabpanel' id='reviewer-results' aria-labelledby={`reviewers-tab-${tab.value}`} aria-live='polite' className='flex flex-col gap-2'>
            {results.map((result) =>
              isReviewer(result) ? <ReviewerCard key={result.id} reviewer={result} href={hrefOf(result)} /> : (
                <RecordRow
                  key={result.id}
                  className='specialty-result'
                  title={result.name}
                  subtitle={result.description}
                  onClick={() => {
                    tab.value = 'people'
                    setQuery(result.name)
                  }}
                />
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
