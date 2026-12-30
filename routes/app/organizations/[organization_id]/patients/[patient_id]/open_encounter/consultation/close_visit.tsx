import { z } from 'zod'
import { postHandler } from '../../../../../../../../backend/postHandler.ts'
import { DischargeNotes } from '../../../../../../../../components/consultation/DischargeNotes.tsx'
import { consultation_medications } from '../../../../../../../../db/models/consultation_medications.ts'
import { diagnoses } from '../../../../../../../../db/models/diagnoses.ts'
import { orders } from '../../../../../../../../db/models/dummy/orders.ts'
import { reviewers } from '../../../../../../../../db/models/dummy/reviewers.ts'
import { patient_encounters } from '../../../../../../../../db/models/patient_encounters.ts'
import { patientFirstName } from '../../../../../../../../shared/consultation/patient_first_name.ts'
import { reviewProgress } from '../../../../../../../../shared/consultation/reviews.ts'
import type { OpenEncounterWorkflowGetContext, OpenEncounterWorkflowPostContext } from '../../../../../../../../types.ts'
import { success } from '../../../../../../../../util/alerts.ts'
import { promiseProps } from '../../../../../../../../util/promiseProps.ts'
import redirect from '../../../../../../../../util/redirect.ts'
import { assertAllPriorStepsCompleted, completeLastStep, OpenEncounterWorkflowPage } from '../_middleware.tsx'

export const CloseConsultationSchema = z.object({})

export const handler = postHandler(
  CloseConsultationSchema,
  async (ctx: OpenEncounterWorkflowPostContext) => {
    assertAllPriorStepsCompleted(ctx, {
      attempting_to_complete_workflow: true,
    })

    const { trx, organization_id, patient_encounter_id } = ctx.state
    await promiseProps({
      completing_step: completeLastStep(ctx),
      completing_encounter: patient_encounters.close(trx, { patient_encounter_id }),
    })

    return redirect(success('Consultation closed', `/app/organizations/${organization_id}/waiting_room`))
  },
)

export default OpenEncounterWorkflowPage(
  async function CloseVisitPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    assertAllPriorStepsCompleted(ctx, {
      attempting_to_complete_workflow: true,
    })
    const { trx, encounter, patient_id, patient_encounter_id, health_worker_id, organization, open_encounter_pathname } = ctx.state
    const { asked_for, ...noted } = await promiseProps({
      asked_for: reviewers.fromQuery(trx, ctx.url.searchParams),
      diagnoses: diagnoses.getWithHistory(trx, { encounter, health_worker_id }),
      medications: consultation_medications.findAll(trx, { patient_id, health_worker_id }),
      orders: orders.findAll(trx, { patient_encounter_id }),
    })

    return {
      next_step_text: 'Close consultation',
      children: (
        <DischargeNotes
          {...noted}
          review={asked_for && { ...asked_for, outcome: reviewProgress(asked_for.request, asked_for.reviewer, new Date()).outcome }}
          patient_name={encounter.patient.name ?? patientFirstName(encounter.patient)}
          organization_name={organization.name}
          request_review_route={`${open_encounter_pathname}/consultation/request_review`}
        />
      ),
    }
  },
)
