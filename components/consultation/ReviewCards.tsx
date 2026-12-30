import { ADVICE, BRING_TO_APPOINTMENT, declinedReason, Reviewer, reviewerWhere, ReviewOutcome, ReviewRequest } from '../../shared/consultation/reviews.ts'
import { slotDisplay } from '../../shared/consultation/dates.ts'
import { LocalTime } from '../../islands/LocalTime.tsx'
import { CardText, OutlinedCard } from '../library/OutlinedCard.tsx'

export function AdviceCard({ reviewer }: { reviewer: Reviewer }) {
  return (
    <OutlinedCard id='review-advice' title={`From ${reviewer.name}`}>
      {ADVICE.map((line) => <CardText key={line}>{line}</CardText>)}
    </OutlinedCard>
  )
}

export function JoinedCall({ reviewer, joined_at }: { reviewer: Reviewer; joined_at: string }) {
  return (
    <OutlinedCard id='review-call' title={`Video call with ${reviewer.name}`}>
      <CardText>
        <LocalTime timestamp={joined_at} expected_time_range='any' /> · 6 minutes
      </CardText>
    </OutlinedCard>
  )
}

// What came of the request, or what is being waited for
export function OutcomeCard({ request: { type, slot }, reviewer, outcome, patient_first_name, organization_name }: {
  request: ReviewRequest
  reviewer: Reviewer
  outcome: ReviewOutcome
  patient_first_name: string
  organization_name: string
}) {
  const id = 'review-outcome'
  if (type === 'urgent_video_call' || outcome === 'unanswered') return null
  if (outcome === 'declined') {
    if (type === 'chart_review') return null
    return (
      <OutlinedCard id={id} title={`From ${reviewer.office}`}>
        <CardText>{declinedReason(reviewer)}</CardText>
      </OutlinedCard>
    )
  }
  if (outcome === 'waiting') {
    if (type === 'chart_review') return null
    const waiting_for = `Waiting for ${reviewer.office} to confirm`
    if (!slot) return <OutlinedCard id={id} title={waiting_for}>{null}</OutlinedCard>
    return (
      <OutlinedCard id={id} title={`Requested for ${slotDisplay(slot)}`}>
        <CardText>{waiting_for}</CardText>
      </OutlinedCard>
    )
  }
  if (type === 'chart_review') return <AdviceCard reviewer={reviewer} />
  if (type === 'in_person') {
    return (
      <OutlinedCard id={id} title={slot ? slotDisplay(slot) : `${reviewer.name} is expecting ${patient_first_name}`}>
        <CardText>{reviewerWhere(reviewer)}</CardText>
        <CardText>{BRING_TO_APPOINTMENT}</CardText>
      </OutlinedCard>
    )
  }
  return (
    <OutlinedCard id={id} title={slot ? slotDisplay(slot) : 'Call confirmed'}>
      <CardText>Video call with {reviewer.name}</CardText>
      <CardText>{patient_first_name} returns to {organization_name} for the call</CardText>
    </OutlinedCard>
  )
}
