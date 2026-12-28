import type { SearchResults } from '../../../types.ts'

// Finds the items whose name or description has every word searched for, all on one page
export function searchDummy<SearchTerms extends { search?: string }, T extends { name: string; description: string }>(
  items: T[],
  search_terms: SearchTerms,
): Promise<SearchResults<SearchTerms, T>> {
  const words = (search_terms.search ?? '').toLowerCase().split(/\s+/)
  const results = items.filter(({ name, description }) => {
    const searched = `${name} ${description}`.toLowerCase()
    return words.every((word) => searched.includes(word))
  })
  return Promise.resolve({ page: 1, rows_per_page: results.length, results, has_next_page: false, search_terms })
}
