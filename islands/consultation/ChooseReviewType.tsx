import { useSignal } from '@preact/signals'
import { StepButton } from '../../components/consultation/StepButton.tsx'
import type { ReviewType } from '../../shared/consultation/reviews.ts'
import { Sheet, SheetOption } from './Sheet.tsx'

export default function ChooseReviewType({ ask_route, reviewer_id, patient_first_name }: {
  ask_route: string
  reviewer_id: string
  patient_first_name: string
}) {
  const open = useSignal(false)
  const options: { type: ReviewType; title: string; detail: string }[] = [
    { type: 'urgent_video_call', title: 'Urgent video call', detail: `Now, with ${patient_first_name} in the room` },
    { type: 'scheduled_video_call', title: 'Schedule a video call', detail: 'Pick a time that suits' },
    { type: 'chart_review', title: 'Chart review', detail: 'No call needed' },
    { type: 'in_person', title: 'In-person referral', detail: `${patient_first_name} goes to see them` },
  ]
  return (
    <>
      <StepButton id='request-review' type='button' onClick={() => open.value = true}>Request review</StepButton>
      <Sheet open={open.value} title='What do you need?' onClose={() => open.value = false}>
        {options.map(({ type, title, detail }) => (
          <SheetOption
            key={type}
            id={`review-type-${type}`}
            title={title}
            detail={detail}
            onSelect={() => location.assign(`${ask_route}?type=${type}&reviewer_id=${reviewer_id}`)}
          />
        ))}
      </Sheet>
    </>
  )
}
