import { postHandler } from '../../../../../../../../../backend/postHandler.ts'
import { consultation_medications } from '../../../../../../../../../db/models/consultation_medications.ts'
import { prescriptions } from '../../../../../../../../../db/models/dummy/prescriptions.ts'
import { PrescriptionPostBody, PrescriptionSchema, toPrescribe } from '../../../../../../../../../shared/consultation/prescriptions.ts'
import { OpenEncounterWorkflowPostContext } from '../../../../../../../../../types.ts'
import { warning } from '../../../../../../../../../util/alerts.ts'
import { assertOr400 } from '../../../../../../../../../util/assertOr.ts'
import redirect from '../../../../../../../../../util/redirect.ts'

async function prescriptionEntered(ctx: OpenEncounterWorkflowPostContext, { medication_id, patient_medication_id }: PrescriptionPostBody) {
  const { trx, patient_id, health_worker_id } = ctx.state
  if (patient_medication_id) {
    const medication = await consultation_medications.getById(trx, { patient_id, health_worker_id, id: patient_medication_id })
    return medication && !medication.stopped_at ? medication.to_enter : null
  }
  const medication = medication_id ? await prescriptions.getPrescribable(trx, { id: medication_id }) : null
  return medication && toPrescribe(medication)
}

export const handler = postHandler(
  PrescriptionSchema,
  async (ctx: OpenEncounterWorkflowPostContext, form_values) => {
    const prescription = await prescriptionEntered(ctx, form_values)
    assertOr400(prescription, 'No such medication')

    const { form, strength, schedules } = form_values
    const chosen_form = prescription.forms.find((option) => option.form === form)
    assertOr400(chosen_form || !prescription.forms.length, `${prescription.name} does not come as ${form}`)
    assertOr400(
      !chosen_form?.strengths.length || (strength && chosen_form.strengths.includes(strength)),
      `${prescription.name} does not come in ${strength}`,
    )
    assertOr400(
      schedules.every(({ duration, duration_units }) => duration || duration_units === 'indefinitely'),
      'Missing how long it is taken for',
    )

    return redirect(warning('Sample data only, so this prescription was not saved', `${ctx.state.open_encounter_pathname}/consultation/prescriptions`))
  },
)
