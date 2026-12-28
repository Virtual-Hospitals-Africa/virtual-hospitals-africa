import { MedicationDetails } from '../../../../../../../../../components/consultation/Medications.tsx'
import { BackLink } from '../../../../../../../../../components/consultation/StepHeading.tsx'
import { StepButton } from '../../../../../../../../../components/consultation/StepButton.tsx'
import { consultation_medications } from '../../../../../../../../../db/models/consultation_medications.ts'
import StopMedication from '../../../../../../../../../islands/consultation/StopMedication.tsx'
import { patientFirstName } from '../../../../../../../../../shared/consultation/patient_first_name.ts'
import { OpenEncounterWorkflowGetContext } from '../../../../../../../../../types.ts'
import { assertOr404 } from '../../../../../../../../../util/assertOr.ts'
import { getRequiredUUIDParam } from '../../../../../../../../../util/getParam.ts'
import { OpenEncounterWorkflowPage } from '../../_middleware.tsx'

export default OpenEncounterWorkflowPage(
  async function MedicationPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    const { trx, encounter, patient_id, health_worker_id, organization_id, open_encounter_pathname } = ctx.state
    const id = getRequiredUUIDParam(ctx, 'patient_medication_id')
    const medication = await consultation_medications.getById(trx, { patient_id, health_worker_id, id })
    assertOr404(medication, `The patient does not have a medication ${id}`)
    const prescriptions_route = `${open_encounter_pathname}/consultation/prescriptions`

    return {
      buttons: medication.stopped_at ? null : (
        <div className='flex w-full gap-2 md:w-auto'>
          {medication.self_reported && (
            <StopMedication
              patient_medication_id={id}
              title={medication.title}
              patient_first_name={patientFirstName(encounter.patient)}
              stop_route={`${prescriptions_route}/stop`}
              prescriptions_route={prescriptions_route}
            />
          )}
          <StepButton id='edit-medication' href={`${prescriptions_route}?edit=${id}`}>Edit</StepButton>
        </div>
      ),
      children: (
        <div className='flex flex-col gap-3'>
          <BackLink href={prescriptions_route}>Prescriptions</BackLink>
          <MedicationDetails medication={medication} organization_id={organization_id} />
        </div>
      ),
    }
  },
)
