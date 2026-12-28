import { reviewerRole } from '../../../../../../../../../components/consultation/ReviewerCard.tsx'
import { BackLink } from '../../../../../../../../../components/consultation/StepHeading.tsx'
import { reviewers } from '../../../../../../../../../db/models/dummy/reviewers.ts'
import ChooseReviewType from '../../../../../../../../../islands/consultation/ChooseReviewType.tsx'
import { patientFirstName } from '../../../../../../../../../shared/consultation/patient_first_name.ts'
import { OpenEncounterWorkflowGetContext } from '../../../../../../../../../types.ts'
import { assertOr404 } from '../../../../../../../../../util/assertOr.ts'
import { getRequiredUUIDParam } from '../../../../../../../../../util/getParam.ts'
import { OpenEncounterWorkflowPage } from '../../_middleware.tsx'

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className='flex flex-col gap-0.5'>
      <dt className='text-xs text-gray-400'>{label}</dt>
      <dd className='text-sm font-medium leading-5 text-gray-800'>{value}</dd>
    </div>
  )
}

export default OpenEncounterWorkflowPage(
  async function ReviewerPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    const { trx, encounter, open_encounter_pathname } = ctx.state
    const id = getRequiredUUIDParam(ctx, 'reviewer_id')
    const reviewer = await reviewers.getById(trx, { id })
    assertOr404(reviewer, `No reviewer ${id}`)
    const { name, role, specialty, facility, distance_km, online, accepting_new_patients, typical_response } = reviewer
    const request_review_route = `${open_encounter_pathname}/consultation/request_review`

    return {
      buttons: (
        <ChooseReviewType
          ask_route={`${request_review_route}/ask`}
          reviewer_id={id}
          patient_first_name={patientFirstName(encounter.patient)}
        />
      ),
      children: (
        <div className='flex flex-col gap-3'>
          <BackLink href={request_review_route}>Results</BackLink>
          <section id='reviewer' aria-label={`${name}, ${reviewerRole(reviewer)}`} className='rounded-lg border border-gray-200 bg-white p-4 md:max-w-xl'>
            <h3 className='pb-3 text-base font-semibold leading-[22px] text-gray-800'>{name}</h3>
            <dl className='flex flex-col gap-2.5'>
              <Detail label='Specialty' value={role ?? specialty} />
              <Detail label='Facility' value={`${facility} · ${distance_km} km`} />
              <Detail label='Office' value={online ? 'Online now' : 'Offline'} />
              <Detail label='New patients' value={accepting_new_patients ? 'Accepting' : 'Not accepting'} />
              <Detail label='Typical response' value={typical_response} />
            </dl>
          </section>
        </div>
      ),
    }
  },
)
