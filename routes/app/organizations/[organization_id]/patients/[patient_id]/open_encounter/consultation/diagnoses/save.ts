import { postHandler } from '../../../../../../../../../backend/postHandler.ts'
import { diagnoses } from '../../../../../../../../../db/models/diagnoses.ts'
import { patient_procedures } from '../../../../../../../../../db/models/patient_procedures.ts'
import { snomed_concept_finding_like } from '../../../../../../../../../db/models/snomed_concept_finding_like.ts'
import { DiagnosisSchema } from '../../../../../../../../../shared/consultation/diagnosis_form.ts'
import { diagnosisToEvaluation } from '../../../../../../../../../shared/diagnosis.ts'
import { OpenEncounterWorkflowPostContext } from '../../../../../../../../../types.ts'
import { assertOr400 } from '../../../../../../../../../util/assertOr.ts'
import { exists } from '../../../../../../../../../util/exists.ts'
import { json } from '../../../../../../../../../util/responses.ts'
import uniq from '../../../../../../../../../util/uniq.ts'
import { completedProcedure } from '../../_middleware.tsx'

function sameRecords(a: string[], b: string[]) {
  return a.length === b.length && a.every((id) => b.includes(id))
}

export const handler = postHandler(
  DiagnosisSchema,
  async (ctx: OpenEncounterWorkflowPostContext, { snomed_concept_id, certainty, ...form_values }) => {
    const {
      trx,
      encounter,
      health_worker_id,
      employment_id,
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      workflow_step_snomed_concept,
    } = ctx.state
    assertOr400(patient_age_determination, 'Need patient age to insert a diagnosis')

    const evidence_record_ids = uniq(form_values.evidence_record_ids)
    assertOr400(
      await diagnoses.canBeEvidence(trx, { patient_id, record_ids: evidence_record_ids }),
      'Evidence must be from the records of the patient',
    )

    const already_diagnosed = await diagnoses.getWithHistory(trx, { encounter, health_worker_id })
      .then((diagnoses) => diagnoses.find(({ current }) => current.specific_snomed_concept_id === snomed_concept_id))
    const unchanged = already_diagnosed?.certainty === certainty &&
      sameRecords(already_diagnosed.evidence.map(({ id }) => id), evidence_record_ids)
    if (unchanged) return json({ success: true })

    const snomed_concept = already_diagnosed
      ? { name: already_diagnosed.current.specific_snomed_concept_name, category: already_diagnosed.current.specific_snomed_concept_category }
      : await snomed_concept_finding_like.findFirstOptional(trx, { snomed_concept_id })
    assertOr400(snomed_concept, `${snomed_concept_id} can not be diagnosed`)

    const { name, category } = snomed_concept
    const completed_procedure = await completedProcedure(ctx)
    const { procedure_id } = await patient_procedures.ensureForWorkflowStep(trx, {
      patient_id,
      patient_encounter_id,
      employment_id,
      procedure: completed_procedure || {
        create_with_specific_snomed_concept_id: exists(workflow_step_snomed_concept?.id),
      },
    })

    await diagnoses.insertOne(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      evidence_record_ids,
      diagnosis_node: diagnosisToEvaluation({
        snomed_concept: { atom: 'snomed_concept', name, category },
        certainty_qualifier: certainty,
      }),
      author: { by_system: false, employment_id, procedure_id },
    })

    return json({ success: true })
  },
)
