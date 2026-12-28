import { MedicationList } from '../../../../../../../../components/consultation/Medications.tsx'
import { StepHeading } from '../../../../../../../../components/consultation/StepHeading.tsx'
import { consultation_medications } from '../../../../../../../../db/models/consultation_medications.ts'
import AddPrescription from '../../../../../../../../islands/consultation/AddPrescription.tsx'
import type { ConsultationMedication } from '../../../../../../../../shared/consultation/prescriptions.ts'
import type { OpenEncounterWorkflowGetContext, OpenEncounterWorkflowPostContext } from '../../../../../../../../types.ts'
import { assertOr404 } from '../../../../../../../../util/assertOr.ts'
import { todayISOInJohannesburg } from '../../../../../../../../util/date.ts'
import { completeAndProceedToNextStep, OpenEncounterWorkflowPage } from '../_middleware.tsx'

export const handler = {
  // deno-lint-ignore require-await
  async POST(ctx: OpenEncounterWorkflowPostContext) {
    const completing_step = completeAndProceedToNextStep(ctx)
    return completing_step
  },
}

function medicationBeingEdited(url: URL, medications: ConsultationMedication[]) {
  const id = url.searchParams.get('edit')
  if (!id) return null
  const medication = medications.find((medication) => medication.id === id)
  assertOr404(medication, `The patient does not have a medication ${id}`)
  return medication.to_enter
}

export default OpenEncounterWorkflowPage(
  async function PrescriptionsPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    const { trx, patient_id, health_worker_id, open_encounter_pathname } = ctx.state
    const medications = await consultation_medications.findAll(trx, { patient_id, health_worker_id })
    const prescriptions_route = `${open_encounter_pathname}/consultation/prescriptions`

    return (
      <div className='flex flex-col gap-3'>
        <StepHeading title='Prescriptions'>
          <AddPrescription
            search_route='/app/dummy/medications'
            prescriptions_route={prescriptions_route}
            save_route={`${prescriptions_route}/save`}
            today={todayISOInJohannesburg()}
            editing={medicationBeingEdited(ctx.url, medications)}
          />
        </StepHeading>
        <MedicationList medications={medications} prescriptions_route={prescriptions_route} />
      </div>
    )
  },
)
