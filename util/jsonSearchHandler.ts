import { json } from '../util/responses.ts'
import type { LoggedInHealthWorkerContext, SearchResults, TrxOrDb } from '../types.ts'

/*
  An array search term, spelled either as a JSON array or, for want of quoting, as a bare
  comma-separated list in brackets. The JSON form is what to reach for: it is the only one
  that survives a value containing a comma.
*/
function parseArrayParam(value: string): string[] {
  try {
    const parsed = JSON.parse(value)
    if (Array.isArray(parsed)) return parsed
  } catch {
    // Not JSON, so it is the bare form
  }
  return value.slice(1, -1).split(',')
}

export function jsonSearchHandler<
  SearchTerms,
  RenderedResult,
  // deno-lint-ignore no-explicit-any
  Ctx extends LoggedInHealthWorkerContext<any>,
>(
  model: {
    search(
      trx: TrxOrDb,
      search_terms: SearchTerms,
      opts: { page: number; rows_per_page?: number },
    ): Promise<SearchResults<SearchTerms, RenderedResult>>
  },
  default_search_terms?:
    | Partial<SearchTerms>
    | ((
      ctx: Ctx,
    ) => Partial<SearchTerms>),
  opts?: { verbose?: boolean | string; rows_per_page?: number },
) {
  return {
    GET(ctx: Ctx) {
      if (opts?.verbose) {
        console.log('Searching', {
          url: ctx.url,
          state: ctx.state,
        })
      }
      const accepts_json = ctx.req.headers.get('accept') === 'application/json'
      const response = accepts_json ? json : json.humanReadable

      let page = 1
      // deno-lint-ignore no-explicit-any
      const search_terms: any = typeof default_search_terms === 'function'
        // deno-lint-ignore no-explicit-any
        ? default_search_terms(ctx as any)
        // A copy, as the query params below would otherwise carry over into every later request
        : { ...default_search_terms }

      ctx.url.searchParams.forEach((value, key) => {
        if (key in search_terms && typeof default_search_terms === 'function') {
          return
        }
        if (key === 'page') {
          page = parseInt(value) || 1
        } else if (value === 'true' || value === 'false') {
          search_terms[key] = value === 'true'
        } else if (value.startsWith('[')) {
          search_terms[key] = parseArrayParam(value)
        } else {
          search_terms[key] = value
          // TODO use zod to parse all this?
          // const as_int = parseInt(value)
          // search_terms[key] = isNaN(as_int) ? value : as_int
        }
      })

      return model
        .search(ctx.state.trx, search_terms, { ...opts, page })
        .then(response)
    },
  }
}
