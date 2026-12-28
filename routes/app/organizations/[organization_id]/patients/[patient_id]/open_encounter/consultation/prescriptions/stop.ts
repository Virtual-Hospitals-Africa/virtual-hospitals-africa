import { postHandler } from '../../../../../../../../../backend/postHandler.ts'
import { consultation_medications } from '../../../../../../../../../db/models/consultation_medications.ts'
import { StopMedicationSchema } from '../../../../../../../../../shared/consultation/prescriptions.ts'
import { OpenEncounterWorkflowPostContext } from '../../../../../../../../../types.ts'
import { warning } from '../../../../../../../../../util/alerts.ts'
import { assertOr400 } from '../../../../../../../../../util/assertOr.ts'
import redirect from '../../../../../../../../../util/redirect.ts'

export const handler = postHandler(
  StopMedicationSchema,
  async (ctx: OpenEncounterWorkflowPostContext, { patient_medication_id }) => {
    const { trx, patient_id, health_worker_id, open_encounter_pathname } = ctx.state
    const medication = await consultation_medications.getById(trx, { patient_id, health_worker_id, id: patient_medication_id })
    assertOr400(medication && !medication.stopped_at, 'The patient is not taking this medication')

    return redirect(warning(`${medication.title} was not stopped, as stopping is not available yet`, `${open_encounter_pathname}/consultation/prescriptions`))
  },
)
