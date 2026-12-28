import { ReviewActions } from '../../../../../../../../components/consultation/ReviewActions.tsx'
import { AdviceCard, JoinedCall, OutcomeCard } from '../../../../../../../../components/consultation/ReviewCards.tsx'
import { StepHeading } from '../../../../../../../../components/consultation/StepHeading.tsx'
import { StepButton } from '../../../../../../../../components/consultation/StepButton.tsx'
import { reviewers } from '../../../../../../../../db/models/dummy/reviewers.ts'
import ReviewerSearch from '../../../../../../../../islands/consultation/ReviewerSearch.tsx'
import ReviewTracker from '../../../../../../../../islands/consultation/ReviewTracker.tsx'
import { patientFirstName } from '../../../../../../../../shared/consultation/patient_first_name.ts'
import { REVIEW_TYPE_TITLES, reviewProgress } from '../../../../../../../../shared/consultation/reviews.ts'
import { OpenEncounterWorkflowGetContext, OpenEncounterWorkflowPostContext } from '../../../../../../../../types.ts'
import { exists } from '../../../../../../../../util/exists.ts'
import redirect from '../../../../../../../../util/redirect.ts'
import { completeAndProceedToNextStep, OpenEncounterWorkflowPage } from '../_middleware.tsx'

export const handler = {
  async POST(ctx: OpenEncounterWorkflowPostContext) {
    const asked_for = await reviewers.fromQuery(ctx.state.trx, ctx.url.searchParams)
    const next_step = await completeAndProceedToNextStep(ctx)
    return redirect(exists(next_step.headers.get('Location')), asked_for?.request)
  },
}

export default OpenEncounterWorkflowPage(
  async function RequestReviewPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    const { trx, encounter, organization, open_encounter_pathname } = ctx.state
    const request_review_route = `${open_encounter_pathname}/consultation/request_review`
    const asked_for = await reviewers.fromQuery(trx, ctx.url.searchParams)

    if (!asked_for) {
      return {
        buttons: <StepButton id='skip-review' type='submit' variant='tertiary'>Skip</StepButton>,
        children: (
          <div className='flex flex-col gap-2'>
            <StepHeading title='Request a review' />
            <ReviewerSearch search_route='/app/dummy/reviewers' reviewers_route={request_review_route} suggested={await reviewers.suggested(trx)} />
          </div>
        ),
      }
    }

    const { request, reviewer } = asked_for
    const now = new Date()
    const { outcome } = reviewProgress(request, reviewer, now)
    const actions = (
      <ReviewActions
        request={request}
        outcome={outcome}
        request_review_route={request_review_route}
        waiting_room_route={`${open_encounter_pathname}/move-to-waiting-room`}
      />
    )

    if (request.joined_at) {
      return {
        buttons: actions,
        children: (
          <div className='flex flex-col gap-2'>
            <StepHeading title='Review' />
            <JoinedCall reviewer={reviewer} joined_at={request.joined_at} />
            <AdviceCard reviewer={reviewer} />
          </div>
        ),
      }
    }

    return {
      buttons: actions,
      children: (
        <div className='flex flex-col gap-2'>
          <StepHeading title={REVIEW_TYPE_TITLES[request.type]} />
          <ReviewTracker request={request} reviewer={reviewer} server_now={now.toISOString()} />
          <OutcomeCard
            request={request}
            reviewer={reviewer}
            outcome={outcome}
            patient_first_name={patientFirstName(encounter.patient)}
            organization_name={organization.name}
          />
        </div>
      ),
    }
  },
)

// import { completeAndProceedToNextStep, OpenEncounterWorkflowPage } from '../_middleware.tsx'
// import { TabProps, Tabs } from '../../../../../../../../components/library/Tabs.tsx'
// import hrefFromCtx from '../../../../../../../../util/hrefFromCtx.ts'
// import { assertOrRedirect } from '../../../../../../../../util/assertOr.ts'
// import { doctor_reviews } from '../../../../../../../../db/models/doctor_reviews.ts'
// import { events } from '../../../../../../../../db/models/events.ts'
// import { OrganizationView } from '../../../../../../../../islands/request-review/OrganizationView.tsx'
// import { promiseProps } from '../../../../../../../../util/promiseProps.ts'
// import { parseRequest } from '../../../../../../../../backend/parseForm.ts'
// import z from 'zod'
// import redirect from '../../../../../../../../util/redirect.ts'
// import { completedRegistration } from '../../../../../../../../shared/patient_registration.ts'
// import { assert } from 'std/assert/assert.ts'

// function searchByHref<T>(
//   ctx: OpenEncounterWorkflowPostContext<T>,
//   search_by: string,
// ) {
//   return hrefFromCtx(ctx, (url) => {
//     url.searchParams.set('search_by', search_by)
//   })
// }

// function getView(ctx: OpenEncounterWorkflowPostContext) {
//   const search_by = ctx.url.searchParams.get('search_by')
//   const organization_href = searchByHref(ctx, 'organizations')
//   assertOrRedirect(search_by, organization_href)

//   const tabs: TabProps[] = [
//     {
//       tab: 'organizations',
//       href: searchByHref(ctx, 'organizations'),
//       active: search_by === 'organizations',
//     },
//     {
//       tab: 'health professionals',
//       href: searchByHref(ctx, 'professionals'),
//       active: search_by === 'professionals',
//     },
//   ]

//   return { tabs }
// }

// const ReviewRequestSchema = z.object({
//   organization_id: z.string().uuid().optional(),
//   doctor_id: z.string().uuid().optional(),
//   requester_notes: z.string().optional(),
// }).refine(
//   (data) => data.organization_id || data.doctor_id,
//   {
//     message: 'Must request a review from a doctor or an organization',
//     path: ['organization_id'],
//   },
// )
//   .refine(
//     (data) => !!data.organization_id === !data.doctor_id,
//     {
//       message: 'Must request a review from a doctor or an organization, but not both',
//       path: ['organization_id'],
//     },
//   )

// const PostSchema = z.object({
//   review_request: ReviewRequestSchema.optional(),
// })

// export const handler = {
//   async POST(ctx: OpenEncounterWorkflowPostContext) {
//     const req = ctx.req
//     const { trx, encounter, encounter_employee_presence, patient } = ctx.state
//     const { completing_step, made_request } = await promiseProps({
//       completing_step: completeAndProceedToNextStep(ctx),
//       made_request: parseRequest(
//         req,
//         PostSchema.parse,
//       ).then(async (body) => {
//         if (!body.review_request) return false
//         const review_request = await doctor_reviews.upsertRequest(trx, {
//           ...body.review_request,
//           requested_by: encounter_employee_presence.patient_encounter_employee_id,
//           patient_id: encounter.patient.id,
//           patient_encounter_id: encounter.patient_encounter_id,
//         })

//         await events.insert(trx, {
//           type: 'ReviewRequested',
//           data: {
//             review_request_id: review_request.id,
//           },
//         })

//         return true
//       }),
//     })

//     // TODO: distinguish between Async and sync
//     if (made_request) {
//       const success = encodeURIComponent(
//         `You have submitted a case review request for ${patient.name}. Please have them wait to be seen.`,
//       )
//       return redirect(
//         `/app/organizations/${encounter_employee_presence.organization_id}/waiting_room?just_encountered_patient_id=${encounter.patient_encounter_id}&success=${success}`,
//       )
//     }

//     return completing_step
//   },
// }

// // TODO support initial search
// export function RequestReviewPage(
//   ctx: OpenEncounterWorkflowPostContext,
// ) {
//   const { patient } = ctx.state
//   assert(completedRegistration(patient))
//   const organization_search_url = ctx.url.pathname.replace(
//     '/request_review',
//     '/nearest_organizations',
//   )
//   const show_tabs = false

//   return (
//     <>
//       {show_tabs && <Tabs {...getView(ctx)} />}
//       <OrganizationView
//         current_url={ctx.url.toString()}
//         search_url={organization_search_url}
//         organizations={[]}
//         concerning_patient={patient}
//       />
//     </>
//   )
// }

// export default OpenEncounterWorkflowPage(RequestReviewPage)
