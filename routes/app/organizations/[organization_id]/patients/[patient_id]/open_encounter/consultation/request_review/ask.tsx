import { z } from 'zod'
import { postHandler } from '../../../../../../../../../backend/postHandler.ts'
import { ReviewerCard } from '../../../../../../../../../components/consultation/ReviewerCard.tsx'
import { BackLink, StepHeading } from '../../../../../../../../../components/consultation/StepHeading.tsx'
import { StepButton } from '../../../../../../../../../components/consultation/StepButton.tsx'
import { reviewers } from '../../../../../../../../../db/models/dummy/reviewers.ts'
import ChooseAppointment from '../../../../../../../../../islands/consultation/ChooseAppointment.tsx'
import PrioritySelection from '../../../../../../../../../islands/consultation/PrioritySelection.tsx'
import SlotPicker from '../../../../../../../../../islands/consultation/SlotPicker.tsx'
import { TextArea } from '../../../../../../../../../islands/form/inputs/textarea.tsx'
import { weekdaysAfter } from '../../../../../../../../../shared/consultation/dates.ts'
import { ORDER_PRIORITIES } from '../../../../../../../../../shared/consultation/orders.ts'
import { REVIEW_TYPE_TITLES, REVIEW_TYPES, ReviewType, SlotSchema } from '../../../../../../../../../shared/consultation/reviews.ts'
import { OpenEncounterWorkflowGetContext, OpenEncounterWorkflowPostContext, TrxOrDb } from '../../../../../../../../../types.ts'
import { warning } from '../../../../../../../../../util/alerts.ts'
import { assertOr400, assertOr404 } from '../../../../../../../../../util/assertOr.ts'
import { todayISOInJohannesburg } from '../../../../../../../../../util/date.ts'
import { path } from '../../../../../../../../../util/path.ts'
import redirect from '../../../../../../../../../util/redirect.ts'
import { OpenEncounterWorkflowPage } from '../../_middleware.tsx'

const SLOT_TIMES = ['09:00', '09:30', '10:30', '11:00', '14:00', '15:30']

// What is asked and who of, with what is settled of it so far
const AskQuerySchema = z.object({
  type: z.enum(REVIEW_TYPES),
  reviewer_id: z.string().uuid(),
  slot: SlotSchema.optional(),
  // An in-person referral for which an appointment is to be picked
  booking: z.literal('true').optional(),
})

const AskSchema = z.object({
  reason: z.coerce.string().optional(),
  priority: z.enum(ORDER_PRIORITIES).nullish(),
  appointment: z.enum(['book', 'without']).nullish(),
  day: z.string().nullish(),
  time: z.string().nullish(),
})

function slotDays() {
  return weekdaysAfter(todayISOInJohannesburg(), 5)
}

async function asked(trx: TrxOrDb, url: URL) {
  const parsed = AskQuerySchema.safeParse(Object.fromEntries(url.searchParams))
  assertOr404(parsed.success, 'No such request')
  const { type, reviewer_id, slot, booking } = parsed.data
  const reviewer = await reviewers.getById(trx, { id: reviewer_id })
  assertOr404(reviewer, `No reviewer ${reviewer_id}`)
  const picking_slot = type === 'scheduled_video_call' ? !slot : type === 'in_person' && !!booking
  return { type, reviewer, slot, picking_slot }
}

export const handler = postHandler(
  AskSchema,
  async (ctx: OpenEncounterWorkflowPostContext, { reason, priority, appointment, day, time }) => {
    const { trx, open_encounter_pathname } = ctx.state
    const { type, reviewer, slot, picking_slot } = await asked(trx, ctx.url)
    const request_review_route = `${open_encounter_pathname}/consultation/request_review`
    const asking = { type, reviewer_id: reviewer.id }

    function send(sent_slot?: string) {
      const request = { ...asking, slot: sent_slot, sent_at: new Date().toISOString() }
      return redirect(warning('Sample data only, so no request was sent', path(request_review_route, request)))
    }

    if (picking_slot) {
      assertOr400(day && slotDays().includes(day) && time && SLOT_TIMES.includes(time), 'Pick a time that is available')
      const picked = `${day}T${time}`
      return type === 'in_person' ? send(picked) : redirect(`${request_review_route}/ask`, { ...asking, slot: picked })
    }

    assertOr400(reason?.trim(), 'Missing the reason')
    if (type !== 'in_person') return send(slot)

    assertOr400(priority, 'Missing the priority')
    assertOr400(appointment, 'Missing whether to book an appointment')
    return appointment === 'book' ? redirect(`${request_review_route}/ask`, { ...asking, booking: true }) : send()
  },
)

const REASON_LABELS: Record<ReviewType, string> = {
  urgent_video_call: 'Reason for the call',
  scheduled_video_call: 'Reason for the call',
  chart_review: 'Reason for the review',
  in_person: 'Reason for referral',
}

function SubmitButton({ children }: { children: string }) {
  return <StepButton id='consultation-submit' type='submit'>{children}</StepButton>
}

export default OpenEncounterWorkflowPage(
  async function AskForReviewPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    const { trx, open_encounter_pathname } = ctx.state
    const { type, reviewer, picking_slot } = await asked(trx, ctx.url)
    const request_review_route = `${open_encounter_pathname}/consultation/request_review`
    const reviewer_route = `${request_review_route}/${reviewer.id}`

    if (picking_slot) {
      const booking = type === 'in_person'
      return {
        buttons: <SubmitButton>{booking ? 'Send referral' : 'Next →'}</SubmitButton>,
        children: (
          <div className='flex flex-col gap-3'>
            {booking
              ? <BackLink href={path(`${request_review_route}/ask`, { type, reviewer_id: reviewer.id })}>In-person referral</BackLink>
              : <BackLink href={reviewer_route}>{reviewer.name}</BackLink>}
            <StepHeading title={booking ? 'Book an appointment' : 'Schedule a video call'} />
            <SlotPicker days={slotDays()} times={SLOT_TIMES} />
          </div>
        ),
      }
    }

    return {
      buttons: type === 'in_person' ? <ChooseAppointment /> : <SubmitButton>Send request</SubmitButton>,
      children: (
        <div className='flex flex-col gap-3'>
          <BackLink href={reviewer_route}>{reviewer.name}</BackLink>
          <StepHeading title={REVIEW_TYPE_TITLES[type]} />
          <div className='md:max-w-xl'>
            <ReviewerCard reviewer={reviewer} href={reviewer_route} />
          </div>
          {type === 'in_person' && <PrioritySelection />}
          <TextArea name='reason' label={REASON_LABELS[type]} required rows={4} className='md:max-w-xl' />
        </div>
      ),
    }
  },
)
