import { z } from 'zod'
import { postHandler } from '../../../../../../../../../../backend/postHandler.ts'
import { diagnoses } from '../../../../../../../../../../db/models/diagnoses.ts'
import { rule_reconciliation } from '../../../../../../../../../../db/models/rule_reconciliation.ts'
import { ownDiagnoses } from '../../../../../../../../../../shared/consultation/diagnosis_form.ts'
import { OpenEncounterWorkflowPostContext } from '../../../../../../../../../../types.ts'
import { assertOr403, assertOr404 } from '../../../../../../../../../../util/assertOr.ts'
import redirect from '../../../../../../../../../../util/redirect.ts'
import { createProcedureIfNotAlreadyCompleted } from '../../../_middleware.tsx'

const RemoveDiagnosisSchema = z.object({
  record_id: z.string().uuid(),
})

/*
  Marks as entered in error every diagnosis of the concept the health worker made this visit, at
  whatever certainties. Those made by others or the system stand, so the latest of them is again current.
*/
export const handler = postHandler(
  RemoveDiagnosisSchema,
  async (ctx: OpenEncounterWorkflowPostContext, { record_id }) => {
    const { trx, encounter, health_worker_id, employment_id, patient_id, patient_encounter_id, patient_age_determination, open_encounter_pathname } = ctx.state
    const diagnosis = await diagnoses.getWithHistory(trx, { encounter, health_worker_id })
      .then((diagnoses) => diagnoses.find(({ history }) => history.some(({ id }) => id === record_id)))
    assertOr404(diagnosis, `No diagnosis ${record_id} was made during this encounter`)

    const own = ownDiagnoses(diagnosis)
    assertOr403(own.length, 'Only a diagnosis you made can be removed')
    const { procedure_id } = await createProcedureIfNotAlreadyCompleted(ctx)

    await rule_reconciliation.enterInError(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      employment_id,
      procedure_id,
      altered_record_ids: own.map(({ id }) => id),
    })

    return redirect(`${open_encounter_pathname}/consultation/diagnoses`)
  },
)
