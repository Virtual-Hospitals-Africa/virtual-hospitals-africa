import { z } from 'zod'
import { assert } from 'std/assert/assert.ts'
import { postHandler } from '../../../../../../../../../backend/postHandler.ts'
import { workflowStepFromReferer } from '../../../../../../../../../backend/workflowStepFromReferer.ts'
import type { OpenEncounterContext } from '../../../../../../../../../types.ts'
import { patient_findings } from '../../../../../../../../../db/models/patient_findings.ts'
import { patient_procedures } from '../../../../../../../../../db/models/patient_procedures.ts'
import { events } from '../../../../../../../../../db/models/events.ts'
import { workflowStepSnomedConcept } from '../../../../../../../../../shared/workflow.ts'
import { assertOr400, assertOr409 } from '../../../../../../../../../util/assertOr.ts'
import { sExpressionZodValidator } from '../../../../../../../../../shared/s_expression.ts'
import { insertable_finding_base } from '../../../../../../../../../shared/s_expression_schemas.ts'
import { inverseSExpression } from '../../../../../../../../../shared/s_expression_inverse.ts'
import { json } from '../../../../../../../../../util/responses.ts'

export const FindingResolvedSchema = z.object({
  // What is no longer present, recorded present: the finding as the page showed it, or the condition brief history asks about
  s_expression: sExpressionZodValidator(insertable_finding_base),
  record_id: z.string().uuid(),
})

/*
  The nurse, asked whether a finding recorded in an earlier encounter is still present (the
  warning signs panel) or whether a condition recorded then has resolved (brief history), says
  No. Its No is recorded under the procedure for the step they are on (identified from the
  referer, as the sibling clinical_finding route does), and every record keeping it active is
  marked RESOLVED, so it no longer counts for an active condition. A Yes is recorded through
  clinical_finding instead, as a new finding. 409 when the record asked about is not among those
  resolved, as when the s_expression sent does not cover it, or it is no longer a valid Yes; the
  request's transaction then rolls the No back.
*/
export const handler = postHandler(
  FindingResolvedSchema,
  async (ctx: OpenEncounterContext, { s_expression, record_id }) => {
    const {
      trx,
      patient_id,
      employment_id,
      patient_encounter_id,
      patient_age_determination,
      encounter_employee_presence,
    } = ctx.state
    const { finding_id } = ctx.params

    assertOr400(encounter_employee_presence, 'You must be present with the patient to record findings')
    assertOr400(patient_age_determination, 'Need patient age to record findings')
    assertOr400(s_expression.existence === 'Yes', 'Send the finding as it was recorded, present')

    const { workflow, step } = workflowStepFromReferer(ctx)
    const workflow_step_snomed_concept = workflowStepSnomedConcept(workflow, step)
    assert(workflow_step_snomed_concept, `No workflow_step_snomed_concept for ${workflow} ${step}`)

    const result = await patient_findings.recordResolved(trx, {
      patient_id,
      employment_id,
      patient_encounter_id,
      patient_encounter_employee_id: encounter_employee_presence.patient_encounter_employee_id,
      patient_age_determination,
      procedure: {
        procedure_id: patient_procedures.previouslyCompletedWorkflowStepQuery(trx, { patient_encounter_id, workflow_step_snomed_concept }),
        create_with_specific_snomed_concept_id: workflow_step_snomed_concept.id,
        if_not_already_exists: true,
      },
      s_expression, 
      record_id,
    })
    assertOr409(
      result.resolved_record_ids.includes(finding_id),
      `${finding_id} is not a still-valid record of this patient keeping ${inverseSExpression(s_expression)} active`,
    )

    await events.insert(trx, {
      type: 'FindingsAdded',
      data: {
        patient_id,
        patient_encounter_id,
        patient_age_determination,
        procedure_id: result.procedure_id,
        records: result.records.map(({ id }) => ({ id, existence: 'No' as const })),
      },
    })

    return json({ success: true })
  },
)
