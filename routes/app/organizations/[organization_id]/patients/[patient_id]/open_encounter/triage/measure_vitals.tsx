import { assertAllPriorStepsCompleted, completeAndProceedToNextStep, completedProcedure, createProcedureIfNotAlreadyCompleted } from '../_middleware.tsx'
import type { TriageContext } from '../../../../../../../../types.ts'
import { z } from 'zod'
import { postHandler } from '../../../../../../../../backend/postHandler.ts'
import { positive_decimal } from '../../../../../../../../util/validators.ts'
import { VitalsMeasurementsForm } from '../../../../../../../../components/vitals/MeasurementsForm.tsx'
import {
  ASESSMENT_OPTIONS,
  getScoreForAssessment,
  getScoreForMeasurement,
  measureVitalsInputDefinitions,
  VITAL_ASSESSMENTS_EVALUATION_SNOMED_CONCEPTS,
  VITAL_MEASUREMENTS_SNOMED_CONCEPTS,
  VitalAssessment,
} from '../../../../../../../../shared/vitals.ts'
import { parseWithSchema, sExpressionZodValidator } from '../../../../../../../../shared/s_expression.ts'
import { patient_findings } from '../../../../../../../../db/models/patient_findings.ts'
import keys from '../../../../../../../../util/keys.ts'
import entries from '../../../../../../../../util/entries.ts'
import { assert } from 'std/assert/assert.ts'
import { patient_vitals, planAssessmentAnswer, presetAssessments } from '../../../../../../../../db/models/patient_vitals.ts'
import { patient_evaluation_scores } from '../../../../../../../../db/models/patient_evaluation_scores.ts'
import { rule_reconciliation } from '../../../../../../../../db/models/rule_reconciliation.ts'
import { SATS_2023_RULE_NAME } from '../../../../../../../../shared/sats.ts'
import { EVALUATION_ACTION } from '../../../../../../../../shared/snomed_concepts.ts'
import uniq from '../../../../../../../../util/uniq.ts'
import { brief_history } from '../../../../../../../../db/models/brief_history.ts'
import { COMMON_CONDITIONS } from '../../../../../../../../shared/brief_history.ts'
import { promiseProps } from '../../../../../../../../util/promiseProps.ts'
import { assertOr400 } from '../../../../../../../../util/assertOr.ts'
import { VitalAssessmentFormInputDefition, VitalMeasurementFormInputDefition } from '../../../../../../../../types.ts'
import { inverseSExpression } from '../../../../../../../../shared/s_expression_inverse.ts'
import compact from '../../../../../../../../util/compact.ts'
import { events } from '../../../../../../../../db/models/events.ts'
import { insertable_finding_base, measurement, measurement_comparator } from '../../../../../../../../shared/s_expression_schemas.ts'
import { exists } from '../../../../../../../../util/exists.ts'
import values from '../../../../../../../../util/values.ts'
import compactMap from '../../../../../../../../util/compactMap.ts'
import { additional_tasks } from '../../../../../../../../db/models/additional_tasks.ts'
import { MeasurementToInsert } from '../../../../../../../../db/models/patient_findings.ts'
import { redirectToRoutePatientIfEmergency, TriagePage } from './_middleware.tsx'

export const TriageMeasureVitalsSchema = z.object({
  measurements: z.partialRecord(
    z.enum(keys(VITAL_MEASUREMENTS_SNOMED_CONCEPTS)),
    z.object({
      value: positive_decimal.optional(),
      units: z.string().min(1),
    }).transform(({ value, units }) => value ? { value, units } : undefined),
  ).default({}),
  assessments: z.partialRecord(
    z.enum(keys(VITAL_ASSESSMENTS_EVALUATION_SNOMED_CONCEPTS)),
    z.object({
      s_expression: sExpressionZodValidator(insertable_finding_base),
    }),
  ).default({}),
  // Measurements open tasks ask for (additional_tasks.vitalsMeasureTasks), shaped as on the additional tasks page
  task_measurements: z.record(
    z.string(),
    z.object({
      s_expression: sExpressionZodValidator(measurement),
      value: positive_decimal,
      units: z.string().min(1),
      existing_record: z.object({
        id: z.string().uuid(),
        value: positive_decimal,
      }).optional(),
    }),
  ).optional().default({}).transform(values),
  // The evaluations of those tasks, which the submission marks done
  task_evaluation_ids: z.string().uuid().array().optional().default([]),
})

async function sharedVitalsDeterminations(ctx: TriageContext) {
  assertAllPriorStepsCompleted(ctx, {
    attempting_to_complete_workflow: false,
  })

  const { trx, health_worker, patient, patient_age_determination, encounter } = ctx.state
  assert(patient_age_determination, `Age unknown`)

  const patient_id = patient.id
  const { diabetes } = await brief_history.renderedMostRecentRecords(
    trx,
    {
      patient_id,
      encounter,
      health_worker_id: health_worker.id,
      conditions: COMMON_CONDITIONS.filter((condition) => condition.key === 'diabetes'),
    },
  )

  const { measurements, assessments } = measureVitalsInputDefinitions({
    age_determination: patient_age_determination,
    has_diabetes: diabetes?.existence === 'Yes',
  })

  return { measurements, assessments }
}

function vitalsMeasureTasks(ctx: TriageContext, measurements: VitalMeasurementFormInputDefition[]) {
  return additional_tasks.vitalsMeasureTasks(ctx.state.trx, {
    health_worker_id: ctx.state.health_worker.id,
    encounter: ctx.state.encounter,
    vital_input_concept_names: measurements.map(({ vital }) => VITAL_MEASUREMENTS_SNOMED_CONCEPTS[vital].name),
  })
}

export const handler = postHandler(
  TriageMeasureVitalsSchema,
  async (ctx: TriageContext, form_values) => {
    const {
      trx,
      health_worker_id,
      employment_id,
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      patient_encounter_employee_id,
    } = ctx.state

    assert(patient_age_determination, `Age unknown`)
    const completed_procedure = await completedProcedure(ctx)

    // Prepare measurements for bulk insert
    const measurements_to_insert = compact(
      entries(form_values.measurements).map(([vital, measurement]) => {
        if (!measurement) return undefined
        const snomed_concept = VITAL_MEASUREMENTS_SNOMED_CONCEPTS[vital]
        const measurement_comparison = parseWithSchema(
          `(= (measurement ${snomed_concept.s_expression} ${measurement.units}) ${measurement.value})`,
          measurement_comparator,
        )
        const score = getScoreForMeasurement(
          patient_age_determination,
          vital,
          measurement_comparison.value,
        )
        return {
          ...measurement_comparison,
          score,
        }
      }),
    )

    // A task measurement already recorded with this value is not recorded again
    const task_measurements_to_insert: MeasurementToInsert[] = compactMap(form_values.task_measurements, (task_measurement) => {
      if (task_measurement.existing_record?.value.equals(task_measurement.value)) return
      return {
        atom: '=' as const,
        type: 'measurement' as const,
        measurement: task_measurement.s_expression,
        value: task_measurement.value,
      }
    })

    const {
      shared: { measurements, assessments },
      previous_measurements_this_encounter,
      previous_assessments_this_encounter,
      flagged,
    } = await promiseProps({
      shared: sharedVitalsDeterminations(ctx),
      flagged: patient_vitals.flaggedThisEncounter(trx, {
        patient_id,
        patient_encounter_id,
        health_worker_id,
        age_determination: patient_age_determination,
      }),
      previous_measurements_this_encounter: patient_vitals
        .getMostRecentMeasurements(
          trx,
          {
            patient_id,
            patient_encounter_id,
            health_worker_id,
            snomed_concept_ids: Object.values(
              VITAL_MEASUREMENTS_SNOMED_CONCEPTS,
            ).map((concept) => concept.id),
          },
        ),
      previous_assessments_this_encounter: patient_vitals
        .getMostRecentAssessments(
          trx,
          {
            patient_id,
            patient_encounter_id,
            health_worker_id,
            snomed_concept_ids: Object.values(
              VITAL_ASSESSMENTS_EVALUATION_SNOMED_CONCEPTS,
            ).map((concept) => concept.id),
          },
        ),
    })

    /*
      Each assessment's answer, planned against what this encounter already recorded (see
      planAssessmentAnswer): a new record with its score, the score on a record already answering the
      option (a bite keeping "Trauma presence: Yes"), or nothing; and the records answering the other
      options, which the answer says were wrong, entered in error.
    */
    const planned = entries(form_values.assessments).flatMap(([vital, assessment]) => {
      if (!assessment) return []
      const sent = inverseSExpression(assessment.s_expression)
      const options = ASESSMENT_OPTIONS[vital].filter((option) => option.available_to_ages.includes(patient_age_determination))
      const plan = planAssessmentAnswer({ sent, options, flagged: flagged.filter((flag) => flag.vital === vital) })
      assertOr400(
        plan,
        `Expected ${vital} to be one of ${options.map((option) => option.s_expression)} or a record this encounter answered it with. Received ${sent}.`,
      )
      return [{ vital, plan }]
    })
    const retract_record_ids = uniq(planned.flatMap(({ plan }) => plan.retract_record_ids))
    const scores_to_attach = planned.flatMap(({ vital, plan }) =>
      plan.action === 'score' ? [{ vital, record_id: plan.record_id, score: plan.option.score }] : []
    )
    const assessments_to_insert = planned.flatMap(({ vital, plan }) => plan.action === 'insert' ? assessmentFindings(vital, plan.option.s_expression) : [])

    function assessmentFindings(vital: VitalAssessment, option_s_expression: string) {
      assert(patient_age_determination)
      const finding = parseWithSchema(option_s_expression, insertable_finding_base)
      const score = getScoreForAssessment(patient_age_determination, vital, finding)
      const positive_assessment = {
        ...finding,
        score: score != null
          ? {
            value: score,
            evaluation_snomed_concept_id: VITAL_ASSESSMENTS_EVALUATION_SNOMED_CONCEPTS[vital].id,
          }
          : undefined,
      }
      if (score !== 0) return [positive_assessment]

      // The patient is normal for this vital, so explicitly record that each
      // abnormal option was checked for and not found.
      const negative_assessments = compact(
        ASESSMENT_OPTIONS[vital]
          .filter((option) =>
            option.score > 0 &&
            option.available_to_ages.includes(patient_age_determination)
          )
          .map((option) => {
            // An option that already asserts a value, like "Ability to move: Abnormal for age",
            // can't be wrapped in (no ...). The 0 score option recorded above states the opposite.
            const { value_snomed_concept } = parseWithSchema(
              option.s_expression,
              insertable_finding_base,
            )
            if (value_snomed_concept) return
            return parseWithSchema(
              `(no ${option.s_expression})`,
              insertable_finding_base,
            )
          }),
      )

      return [positive_assessment, ...negative_assessments]
    }

    function insertAll(procedure_id: string) {
      if (!measurements_to_insert.length && !assessments_to_insert.length && !task_measurements_to_insert.length) {
        return Promise.resolve({
          success: true,
          procedure_id,
          findings: [],
          measurements: [],
        })
      }

      return patient_findings.insertMany(trx, {
        patient_id,
        patient_encounter_id,
        patient_encounter_employee_id,
        employment_id,
        patient_age_determination: exists(patient_age_determination),
        procedure: { procedure_id },
        findings: assessments_to_insert,
        measurements: [...measurements_to_insert, ...task_measurements_to_insert],
      })
    }

    // The record carries the score of the option it answers, as a new record would
    function attachScores() {
      return Promise.all(scores_to_attach.map(({ vital, record_id, score }) =>
        patient_evaluation_scores.insertOneNested(trx, {
          score,
          patient_id,
          patient_encounter_id,
          by_system: true,
          rule_id: SATS_2023_RULE_NAME,
          evaluates_record_id: record_id,
          evaluation: `(evaluation ${EVALUATION_ACTION.s_expression} ${VITAL_ASSESSMENTS_EVALUATION_SNOMED_CONCEPTS[vital].s_expression})`,
        })
      ))
    }

    // Assert all required measurements are present or were already measured this encounter
    for (const { vital, units, snomed_concept_id } of measurements) {
      const form_input = form_values.measurements[vital]
      if (form_input) {
        assertOr400(
          form_input.units === units,
          `Expected units to be ${units}. Received ${form_input.units}.`,
        )
        continue
      }

      const measured_previously = previous_measurements_this_encounter.some(
        (v) => v.specific_snomed_concept_id === snomed_concept_id,
      )
      assertOr400(
        measured_previously,
        `Missing required measurement: ${vital}`,
      )
    }

    // Assert all required assessments are present or were already measured this encounter
    // Each answer sent was checked in planning it
    for (
      const { vital, evaluation_snomed_concept_id } of assessments
    ) {
      if (form_values.assessments[vital]) continue

      const assessed_previously = previous_assessments_this_encounter.some(
        (finding) =>
          finding.evaluations.some((evaluation) =>
            evaluation.specific_snomed_concept_id ===
              evaluation_snomed_concept_id
          ),
      )
      assertOr400(
        assessed_previously,
        `Missing required assessment: ${vital}`,
      )
    }

    assertOr400(
      completed_procedure || measurements_to_insert.length || assessments_to_insert.length || task_measurements_to_insert.length ||
        scores_to_attach.length || retract_record_ids.length,
      'Must have assessments/measurements to insert',
    )
    const { procedure_id } = await createProcedureIfNotAlreadyCompleted(ctx)

    // The answers changed from what this encounter recorded are retracted, the new ones recorded,
    // then what the system did on the retracted ones is reconciled
    const insert_result = exists(
      await rule_reconciliation.enterInError(trx, {
        patient_id,
        employment_id,
        patient_encounter_id,
        patient_age_determination,
        procedure_id,
        altered_record_ids: retract_record_ids,
      }, async () => {
        const inserted = await insertAll(procedure_id)
        await attachScores()
        return inserted
      }),
    )
    const response = await completeAndProceedToNextStep(ctx)

    await Promise.all([
      additional_tasks.procedureCompletedTasks(trx, {
        patient_id,
        patient_encounter_id,
        procedure_id: insert_result.procedure_id,
        evaluation_ids: form_values.task_evaluation_ids,
      }),
      events.insert(trx, {
        type: 'FindingsAdded',
        data: {
          patient_id,
          patient_encounter_id,
          patient_age_determination,
          procedure_id: insert_result.procedure_id,
          records: [...insert_result.findings, ...insert_result.measurements],
        },
      }),
      events.insert(trx, {
        type: 'TriageMeasureVitalsCompleted',
        data: {
          workflow: 'triage',
          step: 'measure_vitals',
          patient_id,
          patient_encounter_id,
          patient_age_determination,
          procedure_id: insert_result.procedure_id,
          records: [...insert_result.findings, ...insert_result.measurements],
        },
      }),
    ])

    return response
  },
)

export async function TriageMeasureVitalsPage(
  ctx: TriageContext,
) {
  if (
    !ctx.state.encounter.workflows.triage!.steps_completed.includes('measure_vitals')
  ) {
    redirectToRoutePatientIfEmergency(ctx)
  }
  const { measurements, assessments } = await sharedVitalsDeterminations(ctx)
  const measure_tasks = await vitalsMeasureTasks(ctx, measurements)

  const most_recent_patient_measurements = await patient_vitals
    .getMostRecentMeasurements(
      ctx.state.trx,
      {
        patient_id: ctx.state.patient.id,
        health_worker_id: ctx.state.health_worker.id,
        snomed_concept_ids: measurements.map((m) => m.snomed_concept_id),
      },
    )

  const most_recent_patient_assessments = await patient_vitals
    .getMostRecentAssessments(
      ctx.state.trx,
      {
        patient_id: ctx.state.patient.id,
        health_worker_id: ctx.state.health_worker.id,
        snomed_concept_ids: assessments.map((m) => m.evaluation_snomed_concept_id),
      },
    )

  const assessment_presets = presetAssessments(
    await patient_vitals.flaggedThisEncounter(ctx.state.trx, {
      patient_id: ctx.state.patient.id,
      patient_encounter_id: ctx.state.encounter.patient_encounter_id,
      health_worker_id: ctx.state.health_worker.id,
      age_determination: exists(ctx.state.patient_age_determination),
    }),
  )

  function notRequiredIfMeasurementAlreadyDoneThisEncounter<
    Def extends VitalMeasurementFormInputDefition,
  >(
    def: Def,
  ): Def {
    if (!def.required) return def
    const already_done_this_encounter = most_recent_patient_measurements.some(
      (v) =>
        v.specific_snomed_concept_id === def.snomed_concept_id &&
        v.patient_encounter_id === ctx.state.encounter.patient_encounter_id,
    )
    return {
      ...def,
      required: !already_done_this_encounter,
    }
  }

  function notRequiredIfAssessmentAlreadyDoneThisEncounter<
    Def extends VitalAssessmentFormInputDefition,
  >(
    def: Def,
  ): Def {
    if (!def.required) return def

    const already_done_this_encounter = most_recent_patient_assessments.some(
      (v) =>
        v.evaluations.some((e) =>
          e.specific_snomed_concept_id ===
            def.evaluation_snomed_concept_id
        ) &&
        v.patient_encounter_id === ctx.state.encounter.patient_encounter_id,
    )
    return {
      ...def,
      required: !already_done_this_encounter,
    }
  }

  return (
    <VitalsMeasurementsForm
      vital_measurements_for_this_encounter={measurements.map(
        notRequiredIfMeasurementAlreadyDoneThisEncounter,
      )}
      triage_assessments={assessments.map(
        notRequiredIfAssessmentAlreadyDoneThisEncounter,
      )}
      most_recent_patient_vitals={[
        ...most_recent_patient_measurements,
        ...most_recent_patient_assessments,
      ]}
      assessment_presets={assessment_presets}
      measure_tasks={measure_tasks}
      organization_id={ctx.state.organization.id}
    />
  )
}

export default TriagePage(TriageMeasureVitalsPage)
