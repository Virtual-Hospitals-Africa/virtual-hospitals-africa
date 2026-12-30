import { z } from 'zod'
import { postHandler } from '../../../../../../../../../../backend/postHandler.ts'
import { consultation_findings } from '../../../../../../../../../../db/models/consultation_findings.ts'
import { rule_reconciliation } from '../../../../../../../../../../db/models/rule_reconciliation.ts'
import { OpenEncounterWorkflowPostContext } from '../../../../../../../../../../types.ts'
import compact from '../../../../../../../../../../util/compact.ts'
import redirect from '../../../../../../../../../../util/redirect.ts'
import { createProcedureIfNotAlreadyCompleted } from '../../../_middleware.tsx'

const RemoveFindingSchema = z.object({
  record_id: z.string().uuid(),
})

// Marks a finding of this visit as entered in error, whoever recorded it
export const handler = postHandler(
  RemoveFindingSchema,
  async (ctx: OpenEncounterWorkflowPostContext, { record_id }) => {
    const { trx, encounter, health_worker_id, employment_id, patient_id, patient_encounter_id, patient_age_determination, open_encounter_pathname } = ctx.state
    const { finding, diastolic } = await consultation_findings.getRemovable(trx, { encounter, health_worker_id, record_id })
    const { procedure_id } = await createProcedureIfNotAlreadyCompleted(ctx)

    await rule_reconciliation.enterInError(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      employment_id,
      procedure_id,
      altered_record_ids: compact([finding, diastolic]).map(({ id }) => id),
    })

    return redirect(`${open_encounter_pathname}/consultation/findings`)
  },
)
