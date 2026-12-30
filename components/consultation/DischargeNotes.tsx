import type { ConsultationMedication } from '../../shared/consultation/prescriptions.ts'
import type { ConsultationOrder } from '../../shared/consultation/orders.ts'
import { longDate, slotDisplay } from '../../shared/consultation/dates.ts'
import { ADVICE_FOR_PATIENT, BRING_TO_APPOINTMENT, Reviewer, reviewerWhere, ReviewOutcome, ReviewRequest } from '../../shared/consultation/reviews.ts'
import type { RenderedDiagnosisWithHistory } from '../../types.ts'
import { todayISOInJohannesburg } from '../../util/date.ts'
import { Button } from '../library/Button.tsx'
import { CardText, OutlinedCard } from '../library/OutlinedCard.tsx'
import { StepHeading } from '../library/StepHeading.tsx'
import { diagnosisName } from './Diagnoses.tsx'

export type ReviewOfCase = { request: ReviewRequest; reviewer: Reviewer; outcome: ReviewOutcome }

// "Take 1 capsule", keeping the likes of "HIV" as they are
function lowerFirst(text: string) {
  return /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text
}

function ReviewNote({ review: { request, reviewer, outcome }, organization_name, request_review_route }: {
  review: ReviewOfCase
  organization_name: string
  request_review_route: string
}) {
  const { type, slot, joined_at } = request
  if (outcome === 'declined' || outcome === 'unanswered') {
    const office = `${reviewer.office.charAt(0).toUpperCase()}${reviewer.office.slice(1)}`
    return (
      <section id='discharge-review-declined' className='flex flex-col gap-2 rounded-lg bg-yellow-100 p-4 md:max-w-xl'>
        <h3 className='text-sm font-medium leading-5 text-yellow-800'>
          {office} {outcome === 'declined' ? 'declined the review' : 'did not respond'}
        </h3>
        <Button id='ask-someone-else' variant='tertiary' className='w-max text-sm!' href={request_review_route}>Ask someone else</Button>
      </section>
    )
  }
  const has_advice = outcome === 'confirmed' && (type === 'chart_review' || !!joined_at)
  if (has_advice) {
    return (
      <OutlinedCard id='discharge-advice' title={`Advice from ${reviewer.name}`}>
        {ADVICE_FOR_PATIENT.map((line) => <CardText key={line}>{line}</CardText>)}
      </OutlinedCard>
    )
  }
  if (outcome === 'confirmed' && type !== 'urgent_video_call') {
    const in_person = type === 'in_person'
    return (
      <OutlinedCard id='discharge-appointment' title='Your appointment'>
        {slot && <CardText>{slotDisplay(slot)}</CardText>}
        <CardText>{in_person ? reviewerWhere(reviewer) : `Video call with ${reviewer.name}, at ${organization_name}`}</CardText>
        {in_person && <CardText>{BRING_TO_APPOINTMENT}</CardText>}
      </OutlinedCard>
    )
  }
  return (
    <OutlinedCard id='discharge-waiting' title='Waiting for a response'>
      <CardText>We have asked {reviewer.name} to review your case.</CardText>
      <CardText>We will contact you when they answer.</CardText>
    </OutlinedCard>
  )
}

function whatWeFound(diagnosis: RenderedDiagnosisWithHistory) {
  const name = diagnosisName(diagnosis)
  switch (diagnosis.certainty) {
    case 'definite':
      return name
    case 'probable':
      return `Probable ${lowerFirst(name)}`
    default:
      return `Possible ${lowerFirst(name)}`
  }
}

function howToTake({ schedule, notes, self_reported }: ConsultationMedication) {
  const taking = self_reported ? 'Keep taking' : 'Take'
  return [schedule ? `${taking} ${lowerFirst(schedule)}` : `${taking} as before`, notes && lowerFirst(notes)].filter(Boolean).join(', ')
}

function whatToDo({ orderable: { type, name }, note, specimen }: ConsultationOrder) {
  switch (type) {
    case 'laboratory':
      return specimen ? `Give a ${lowerFirst(specimen)} sample at the laboratory today` : 'Go to the laboratory today'
    case 'diagnostic_test':
      return `Go for your ${lowerFirst(name)} today`
    default:
      return note
  }
}

function Instructions({ id, title, instructions }: {
  id: string
  title: string
  instructions: { id: string; name: string; instruction: string | null }[]
}) {
  if (!instructions.length) return null
  return (
    <OutlinedCard id={id} title={title}>
      <ul className='flex flex-col gap-3 text-sm leading-5 text-gray-600'>
        {instructions.map((item) => (
          <li key={item.id} className='flex flex-col'>
            <span>{item.name}</span>
            {item.instruction && <span>{item.instruction}</span>}
          </li>
        ))}
      </ul>
    </OutlinedCard>
  )
}

export function DischargeNotes({ patient_name, organization_name, review, diagnoses, medications, orders, request_review_route }: {
  patient_name: string
  organization_name: string
  // Null when no review was asked for
  review: ReviewOfCase | null
  diagnoses: RenderedDiagnosisWithHistory[]
  medications: ConsultationMedication[]
  orders: ConsultationOrder[]
  request_review_route: string
}) {
  const found = diagnoses.filter(({ certainty }) => certainty !== 'improbable')
  const taking = medications.filter(({ stopped_at }) => !stopped_at)
  const regimes = orders.filter(({ orderable }) => orderable.type === 'regime')
  const tests = orders.filter(({ orderable }) => orderable.type !== 'regime')

  return (
    <div className='flex flex-col gap-2'>
      <StepHeading title='Discharge notes' subtitle={`For ${patient_name} · ${longDate(todayISOInJohannesburg())}`} />
      {review && <ReviewNote review={review} organization_name={organization_name} request_review_route={request_review_route} />}
      {!!found.length && (
        <OutlinedCard id='discharge-found' title='What we found'>
          {found.map((diagnosis) => <CardText key={diagnosis.current.id}>{whatWeFound(diagnosis)}</CardText>)}
        </OutlinedCard>
      )}
      <Instructions
        id='discharge-medicines'
        title='Your medicines'
        instructions={[
          ...taking.map((medication) => ({ id: medication.id, name: medication.title, instruction: howToTake(medication) })),
          ...regimes.map((order) => ({ id: order.id, name: order.orderable.name, instruction: whatToDo(order) })),
        ]}
      />
      <Instructions
        id='discharge-tests'
        title='Your tests'
        instructions={tests.map((order) => ({ id: order.id, name: order.orderable.name, instruction: whatToDo(order) }))}
      />
    </div>
  )
}
