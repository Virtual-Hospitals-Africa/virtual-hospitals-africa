import type { ReviewOutcome, ReviewRequest } from '../../shared/consultation/reviews.ts'
import { path } from '../../util/path.ts'
import type { ButtonVariant } from '../library/Button.tsx'
import { StepButton } from './StepButton.tsx'

function askAnotherText({ type, joined_at }: ReviewRequest) {
  if (type === 'in_person') return 'Refer elsewhere'
  return type === 'urgent_video_call' && !joined_at ? 'Call someone else' : 'Ask someone else'
}

function Next({ variant }: { variant?: ButtonVariant }) {
  return <StepButton id='consultation-submit' type='submit' variant={variant}>Next →</StepButton>
}

// What can be done about a request as it stands
export function ReviewActions({ request, outcome, request_review_route, waiting_room_route }: {
  request: ReviewRequest
  outcome: ReviewOutcome
  request_review_route: string
  waiting_room_route: string
}) {
  const { type, joined_at } = request

  function AskAnother({ variant }: { variant?: ButtonVariant }) {
    return <StepButton id='ask-someone-else' href={request_review_route} variant={variant}>{askAnotherText(request)}</StepButton>
  }

  if (joined_at) {
    return (
      <>
        <AskAnother variant='tertiary' />
        <Next />
      </>
    )
  }
  if (outcome === 'unanswered' || outcome === 'declined') {
    // An urgent call unanswered leaves the patient waiting on someone
    if (type === 'urgent_video_call') return <AskAnother />
    return (
      <>
        <Next variant='tertiary' />
        <AskAnother />
      </>
    )
  }
  if (type === 'urgent_video_call') {
    if (outcome === 'waiting') return <AskAnother variant='tertiary' />
    return (
      <>
        <AskAnother variant='tertiary' />
        <StepButton id='join-call' href={path(request_review_route, { ...request, joined_at: new Date().toISOString() })}>Join call</StepButton>
      </>
    )
  }
  if (outcome === 'confirmed') return <Next />
  if (type === 'in_person') {
    return (
      <>
        <AskAnother variant='tertiary' />
        <Next />
      </>
    )
  }
  return (
    <div className='stacked-buttons flex gap-2 max-md:w-full max-md:flex-wrap md:gap-6'>
      <AskAnother variant='tertiary' />
      <StepButton id='move-to-waiting-room' type='submit' formaction={waiting_room_route} variant='tertiary'>
        Move to waiting room
      </StepButton>
      <div className='flex max-md:w-full'>
        <Next />
      </div>
    </div>
  )
}
