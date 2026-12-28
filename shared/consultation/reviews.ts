import z from 'zod'

export const REVIEW_TYPES = ['urgent_video_call', 'scheduled_video_call', 'chart_review', 'in_person'] as const
export type ReviewType = typeof REVIEW_TYPES[number]

export const REVIEW_TYPE_TITLES: Record<ReviewType, string> = {
  urgent_video_call: 'Urgent video call',
  scheduled_video_call: 'Scheduled video call',
  chart_review: 'Chart review',
  in_person: 'In-person referral',
}

export type Reviewer = {
  id: string
  kind: 'person' | 'facility'
  name: string
  // As in "Waiting for Dr. Dube's office to confirm"
  office: string
  // "Pulmonologist", null of a facility
  role: string | null
  specialty: string
  facility: string
  distance_km: number
  online: boolean
  replies_in: string
  typical_response: string
  accepting_new_patients: boolean
  // How they respond to every request, as no one is there to
  responds: 'accepting' | 'declining' | 'never'
}

export type ReviewerTab = 'people' | 'facilities' | 'specialties'

export type SpecialtyResult = { id: string; name: string; description: string }

const slot_regex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

export const SlotSchema = z.string().regex(slot_regex).refine((slot) => !isNaN(new Date(slot).getTime()))

// A request for a review, carried in the query string until there is a model of them
export const ReviewRequestSchema = z.object({
  type: z.enum(REVIEW_TYPES),
  reviewer_id: z.string().uuid(),
  sent_at: z.string().datetime(),
  slot: SlotSchema.optional(),
  // When the video call was joined
  joined_at: z.string().datetime().optional(),
})

export type ReviewRequest = z.infer<typeof ReviewRequestSchema>

export type ReviewOutcome = 'waiting' | 'confirmed' | 'declined' | 'unanswered'

export type ReviewStep = {
  label: string
  status: 'done' | 'current' | 'upcoming' | 'failed'
}

export type ReviewProgress = {
  steps: ReviewStep[]
  outcome: ReviewOutcome
  // Before an urgent call goes unanswered
  seconds_left: number | null
}

export const SEEN_AFTER_SECONDS = 5
export const REVIEWING_AFTER_SECONDS = 10
export const ANSWERED_AFTER_SECONDS = 15
export const UNANSWERED_AFTER_SECONDS = 3 * 60

function confirmedLabel({ type, slot }: ReviewRequest): string {
  switch (type) {
    case 'chart_review':
      return 'Orders received'
    case 'in_person':
      return slot ? 'Appointment confirmed' : 'Referral accepted'
    default:
      return 'Call confirmed'
  }
}

// An office gets to a booking when it can, whereas these are of use only if answered soon
function neededSoon({ type }: ReviewRequest) {
  return type === 'urgent_video_call' || type === 'chart_review'
}

function outcomeAfter(seconds: number, request: ReviewRequest, { responds }: Pick<Reviewer, 'responds'>): ReviewOutcome {
  if (responds === 'never') return neededSoon(request) && seconds >= UNANSWERED_AFTER_SECONDS ? 'unanswered' : 'waiting'
  if (seconds < ANSWERED_AFTER_SECONDS) return 'waiting'
  return responds === 'accepting' ? 'confirmed' : 'declined'
}

function lastStep(outcome: ReviewOutcome, request: ReviewRequest): ReviewStep {
  switch (outcome) {
    case 'confirmed':
      return { label: confirmedLabel(request), status: 'done' }
    case 'waiting':
      return { label: confirmedLabel(request), status: 'upcoming' }
    default:
      return { label: neededSoon(request) ? 'Unavailable' : 'Denied', status: 'failed' }
  }
}

// How far along a request is, from how long ago it was sent
export function reviewProgress(request: ReviewRequest, reviewer: Pick<Reviewer, 'responds'>, now: Date): ReviewProgress {
  const seconds = Math.max(0, (now.getTime() - new Date(request.sent_at).getTime()) / 1000)
  const outcome = outcomeAfter(seconds, request, reviewer)
  const responsive = reviewer.responds !== 'never'

  const done = [
    { label: 'Request sent', is_done: true },
    { label: 'Seen', is_done: responsive && seconds >= SEEN_AFTER_SECONDS },
    { label: 'Reviewing case', is_done: responsive && seconds >= REVIEWING_AFTER_SECONDS },
  ]
  const current = outcome === 'waiting' ? done.find(({ is_done }) => !is_done) : undefined
  const steps = done.map((step): ReviewStep => {
    if (step.is_done) return { label: step.label, status: 'done' }
    return { label: step.label, status: step === current ? 'current' : 'upcoming' }
  })
  const last_step = lastStep(outcome, request)
  if (outcome === 'waiting' && !current) last_step.status = 'current'

  const counts_down = request.type === 'urgent_video_call' && (outcome === 'waiting' || outcome === 'unanswered')
  return {
    steps: [...steps, last_step],
    outcome,
    seconds_left: counts_down ? Math.max(0, Math.ceil(UNANSWERED_AFTER_SECONDS - seconds)) : null,
  }
}

export const ADVICE = ['Collect sputum today. Start TB treatment if GeneXpert is positive.', 'Continue amoxicillin. Review in 1 week.']
export const ADVICE_FOR_PATIENT = ['Start TB treatment if the sputum test is positive.', 'Come back in 1 week.']
export const BRING_TO_APPOINTMENT = 'Bring ID, clinic card and referral letter'

export function declinedReason({ kind }: Reviewer) {
  return kind === 'facility' ? 'No appointments are available at the moment.' : 'Not able to take on new cases at the moment.'
}

export function reviewerWhere({ name, facility, distance_km, kind }: Reviewer) {
  return `${kind === 'facility' ? `${name}, ` : ''}${facility} · ${distance_km} km`
}
