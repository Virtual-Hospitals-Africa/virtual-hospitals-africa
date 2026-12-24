import { assert } from 'std/assert/assert.ts'
import { useEffect, useRef, useState } from 'preact/hooks'
import { AsyncSearchProps } from './AsyncSearch.tsx'
import { OptionLike } from './Search.tsx'
import { AsyncSearchHookResult } from '../types.ts'

export default function useAsyncSearch<
  T extends OptionLike,
>({
  search_route,
  value,
  skip_blank_search,
  debounce_milliseconds = 2000,
  onSearchResults,
  onQueryBlanked,
}: AsyncSearchProps<T>): AsyncSearchHookResult<T> {
  const previous_search_route = useRef(search_route)
  const query_ref = useRef('')

  const [search, setSearch] = useState({
    query: value?.name ?? '',
    page: 1,
    // deno-lint-ignore no-explicit-any
    delay: null as any, // TODO: resolve Timeout vs. number type issue
    active_request: null as null | XMLHttpRequest,
    pages: [] as { results: T[]; page: number }[],
    has_next_page: false,
  })

  query_ref.current = search.query

  // Make a cancellable request when the query changes
  useEffect(() => {
    // A new search route invalidates every page we've accumulated so far
    const search_route_changed = previous_search_route.current !== search_route
    previous_search_route.current = search_route

    // Whitespace is not a query. A keystroke still in its debounce, or a response
    // already on the wire, must not repopulate results after the field is cleared.
    const query_is_blank = !search.query.trim()
    if (skip_blank_search && query_is_blank) {
      search.active_request?.abort()
      if (search.delay) clearTimeout(search.delay)
      onQueryBlanked?.()
      return setSearch((search) => ({
        ...search,
        page: 1,
        delay: null,
        active_request: null,
        pages: [],
        has_next_page: false,
      }))
    }

    const requested_query = search.query

    const url = new URL(search_route, location.href)
    url.searchParams.set('page', String(search_route_changed ? 1 : search.page))
    if (search.query) {
      url.searchParams.set('search', search.query)
    }
    search.active_request?.abort()
    if (search.delay) {
      clearTimeout(search.delay)
    }
    const request = new XMLHttpRequest()
    request.open('GET', url.toString())
    request.setRequestHeader('accept', 'application/json')
    request.onload = () => {
      if (request.status !== 200) {
        const event = new CustomEvent('show-alert', {
          detail: request.responseText,
        })
        return self.dispatchEvent(event)
      }
      const json = JSON.parse(request.responseText)
      const page = Array.isArray(json)
        ? {
          results: json,
          page: 1,
          has_next_page: false,
        }
        : json

      assert(
        Array.isArray(page.results),
        'Expected results to be an array or an object with a results key',
      )
      assert(
        typeof page.has_next_page === 'boolean',
        'Expected results to have a has_next_page key',
      )
      assert(
        typeof page.page === 'number',
        'Expected results to have a page key',
      )

      setSearch((search) => {
        if (search.active_request === request && search.query === requested_query) {
          assert(
            search.page === page.page,
            'Expected the page to match the request page',
          )
          const next_search = {
            query: search.query,
            page: page.page,
            delay: null,
            active_request: null,
            current_page: page,
            pages: [...search.pages, page],
            has_next_page: page.has_next_page,
          }
          onSearchResults?.(next_search)
          return next_search
        }
        return search
      })
    }

    const delay = setTimeout(() => {
      if (query_ref.current !== requested_query) return
      request.send()
      setSearch((search) => (
        search.query === requested_query ? { ...search, delay: null, active_request: request } : search
      ))
    }, search_route_changed ? 0 : debounce_milliseconds)

    setSearch((search) => ({
      ...search,
      ...(search_route_changed && {
        page: 1,
        pages: [],
        has_next_page: false,
      }),
      delay,
      active_request: null,
    }))
  }, [search.query, search.page, search_route])

  const loading = !!search.delay || !!search.active_request

  const loadMore = !loading && search.has_next_page
    ? () => {
      setSearch((search) => ({
        ...search,
        page: search.page + 1,
      }))
    }
    : undefined

  return {
    loading,
    loadMore,
    search,
    search_route,
    results: search.pages.flatMap((page) => page.results),
    // An unchanged query keeps its results: clearing them would not search again,
    // as happens when picking an option before typing anything
    setQuery: (query: string) =>
      setSearch((search) =>
        search.query === query ? search : {
          ...search,
          query,
          page: 1,
          pages: [],
          has_next_page: false,
        }
      ),
  }
}
