// Perhaps a misnomer, this is a more general way of getting findings whether they be measurements or not
import { clinical_measurement_requirements } from './clinical_measurement_requirements.ts'
import {
  RenderedFindingRelativeToHealthWorker,
  RenderedMeasurementRelativeToHealthWorker,
  RenderedPatient,
  TrxOrDbOrQueryCreator,
  VitalAssessmentPreset,
  VitalMeasurementFormInputDefition,
} from '../../types.ts'
import { completedPersonal } from '../../shared/patient_registration.ts'
import { jsonObjectFrom } from '../helpers.ts'
import { sql } from 'kysely'
import { assert } from 'std/assert/assert.ts'
import { patient_findings } from './patient_findings.ts'
import { patient_encounter_employees } from './patient_encounter_employees.ts'
import { asNormalFormSExpression, formatRecord } from '../../shared/patient_records.ts'
import { base } from './_base.ts'
import { promiseProps } from '../../util/promiseProps.ts'
import { ASESSMENT_OPTIONS, isMeasurement, VITAL_ASSESSMENTS_EVALUATION_SNOMED_CONCEPTS, VitalAssessment } from '../../shared/vitals.ts'
import { buildExpression } from './s_expression.ts'
import { patient_record_providers } from './patient_record_providers.ts'
import entries from '../../util/entries.ts'
import uniq from '../../util/uniq.ts'
import sortBy from '../../util/sortBy.ts'
import { assertArrayEmpty } from '../../util/arraySize.ts'
import partition from '../../util/partition.ts'
import { AgeDetermination } from '../../types.ts'

export type FlaggedAssessment = VitalAssessmentPreset & {
  vital: VitalAssessment
  score: number
  // Whether the record already carries this assessment's score
  scored: boolean
}

export type AssessmentAnswerPlan =
  & {
    option: { s_expression: string; score: number }
    // Records answering other options, which this answer says were wrong: entered in error
    retract_record_ids: string[]
  }
  & (
    // Nothing this encounter answers the option: record it, as the page always used to
    | { action: 'insert' }
    // A record this encounter answers the option: it carries the score, rather than a new record
    | { action: 'score'; record_id: string }
    // A record answering the option already carries the score
    | { action: 'unchanged' }
  )

/*
  What submitting `sent` (normal form) for an assessment does, given the options open to the
  patient's age and what this encounter already flagged for the assessment. `sent` is an option's
  s-expression, or the s-expression of a flagged record, which the page sends as the value of the
  option the record answers. Undefined when `sent` is neither.
*/
export function planAssessmentAnswer(
  { sent, options, flagged }: {
    sent: string
    options: { s_expression: string; score: number }[]
    flagged: FlaggedAssessment[]
  },
): AssessmentAnswerPlan | undefined {
  const sent_record = sortBy(flagged.filter((flag) => flag.s_expression === sent), (flag) => -new Date(flag.record.created_at))[0]
  const option = options.find((option) => option.s_expression === sent) ??
    (sent_record && options.find((option) => option.s_expression === sent_record.option_s_expression))
  if (!option) return

  const answering = flagged.filter((flag) => flag.option_s_expression === option.s_expression)
  const answering_ids = new Set(answering.map((flag) => flag.record.id))
  const retract_record_ids = uniq(flagged.filter((flag) => !answering_ids.has(flag.record.id)).map((flag) => flag.record.id))

  if (!answering.length) return { option, retract_record_ids, action: 'insert' }
  if (answering.some((flag) => flag.scored)) return { option, retract_record_ids, action: 'unchanged' }
  const most_recent = sortBy(answering, (flag) => -new Date(flag.record.created_at))[0]
  const carrier = answering.find((flag) => flag.record.id === sent_record?.record.id) ?? most_recent
  return { option, retract_record_ids, action: 'score', record_id: carrier.record.id }
}

/*
  What the vitals page presets each assessment to: of the options this encounter answered, the most
  severe, as under-scoring is the dangerous mistake, and of its records the most recent.
*/
export function presetAssessments(flagged: FlaggedAssessment[]): Partial<Record<VitalAssessment, FlaggedAssessment>> {
  const presets: Partial<Record<VitalAssessment, FlaggedAssessment>> = {}
  for (const flag of flagged) {
    const current = presets[flag.vital]
    const more_severe = !current || flag.score > current.score
    const as_severe_and_more_recent = current && flag.score === current.score &&
      new Date(flag.record.created_at) > new Date(current.record.created_at)
    if (more_severe || as_severe_and_more_recent) presets[flag.vital] = flag
  }
  return presets
}

export const patient_vitals = base({
  top_level_table: 'patient_findings',
  baseQuery: patient_findings.baseQuery,
  formatResult: formatRecord,
  async getMostRecent(
    trx: TrxOrDbOrQueryCreator,
    {
      measurement_snomed_concept_ids,
      assessment_snomed_concept_ids,
      ...args
    }: {
      health_worker_id: string
      patient_id: string
      patient_encounter_id?: string
      excluding_patient_encounter_id?: string
      measurement_snomed_concept_ids: string[]
      assessment_snomed_concept_ids: string[]
    },
  ) {
    const { measurements, assessments } = await promiseProps({
      measurements: patient_vitals.getMostRecentMeasurements(trx, {
        ...args,
        snomed_concept_ids: measurement_snomed_concept_ids,
      }),
      assessments: patient_vitals.getMostRecentAssessments(trx, {
        ...args,
        snomed_concept_ids: assessment_snomed_concept_ids,
      }),
    })
    return {
      measurements,
      assessments,
      all: [...measurements, ...assessments],
    }
  },
  async getMostRecentMeasurements(
    trx: TrxOrDbOrQueryCreator,
    {
      health_worker_id,
      patient_id,
      patient_encounter_id,
      excluding_patient_encounter_id,
      snomed_concept_ids,
    }: {
      health_worker_id: string
      patient_id: string
      patient_encounter_id?: string
      excluding_patient_encounter_id?: string
      snomed_concept_ids: string[]
    },
  ): Promise<RenderedMeasurementRelativeToHealthWorker[]> {
    const findings = await getMostRecent()
    const formatted = findings.map(formatRecord)
    const [measurements, rest] = partition(formatted, isMeasurement)
    assertArrayEmpty(rest)
    return measurements

    function getMostRecent() {
      return trx.with(
        'ranked_findings',
        (qb) =>
          patient_findings.baseQuery(qb, { patient_id, patient_encounter_id, excluding_patient_encounter_id })
            .where(
              'patient_records_aggregated.specific_snomed_concept_id',
              'in',
              snomed_concept_ids!,
            )
            .select(
              sql`ROW_NUMBER() OVER (PARTITION BY patient_records_aggregated.specific_snomed_concept_id ORDER BY patient_records_aggregated.created_at DESC)`
                .as('rank'),
            )
            .orderBy('patient_records_aggregated.created_at', 'desc'),
      ).selectFrom('ranked_findings')
        .where('ranked_findings.rank', '=', 1)
        .selectAll('ranked_findings')
        .select((eb) => [
          jsonObjectFrom(
            patient_encounter_employees.baseQuery(trx, {})
              .where(
                'patient_encounter_employees.id',
                '=',
                eb.ref('ranked_findings.patient_encounter_employee_id'),
              ).select((eb_employees) => [
                eb_employees('health_workers.id', '=', health_worker_id).as(
                  'is_me',
                ),
              ]),
          ).$notNull().as('provider'),
        ]).execute()
    }
  },

  /*
    Each SATS assessment option this encounter has already answered, with the record that answered it:
    a still-valid Yes this encounter on the option's concept or a narrower one, as live evaluation of
    the option's s-expression finds it. So a bite recorded at warning signs answers "Trauma: Yes", and
    an earlier answer on this page answers its own option. One entry per option a record answers.
  */
  async flaggedThisEncounter(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, patient_encounter_id, health_worker_id, age_determination }: {
      patient_id: string
      patient_encounter_id: string
      health_worker_id: string
      age_determination: AgeDetermination
    },
  ): Promise<FlaggedAssessment[]> {
    const options = entries(ASESSMENT_OPTIONS).flatMap(([vital, vital_options]) =>
      vital_options
        .filter((option) => option.available_to_ages.includes(age_determination))
        .map((option) => ({ vital, option_s_expression: option.s_expression, score: option.score }))
    )

    const [first_option_query, ...other_option_queries] = options.map((option, option_index) =>
      buildExpression(trx, { patient_id, patient_encounter_id }, option.option_s_expression)
        .select(sql<number>`${sql.lit(option_index)}::integer`.as('option_index'))
    )
    const matches = await other_option_queries
      .reduce((union, query) => union.unionAll(query), first_option_query)
      .execute()
    if (!matches.length) return []

    const records = await patient_findings.searchQuery(
      trx,
      { patient_id, patient_encounter_id },
      (qb) => qb.where('patient_records_aggregated.id', 'in', uniq(matches.map((match) => match.id))),
    ).execute()
    const rendered = await patient_record_providers.hydrateIntermediateRecords(trx, {
      records: records.map(formatRecord),
      health_worker_id,
    })
    const by_id = new Map(rendered.map((record) => [record.id, record]))

    return sortBy(matches, (match) => match.option_index).map(({ id, option_index }) => {
      const { vital, option_s_expression, score } = options[option_index]
      const record = by_id.get(id)
      assert(record, `Record ${id} answered ${option_s_expression} but was not found`)
      const evaluation_snomed_concept_id = VITAL_ASSESSMENTS_EVALUATION_SNOMED_CONCEPTS[vital].id
      return {
        vital,
        option_s_expression,
        score,
        s_expression: asNormalFormSExpression(record),
        scored: record.evaluations.some((evaluation) => evaluation.specific_snomed_concept_id === evaluation_snomed_concept_id),
        record,
      }
    })
  },

  async getMostRecentAssessments(
    trx: TrxOrDbOrQueryCreator,
    {
      health_worker_id,
      patient_id,
      patient_encounter_id,
      excluding_patient_encounter_id,
      snomed_concept_ids,
    }: {
      health_worker_id: string
      patient_id: string
      patient_encounter_id?: string
      excluding_patient_encounter_id?: string
      snomed_concept_ids: string[]
    },
  ): Promise<RenderedFindingRelativeToHealthWorker[]> {
    return (await getMostRecent()).map(formatRecord)

    function getMostRecent() {
      return trx.with(
        'ranked_findings',
        (qb) =>
          patient_findings.baseQuery(qb, { patient_id, patient_encounter_id, excluding_patient_encounter_id })
            .innerJoin(
              'patient_evaluations',
              'patient_evaluations.evaluates_record_id',
              'patient_findings.id',
            )
            .innerJoin(
              'patient_records as evaluation_records',
              'evaluation_records.id',
              'patient_evaluations.id',
            )
            .where(
              'evaluation_records.specific_snomed_concept_id',
              'in',
              snomed_concept_ids,
            )
            .select(
              sql`ROW_NUMBER() OVER (PARTITION BY evaluation_records.specific_snomed_concept_id ORDER BY patient_records_aggregated.created_at DESC)`
                .as('rank'),
            )
            .orderBy('patient_records_aggregated.created_at', 'desc'),
      ).selectFrom('ranked_findings')
        .where('ranked_findings.rank', '=', 1)
        .selectAll('ranked_findings')
        .select((eb) => [
          jsonObjectFrom(
            patient_encounter_employees.baseQuery(trx, {})
              .where(
                'patient_encounter_employees.id',
                '=',
                eb.ref('ranked_findings.patient_encounter_employee_id'),
              ).select((eb_employees) => [
                eb_employees('health_workers.id', '=', health_worker_id).as(
                  'is_me',
                ),
              ]),
          ).$notNull().as('provider'),
        ]).execute()
    }
  },
  async measurementsNeededForTriageEncounter(
    trx: TrxOrDbOrQueryCreator,
    patient_record: RenderedPatient,
    active_condition_snomed_codes: readonly string[],
  ): Promise<VitalMeasurementFormInputDefition[]> {
    // Get regular vital measurements based on clinical context
    // AVPU/Mobility/Trauma are now handled by database-driven categorical assessments

    assert(completedPersonal(patient_record))

    const requirements_result = await clinical_measurement_requirements
      .determineMeasurementsForPatient(trx, {
        patient_id: patient_record.id,
        age_days: patient_record.age_days ?? 0,
        sex: patient_record.sex,
        active_condition_snomed_codes,
        pregnancy_status: active_condition_snomed_codes.includes('77386006'),
      })

    return requirements_result.measurements
  },
})
