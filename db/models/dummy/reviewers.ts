import { Reviewer, ReviewerTab, ReviewRequest, ReviewRequestSchema, SpecialtyResult } from '../../../shared/consultation/reviews.ts'
import type { SearchResults, TrxOrDb } from '../../../types.ts'
import { groupBy } from '../../../util/groupBy.ts'
import { pluralize } from '../../../util/pluralize.ts'
import { searchDummy } from './_search.ts'

const REVIEWERS: Reviewer[] = [
  {
    id: 'e0000000-0000-4000-8000-000000000001',
    kind: 'person',
    name: 'Dr. Funani Dube',
    office: "Dr. Dube's office",
    role: 'Pulmonologist',
    specialty: 'Pulmonology',
    facility: 'Gweru Provincial Hospital',
    distance_km: 42,
    online: true,
    replies_in: '~5 min',
    typical_response: 'About 5 minutes',
    accepting_new_patients: true,
    responds: 'accepting',
  },
  {
    id: 'e0000000-0000-4000-8000-000000000002',
    kind: 'facility',
    name: 'TB Clinic',
    office: 'the TB Clinic',
    role: null,
    specialty: 'Pulmonology',
    facility: 'Gweru Provincial Hospital',
    distance_km: 42,
    online: true,
    replies_in: '~1 day',
    typical_response: 'About 1 day',
    accepting_new_patients: true,
    responds: 'accepting',
  },
  {
    id: 'e0000000-0000-4000-8000-000000000003',
    kind: 'person',
    name: 'Dr. Tariro Moyo',
    office: "Dr. Moyo's office",
    role: 'General physician',
    specialty: 'General medicine',
    facility: 'Mkoba Polyclinic',
    distance_km: 8,
    online: false,
    replies_in: '~2 h',
    typical_response: 'About 2 hours',
    accepting_new_patients: true,
    responds: 'never',
  },
  {
    id: 'e0000000-0000-4000-8000-000000000004',
    kind: 'person',
    name: 'Dr. Simba Ncube',
    office: "Dr. Ncube's office",
    role: 'Pulmonologist',
    specialty: 'Pulmonology',
    facility: 'Bulawayo Central Hospital',
    distance_km: 164,
    online: false,
    replies_in: '~1 day',
    typical_response: 'About 1 day',
    accepting_new_patients: false,
    responds: 'declining',
  },
  {
    id: 'e0000000-0000-4000-8000-000000000005',
    kind: 'facility',
    name: 'Chest Clinic',
    office: 'the Chest Clinic',
    role: null,
    specialty: 'Pulmonology',
    facility: 'Bulawayo Central Hospital',
    distance_km: 164,
    online: true,
    replies_in: '~2 days',
    typical_response: 'About 2 days',
    accepting_new_patients: false,
    responds: 'declining',
  },
]

const SUGGESTED = REVIEWERS.slice(0, 3)

type ReviewerSearch = { search?: string; tab?: ReviewerTab }

function specialtyResults(): SpecialtyResult[] {
  const people = REVIEWERS.filter(({ kind }) => kind === 'person')
  return [...groupBy(people, 'specialty')].map(([specialty, specialists]) => ({
    id: specialty,
    name: specialty,
    description: `${specialists.length} ${pluralize('specialist', specialists.length)} · nearest ${
      Math.min(...specialists.map(({ distance_km }) => distance_km))
    } km`,
  }))
}

// Stands in for those who can review a case, and their answers, until there are models of them
export const reviewers = {
  suggested(_trx: TrxOrDb): Promise<Reviewer[]> {
    return Promise.resolve(SUGGESTED)
  },
  getById(_trx: TrxOrDb, { id }: { id: string }): Promise<Reviewer | null> {
    return Promise.resolve(REVIEWERS.find((reviewer) => reviewer.id === id) ?? null)
  },
  search(_trx: TrxOrDb, search_terms: ReviewerSearch): Promise<SearchResults<ReviewerSearch, Reviewer | SpecialtyResult>> {
    if (search_terms.tab === 'specialties') return searchDummy(specialtyResults(), search_terms)
    const kind = search_terms.tab === 'facilities' ? 'facility' : 'person'
    const searched = REVIEWERS
      .filter((reviewer) => reviewer.kind === kind)
      .map((reviewer) => ({ ...reviewer, description: `${reviewer.role ?? ''} ${reviewer.specialty} ${reviewer.facility}` }))
    return searchDummy(searched, search_terms)
  },
  // The request carried in a query string with who it was made to, null when there is none or it makes no sense
  async fromQuery(trx: TrxOrDb, query: URLSearchParams): Promise<{ request: ReviewRequest; reviewer: Reviewer } | null> {
    const parsed = ReviewRequestSchema.safeParse(Object.fromEntries(query))
    if (!parsed.success) return null
    const reviewer = await reviewers.getById(trx, { id: parsed.data.reviewer_id })
    if (!reviewer) return null
    if (parsed.data.type === 'scheduled_video_call' && !parsed.data.slot) return null
    return { request: parsed.data, reviewer }
  },
}
