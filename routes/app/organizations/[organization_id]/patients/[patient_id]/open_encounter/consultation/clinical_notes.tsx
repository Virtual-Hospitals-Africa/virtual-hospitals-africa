import { ConsultationSummary } from '../../../../../../../../components/consultation/ConsultationSummary.tsx'
import { consultation_medications } from '../../../../../../../../db/models/consultation_medications.ts'
import { diagnoses } from '../../../../../../../../db/models/diagnoses.ts'
import { orders } from '../../../../../../../../db/models/dummy/orders.ts'
import type { OpenEncounterWorkflowGetContext, OpenEncounterWorkflowPostContext } from '../../../../../../../../types.ts'
import { healthWorkerDisplay } from '../../../../../../../../util/healthWorkerDisplay.ts'
import { promiseProps } from '../../../../../../../../util/promiseProps.ts'
import { completeAndProceedToNextStep, OpenEncounterWorkflowPage } from '../_middleware.tsx'

export const handler = {
  // deno-lint-ignore require-await
  async POST(ctx: OpenEncounterWorkflowPostContext) {
    const completing_step = completeAndProceedToNextStep(ctx)
    return completing_step
  },
}

export default OpenEncounterWorkflowPage(
  async function ClinicalNotesPage(ctx: OpenEncounterWorkflowGetContext) {
    const {
      trx,
      encounter,
      patient_id,
      patient_encounter_id,
      health_worker,
      health_worker_id,
      organization,
      organization_employment,
      this_visit_findings,
    } = ctx.state
    const summarized = await promiseProps({
      diagnoses: diagnoses.getWithHistory(trx, { encounter, health_worker_id }),
      medications: consultation_medications.findAll(trx, { patient_id, health_worker_id }),
      orders: orders.findAll(trx, { patient_encounter_id }),
    })

    return (
      <ConsultationSummary
        {...summarized}
        findings={this_visit_findings.toReversed().flatMap(({ steps }) => steps.flatMap(({ records }) => records))}
        health_worker_name={healthWorkerDisplay(health_worker, organization_employment).display}
        organization_name={organization.name}
      />
    )
  },
)
