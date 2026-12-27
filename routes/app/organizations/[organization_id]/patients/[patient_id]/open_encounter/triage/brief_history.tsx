import { z } from 'zod'
import { assertAllPriorStepsCompleted, completeAndProceedToNextStep, completedProcedure } from '../_middleware.tsx'
import type { TriageContext } from '../../../../../../../../types.ts'
import { InsertedRecord, patient_findings, TakingMedicationNodeToInsert } from '../../../../../../../../db/models/patient_findings.ts'
import { patient_procedures } from '../../../../../../../../db/models/patient_procedures.ts'
import { patient_medications } from '../../../../../../../../db/models/patient_medications.ts'
import { postHandler } from '../../../../../../../../backend/postHandler.ts'
import { snomed_category, snomed_concept_id, yes_no_unknown } from '../../../../../../../../util/validators.ts'
import { brief_history } from '../../../../../../../../db/models/brief_history.ts'
import entries from '../../../../../../../../util/entries.ts'
import { Existence } from '../../../../../../../../types.ts'
import { assert } from 'std/assert/assert.ts'
import { completedPersonal } from '../../../../../../../../shared/patient_registration.ts'
import { COMMON_CONDITIONS, CommonConditionKey, commonConditionSnomedConcept } from '../../../../../../../../shared/brief_history.ts'
import { SELF_REPORTED_QUALIFIER, STATUS_ATTRIBUTE } from '../../../../../../../../shared/snomed_concepts.ts'
import { rule_reconciliation } from '../../../../../../../../db/models/rule_reconciliation.ts'
import { promiseProps } from '../../../../../../../../util/promiseProps.ts'
import { exists } from '../../../../../../../../util/exists.ts'
import { BriefHistorySection } from '../../../../../../../../components/triage/BriefHistorySection.tsx'
import { patient_record_providers } from '../../../../../../../../db/models/patient_record_providers.ts'
import { assertOr400, assertOr409 } from '../../../../../../../../util/assertOr.ts'
import compactMap from '../../../../../../../../util/compactMap.ts'
import { redirectToRoutePatientIfEmergency, TriagePage } from './_middleware.tsx'
import { events } from '../../../../../../../../db/models/events.ts'
import { parseWithSchema, sExpressionZodValidator } from '../../../../../../../../shared/s_expression.ts'
import { insertable_finding_base, InsertableFindingBase, taking_medication } from '../../../../../../../../shared/s_expression_schemas.ts'
import { snomed_concept_finding_like } from '../../../../../../../../db/models/snomed_concept_finding_like.ts'
import { patient_records_any_top_level } from '../../../../../../../../db/models/patient_records_any_top_level.ts'
import { SearchResult } from '../../../../../../../../db/models/_base.ts'

const ConditionSchemaOptional = z.object(
  {
    existence: yes_no_unknown.optional(),
  },
).optional()

const ConditionSchemaRequired = z.object(
  {
    existence: yes_no_unknown,
  },
)

const AllergiesSchema = z.object({
  id: snomed_concept_id,
  name: z.string(),
  category: snomed_category,
}).array()

const CommonConditionSchema = z.object(
  {
    diabetes: ConditionSchemaRequired,
    pregnancy: ConditionSchemaRequired,
    tuberculosis: ConditionSchemaOptional,
    hiv: ConditionSchemaOptional,
    asthma: ConditionSchemaOptional,
    copd: ConditionSchemaOptional,
    heart_disease: ConditionSchemaOptional,
    mental_disorder: ConditionSchemaOptional,
    epilepsy: ConditionSchemaOptional,
    arthritis: ConditionSchemaOptional,
    cancer: ConditionSchemaOptional,
  } satisfies {
    [k in CommonConditionKey]: unknown
  },
)

export const TriageBriefHistorySchema = z.object({
  common_conditions: CommonConditionSchema,
  additional_chronic_conditions: AllergiesSchema.optional(),
  allergies: AllergiesSchema.optional(),
  // The medications the patient says they are taking, each a (taking_medication ...) with the
  // record of the condition it is taken for, when that condition was on record before, and the
  // record it corrects, when it is a correction
  taking_medications: z.object({
    s_expression: sExpressionZodValidator(taking_medication),
    taken_for_record_id: z.string().uuid().optional(),
    replaces_record_id: z.string().uuid().optional(),
  }).array().optional(),
  // The records of medications entered earlier in this encounter that the patient does not take after all
  removed_medication_ids: z.string().uuid().array().optional(),
})

function mostRecentRecords({ state }: TriageContext) {
  const { trx, encounter, patient_id, health_worker_id } = state
  return brief_history.renderedMostRecentRecords(trx, {
    encounter,
    patient_id,
    health_worker_id,
    conditions: COMMON_CONDITIONS,
  })
}

function activeRecords({ state }: TriageContext) {
  const { trx, patient_id, patient_encounter_id, health_worker_id } = state
  return brief_history.activeRecords(trx, {
    patient_id,
    patient_encounter_id,
    health_worker_id,
    conditions: COMMON_CONDITIONS,
  })
}

function additionalChronicConditions({ state }: TriageContext) {
  const { trx, encounter, patient_id, health_worker_id } = state
  return patient_records_any_top_level.findAll(trx, {
    patient_id,
    specific_snomed_concept_id: snomed_concept_finding_like.distinctIds(trx, { chronic: true }),
  }).then((records) =>
    patient_record_providers.hydrateIntermediateRecords(trx, {
      records: records as SearchResult<typeof patient_findings>[],
      encounter,
      health_worker_id,
    })
  )
}

function existingAllergies({ state }: TriageContext) {
  const { trx, encounter, patient_id, health_worker_id } = state
  return patient_findings.findAll(trx, {
    patient_id,
    s_expression: '(allergy)',
  }).then((records) =>
    patient_record_providers.hydrateIntermediateRecords(trx, {
      records,
      encounter,
      health_worker_id,
    })
  )
}

function existingMedications({ state }: TriageContext) {
  const { trx, patient_id, health_worker_id } = state
  return patient_medications.findAll(trx, { patient_id, health_worker_id })
}

/*
  The records of the medications corrected or removed, each to be entered in error. Only those entered
  in this encounter are the page's to change. One no longer on record was changed by someone else since
  the page was loaded.
*/
async function retractedMedicationIds(
  { state }: TriageContext,
  { taking_medications = [], removed_medication_ids = [] }: z.infer<typeof TriageBriefHistorySchema>,
): Promise<string[]> {
  const { trx, patient_id, patient_encounter_id, health_worker_id } = state
  const ids = [...compactMap(taking_medications, ({ replaces_record_id }) => replaces_record_id), ...removed_medication_ids]
  if (!ids.length) return ids
  const medications = await patient_medications.getByIds(trx, ids, { patient_id, patient_encounter_id, health_worker_id })
  assertOr409(
    medications.length === ids.length,
    'A medication you changed is no longer on record as it was. Reload the page to see the latest.',
  )
  return ids
}

function selfReportedStatusSExpression(
  condition_snomed_concept: { s_expression: string },
  existence: Existence,
): InsertableFindingBase {
  return parseWithSchema(
    `
    (finding 
      ${STATUS_ATTRIBUTE.s_expression}
      ${condition_snomed_concept.s_expression}
      ${patient_findings.QUALIFIERS_BY_EXISTENCE[existence].s_expression}
      (qualifier ${SELF_REPORTED_QUALIFIER.s_expression}))
  `,
    insertable_finding_base,
  )
}

export const handler = postHandler(
  TriageBriefHistorySchema,
  async (ctx: TriageContext, form_values) => {
    const {
      trx,
      patient_id,
      patient_encounter_id,
      patient_encounter_employee_id,
      employment_id,
      workflow_step_snomed_concept,
      patient_age_determination,
    } = ctx.state

    const { completed_procedure, most_recent_findings, active_records, retracted_medication_ids } = await promiseProps({
      completed_procedure: completedProcedure(ctx),
      most_recent_findings: mostRecentRecords(ctx),
      active_records: activeRecords(ctx),
      retracted_medication_ids: retractedMedicationIds(ctx, form_values),
    })

    const findings_to_insert: InsertableFindingBase[] = []
    const taking_medications: TakingMedicationNodeToInsert[] = (form_values.taking_medications || []).map((
      { s_expression, taken_for_record_id },
    ) => ({ ...s_expression, taken_for_record_id }))
    const altered_records: { record_id: string; condition_key: CommonConditionKey }[] = []

    for (const [condition_key, condition] of entries(form_values.common_conditions)) {
      if (condition?.existence === undefined) continue

      const condition_snomed_concept = commonConditionSnomedConcept(condition_key)
      const prior_matching_finding = most_recent_findings[condition_key]

      /*
        A No to a condition an earlier encounter keeps active says it has resolved, which the page
        confirms first (posting to findings/[id]/resolved), so by now nothing earlier keeps it active.
      */
      assertOr400(
        condition.existence !== 'No' ||
          !active_records[condition_key].some((record) => record.patient_encounter_id !== patient_encounter_id),
        `${condition_snomed_concept.name} is recorded present in an earlier encounter. Confirm it has resolved before answering No.`,
      )

      // A known condition is not recorded again, nor an answer already given in this encounter (as the No resolving it)
      const unchanged = prior_matching_finding?.existence === condition.existence &&
        (condition.existence === 'Yes' || prior_matching_finding.patient_encounter_id === patient_encounter_id)
      if (unchanged) continue

      if (prior_matching_finding?.patient_encounter_id === patient_encounter_id) {
        altered_records.push({ record_id: prior_matching_finding!.id, condition_key })
      }

      findings_to_insert.push(
        selfReportedStatusSExpression(condition_snomed_concept, condition.existence),
      )
    }

    for (const condition of form_values.additional_chronic_conditions || []) {
      findings_to_insert.push(
        selfReportedStatusSExpression({
          s_expression: `(snomed_concept "${condition.name}" "${condition.category}")`,
        }, 'Yes'),
      )
    }

    for (const allergy of form_values.allergies || []) {
      findings_to_insert.push(
        parseWithSchema(
          `(clinical_finding (snomed_concept "${allergy.name}" "${allergy.category}"))`,
          insertable_finding_base,
        ),
      )
    }

    assertOr400(
      completed_procedure || !altered_records.length,
      `With no previously completed procedure, there cannot be record alterations, but there was for ${altered_records[0]?.condition_key}`,
    )
    assertOr400(
      completed_procedure || !retracted_medication_ids.length,
      'With no previously completed procedure, there cannot be medications to change',
    )

    // The answers this submission changes are retracted, the new ones inserted, then what the
    // system did on the retracted ones is reconciled
    const insert_result = await rule_reconciliation.enterInError(trx, {
      patient_id,
      employment_id,
      patient_encounter_id,
      patient_age_determination,
      altered_record_ids: [...altered_records.map((record) => record.record_id), ...retracted_medication_ids],
      ...completed_procedure,
    }, insertFindings)
    const response = await completeAndProceedToNextStep(ctx)

    if (insert_result) {
      await events.insert(trx, {
        type: 'FindingsAdded',
        data: {
          patient_id,
          patient_encounter_id,
          patient_age_determination,
          procedure_id: insert_result.procedure_id,
          records: insert_result.records,
        },
      })
    }

    return response

    async function insertFindings() {
      if (!findings_to_insert.length && !taking_medications.length) {
        assertOr400(
          completed_procedure,
          'Your first time submitting brief history there must be findings to insert',
        )
        return undefined
      }

      const { procedure_id } = await patient_procedures.ensureForWorkflowStep(trx, {
        patient_id,
        patient_encounter_id,
        employment_id,
        procedure: completed_procedure || {
          create_with_specific_snomed_concept_id: exists(workflow_step_snomed_concept?.id),
        },
      })
      const insert_with = {
        patient_id,
        employment_id,
        patient_encounter_id,
        patient_encounter_employee_id,
        patient_age_determination,
        procedure: { procedure_id },
      }

      const findings_result = findings_to_insert.length ? await patient_findings.insertMany(trx, { ...insert_with, findings: findings_to_insert }) : null

      // After the conditions, so a medication taken for one answered on this page finds its record
      const medication_records: InsertedRecord[] = []
      for (const taking_medication of taking_medications) {
        const { records } = await patient_findings.insertTakingMedication(trx, { ...insert_with, taking_medication })
        medication_records.push(...records)
      }

      return { procedure_id, records: [...findings_result?.findings ?? [], ...medication_records] }
    }
  },
)

export async function TriageBriefHistoryPage(
  ctx: TriageContext,
) {
  redirectToRoutePatientIfEmergency(ctx)
  assertAllPriorStepsCompleted(ctx, {
    attempting_to_complete_workflow: false,
  })

  const { organization_employment, patient, patient_encounter_id, open_encounter_pathname } = ctx.state

  assert(completedPersonal(patient))

  const { most_recent_findings, active_records, additional_chronic_conditions, existing_allergies, existing_medications } = await promiseProps({
    most_recent_findings: mostRecentRecords(ctx),
    active_records: activeRecords(ctx),
    additional_chronic_conditions: additionalChronicConditions(ctx),
    existing_allergies: existingAllergies(ctx),
    existing_medications: existingMedications(ctx),
  })

  return (
    <BriefHistorySection
      most_recent_findings={most_recent_findings}
      additional_chronic_conditions={additional_chronic_conditions}
      existing_allergies={existing_allergies}
      existing_medications={existing_medications}
      sex={patient.sex}
      organization_id={organization_employment.id}
      resolving={{ patient_encounter_id, findings_route: `${open_encounter_pathname}/findings`, active_records }}
    />
  )
}

export default TriagePage(TriageBriefHistoryPage)
