import { sql } from 'kysely'
import { assert } from 'std/assert/assert.ts'
import { AgeDetermination, IdSelection, TrxOrDb, TrxOrDbOrQueryCreator } from '../../types.ts'
import { literalString, success_true } from '../helpers.ts'
import generateUUID from '../../util/uuid.ts'
import { base } from './_base.ts'
import { patient_evaluations, PatientEvaluationInsert } from './patient_evaluations.ts'
import { patient_triage } from './patient_triage.ts'
import { markAltered } from './patient_records_base.ts'
import { formatRecord } from '../../shared/patient_records.ts'
import { EVALUATION_ACTION, SEVERITY_SCORE, TRIAGE_INDEX } from '../../shared/snomed_concepts.ts'
import { TriageLevel } from '../../shared/priorities.ts'
import { triageLevelFromTEWSTotal } from '../../shared/vitals.ts'
import { SATS_2023_RULE_NAME } from '../../shared/sats.ts'

const TEWS_TOTAL_S_EXPRESSION = `(evaluation ${EVALUATION_ACTION.s_expression} ${TRIAGE_INDEX.s_expression})`

type PatientEvaluationScoreInsert = PatientEvaluationInsert & {
  score: number
}

export function baseQuery(
  trx: TrxOrDbOrQueryCreator,
  opts: PatientEvaluationScoresSearch,
) {
  return patient_evaluations.baseQuery(trx, opts).innerJoin(
    'patient_evaluation_scores',
    'patient_evaluations.id',
    'patient_evaluation_scores.id',
  ).innerJoin(
    'patient_records as evaluates_record',
    'patient_evaluations.evaluates_record_id',
    'evaluates_record.id',
  )
    .select([
      'patient_evaluation_scores.score',
    ])
    .orderBy('patient_records_aggregated.created_at', 'desc')
}

type PatientEvaluationScoresSearch = {
  patient_id: string | IdSelection
  patient_encounter_id?: string | IdSelection
  s_expression?: string
  search?: string
}

export const patient_evaluation_scores = base({
  top_level_table: 'patient_evaluation_scores',
  baseQuery,
  formatResult: formatRecord,
  insertOneNested(
    trx: TrxOrDbOrQueryCreator,
    {
      score,
      evaluation_id = generateUUID(),
      ...to_insert
    }: PatientEvaluationScoreInsert,
  ) {
    return patient_evaluations.insertOneNestedQuery(trx, {
      evaluation_id,
      ...to_insert,
    }).with(
      'inserting_patient_evaluation_score',
      (qb) =>
        qb.insertInto('patient_evaluation_scores')
          .values({ id: evaluation_id, score }),
    )
      .selectNoFrom([
        success_true,
        sql<true>`true`.as('inserted_new'),
        literalString(evaluation_id).as('evaluation_id'),
      ])
      .executeTakeFirstOrThrow()
  },
  /*
    Stores the encounter's TEWS total, evaluating the vitals procedure, and the triage level it
    gives, evaluating the total. Both are the SATS rule's.
  */
  async insertTEWSTotal(
    trx: TrxOrDb,
    { patient_id, patient_encounter_id, patient_age_determination, procedure_id }: {
      patient_id: string
      patient_encounter_id: string
      patient_age_determination: AgeDetermination
      procedure_id: string
    },
  ): Promise<{ evaluation_id: string; total_score: number; triage_level: TriageLevel }> {
    const { total_score } = await patient_evaluation_scores.totalTEWSEncounterScore(trx, { patient_id, patient_encounter_id })
    const { evaluation_id } = await patient_evaluation_scores.insertOneNested(trx, {
      score: total_score,
      patient_id,
      patient_encounter_id,
      by_system: true,
      rule_id: SATS_2023_RULE_NAME,
      evaluates_record_id: procedure_id,
      evaluation: TEWS_TOTAL_S_EXPRESSION,
    })
    const triage_level = triageLevelFromTEWSTotal(total_score, patient_age_determination)
    await patient_triage.insertLevel(trx, {
      patient_id,
      patient_encounter_id,
      procedure_id,
      by_system: true,
      rule_id: SATS_2023_RULE_NAME,
      evaluates_record_ids: [evaluation_id],
      triage_level,
    })
    return { evaluation_id, total_score, triage_level }
  },
  /*
    Once records are retracted, the stored TEWS total no longer counts their scores. When any of
    them carried a score and the total has changed, the stored total and the triage level it gave
    are ALTERED by the system and replaced, so a lower total lowers the level. Nothing happens
    before vitals are submitted, as there is no stored total yet.
  */
  async recomputeTEWSTotalAfterRetraction(
    trx: TrxOrDb,
    { patient_id, patient_encounter_id, patient_age_determination, retracted_record_ids }: {
      patient_id: string
      patient_encounter_id: string
      patient_age_determination: AgeDetermination
      retracted_record_ids: string[]
    },
  ): Promise<string | null> {
    const [scored, stored] = await Promise.all([
      trx.selectFrom('patient_evaluations')
        .innerJoin('patient_evaluation_scores', 'patient_evaluation_scores.id', 'patient_evaluations.id')
        .where('patient_evaluations.evaluates_record_id', 'in', retracted_record_ids)
        .select('patient_evaluations.id')
        .executeTakeFirst(),
      baseQuery(trx, { patient_id, patient_encounter_id, s_expression: TEWS_TOTAL_S_EXPRESSION })
        .select(['patient_records_aggregated.id', 'patient_evaluations.evaluates_record_id'])
        .limit(1)
        .executeTakeFirst(),
    ])
    if (!scored || !stored) return null

    const { total_score } = await patient_evaluation_scores.totalTEWSEncounterScore(trx, { patient_id, patient_encounter_id })
    if (total_score === stored.score) return `TEWS total ${total_score} unchanged`

    const levels = await trx.selectFrom('patient_record_relations')
      .innerJoin('patient_triage_level', 'patient_triage_level.id', 'patient_record_relations.source_id')
      .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_triage_level.id')
      .where('patient_record_relations.destination_id', '=', stored.id)
      .select('patient_triage_level.id')
      .execute()
    await markAltered(trx, {
      patient_id,
      patient_encounter_id,
      by_system: true,
      rule_id: SATS_2023_RULE_NAME,
      altered_record_ids: [stored.id, ...levels.map((level) => level.id)],
    })
    assert(stored.evaluates_record_id, `TEWS total ${stored.id} evaluates no procedure`)
    const replaced = await patient_evaluation_scores.insertTEWSTotal(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      procedure_id: stored.evaluates_record_id,
    })
    return `Replaced TEWS total ${stored.score} with ${replaced.total_score}, triage level ${replaced.triage_level}`
  },
  totalTEWSEncounterScore(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, patient_encounter_id }: {
      patient_id: string
      patient_encounter_id: string
    },
  ) {
    return trx.with(
      'ranked',
      (qb) =>
        baseQuery(qb, { patient_id, patient_encounter_id })
          // The total score will be included also, so by joining with the findings we only get the score components
          .innerJoin(
            'patient_findings',
            'patient_findings.id',
            'patient_evaluations.evaluates_record_id',
          )
          // A score stops counting once the record it scores is no longer valid
          .innerJoin('patient_records_still_valid as evaluates_record_valid', 'evaluates_record_valid.id', 'patient_evaluations.evaluates_record_id')
          /*
            The latest score of each component counts. An assessment's component is the kind of score
            (trauma, consciousness, mobility), whatever record carries it, so a bite and a burn both
            carrying the trauma score count once. Measurements share the generic severity score, so a
            measurement's component is what was measured.
          */
          .select(
            sql`ROW_NUMBER() OVER (
              PARTITION BY CASE
                WHEN patient_records_aggregated.specific_snomed_concept_id = ${SEVERITY_SCORE.id} THEN evaluates_record.specific_snomed_concept_id
                ELSE patient_records_aggregated.specific_snomed_concept_id
              END
              ORDER BY patient_records_aggregated.created_at DESC
            )`
              .as('rank'),
          )
          .orderBy('patient_records_aggregated.created_at', 'desc'),
    ).selectFrom('ranked')
      .where('ranked.rank', '=', 1)
      // No score left counting (all retracted) totals 0, not null
      .select(sql<number>`coalesce(sum(ranked.score), 0)::integer`.as('total_score'))
      .executeTakeFirstOrThrow()
  },
})
