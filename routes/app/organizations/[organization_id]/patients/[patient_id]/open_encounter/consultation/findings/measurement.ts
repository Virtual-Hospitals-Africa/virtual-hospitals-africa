import { postHandler } from '../../../../../../../../../backend/postHandler.ts'
import { consultation_findings } from '../../../../../../../../../db/models/consultation_findings.ts'
import { events } from '../../../../../../../../../db/models/events.ts'
import { patient_findings } from '../../../../../../../../../db/models/patient_findings.ts'
import { markAltered } from '../../../../../../../../../db/models/patient_records_base.ts'
import { rule_reconciliation } from '../../../../../../../../../db/models/rule_reconciliation.ts'
import { ConsultationMeasurementSchema, measurementsPosted } from '../../../../../../../../../shared/consultation/measurements.ts'
import { parseWithSchema } from '../../../../../../../../../shared/s_expression.ts'
import { measurement_comparator } from '../../../../../../../../../shared/s_expression_schemas.ts'
import { VITAL_MEASUREMENTS_SNOMED_CONCEPTS, VITAL_MEASUREMENTS_UNITS } from '../../../../../../../../../shared/vitals.ts'
import { OpenEncounterWorkflowPostContext } from '../../../../../../../../../types.ts'
import { assertOr400 } from '../../../../../../../../../util/assertOr.ts'
import compact from '../../../../../../../../../util/compact.ts'
import { exists } from '../../../../../../../../../util/exists.ts'
import redirect from '../../../../../../../../../util/redirect.ts'
import { completedProcedure } from '../../_middleware.tsx'

export const handler = postHandler(
  ConsultationMeasurementSchema,
  async (ctx: OpenEncounterWorkflowPostContext, form_values) => {
    const {
      trx,
      encounter,
      health_worker_id,
      employment_id,
      patient_id,
      patient_encounter_id,
      patient_encounter_employee_id,
      patient_age_determination,
      workflow_step_snomed_concept,
      open_encounter_pathname,
    } = ctx.state
    assertOr400(patient_age_determination, 'Need patient age to insert finding')

    const measurements = measurementsPosted(form_values).map(({ vital, value }) => {
      assertOr400(value, `Missing the value of ${vital}`)
      return parseWithSchema(
        `(= (measurement ${VITAL_MEASUREMENTS_SNOMED_CONCEPTS[vital].s_expression} ${VITAL_MEASUREMENTS_UNITS[vital]}) ${value})`,
        measurement_comparator,
      )
    })

    const { altered_record_id: record_id } = form_values
    const altered = record_id ? await consultation_findings.getEditable(trx, { encounter, health_worker_id, record_id }) : null
    const completed_procedure = await completedProcedure(ctx)

    const { procedure_id, records } = await patient_findings.insertMeasurements(trx, {
      patient_id,
      patient_encounter_id,
      patient_encounter_employee_id,
      patient_age_determination,
      employment_id,
      procedure: completed_procedure || {
        create_with_specific_snomed_concept_id: exists(workflow_step_snomed_concept?.id),
      },
      measurements,
    })

    if (altered) {
      const altered_record_ids = compact([altered.finding, altered.diastolic]).map(({ id }) => id)
      await markAltered(trx, { patient_id, employment_id, patient_encounter_id, procedure_id, altered_record_ids })
      // After the replacement is in, so what it still supports is kept rather than redone
      await rule_reconciliation.reconcileAfterRetraction(trx, {
        patient_id,
        patient_encounter_id,
        patient_age_determination,
        retracted_record_ids: altered_record_ids,
      })
    }

    await events.insert(trx, {
      type: 'FindingsAdded',
      data: { patient_id, patient_encounter_id, patient_age_determination, procedure_id, records },
    })

    return redirect(`${open_encounter_pathname}/consultation/findings`)
  },
)
