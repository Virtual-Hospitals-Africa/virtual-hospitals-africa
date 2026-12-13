import { assert } from 'std/assert/assert.ts'
import {
  ActiveBriefHistoryRecords,
  ActiveConditionRecord,
  Existence,
  MostRecentBriefHistoryFindings,
  NonEmptyArray,
  RenderedBriefHistoryRelativeToHealthWorker,
  RenderedEvaluationRelativeToHealthWorker,
  RenderedFindingRelativeToHealthWorker,
  RenderedPatientEncounter,
  TrxOrDb,
  TrxOrDbOrQueryCreator,
} from '../../types.ts'
import { temporaryTable } from '../helpers.ts'
import { IntermediateFinding, patient_findings } from './patient_findings.ts'
import { groupBy } from '../../util/groupBy.ts'
import first from '../../util/first.ts'
import { CommonCondition, CommonConditionKey, commonConditionSnomedConcept } from '../../shared/brief_history.ts'
import fromEntries from '../../util/fromEntries.ts'
import { patient_record_providers } from './patient_record_providers.ts'
import { formatRecord } from '../../shared/patient_records.ts'
import compact from '../../util/compact.ts'
import { sql } from 'kysely'
import { buildExpression } from './s_expression.ts'
import { patient_evaluations } from './patient_evaluations.ts'
import uniq from '../../util/uniq.ts'
import sortBy from '../../util/sortBy.ts'
import { arrayIsEmpty } from '../../util/arraySize.ts'
import { asConceptSExpression, DIAGNOSIS } from '../../shared/snomed_concepts.ts'
import { certaintyOf } from '../../shared/diagnosis.ts'

type IntermediateBriefHistory = IntermediateFinding & {
  pertaining_to_key: CommonConditionKey
}

function mostRecentRecords(
  trx: TrxOrDb,
  { patient_id, conditions }: {
    patient_id: string
    conditions: CommonCondition[]
  },
): Promise<IntermediateBriefHistory[]> {
  return trx
    .with('common_conditions', () => temporaryTable(trx, conditions))
    .with(
      'patient_findings_matching_common_conditions',
      (qb) =>
        qb.selectFrom('patient_findings')
          .innerJoin(
            'patient_records',
            'patient_findings.id',
            'patient_records.id',
          )
          .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_findings.id')
          .where('patient_records.patient_id', '=', patient_id)
          .innerJoin(
            'snomed_concept_active_descendants_realized as brief_history_descendants',
            (join) => join.onRef('brief_history_descendants.descendant_id', '=', 'patient_records.specific_snomed_concept_id'),
          )
          .innerJoin(
            'common_conditions',
            (join) => join.onRef('brief_history_descendants.ancestor_id', '=', 'common_conditions.snomed_concept_id'),
          )
          .select((eb) => [
            'patient_findings.id',
            eb.ref('common_conditions.key').$castTo<CommonConditionKey>()
              .as('pertaining_to_key'),
          ]),
    )
    .with(
      'this_patient_findings',
      (qb) =>
        patient_findings.searchQuery(trx, {
          patient_id,
          include_negative: true,
        })
          .innerJoin(
            qb.selectFrom('patient_findings_matching_common_conditions')
              .selectAll('patient_findings_matching_common_conditions')
              .as('pfmcc'),
            (join) => join.onRef('patient_records_aggregated.id', '=', 'pfmcc.id'),
          )
          .select([
            'pfmcc.pertaining_to_key',
          ]),
    )
    .selectFrom('this_patient_findings')
    .selectAll('this_patient_findings')
    .orderBy('this_patient_findings.created_at', 'desc')
    .execute()
}

function mostRecentRecord<
  Finding extends ReturnType<typeof formatRecord<IntermediateBriefHistory>> & {
    existence: Existence
  },
>(
  findings_of_condition: NonEmptyArray<Finding>,
): Finding | null {
  if (findings_of_condition.length > 1) {
    assert(
      findings_of_condition[0].created_at >=
        findings_of_condition[1].created_at,
    )
  }
  const { pertaining_to_key } = first(findings_of_condition)

  const parent_snomed_concept_id = commonConditionSnomedConcept(
    pertaining_to_key,
  )?.id
  assert(parent_snomed_concept_id)

  const findings_of_condition_grouped_by_concept = groupBy(
    findings_of_condition,
    (f) => f.specific_snomed_concept_id,
  ) as Map<string, NonEmptyArray<Finding>>
  const most_recent_parent_concept_finding = first(
    findings_of_condition_grouped_by_concept.get(parent_snomed_concept_id) ||
      [],
  )

  const first_positive_finding_not_invalidated_by_a_later_negative_finding = findings_of_condition.find((finding) => {
    if (finding.existence !== 'Yes') return

    const most_recent_finding_of_concept = first(
      findings_of_condition_grouped_by_concept.get(
        finding.specific_snomed_concept_id,
      )!,
    )
    assert(most_recent_finding_of_concept)
    if (finding !== most_recent_finding_of_concept) return false

    const invalidated = most_recent_parent_concept_finding &&
      most_recent_parent_concept_finding.existence !== 'Yes' &&
      most_recent_parent_concept_finding.created_at > finding.created_at

    return !invalidated
  })

  if (first_positive_finding_not_invalidated_by_a_later_negative_finding) {
    return first_positive_finding_not_invalidated_by_a_later_negative_finding
  }

  return most_recent_parent_concept_finding ?? null
}

/*
  The record as findings/[id]/resolved takes it: a diagnosis with its certainty, or a finding on its
  concepts and value. Qualifiers are left out, since a clause without them still matches the record.
*/
function resolvableSExpression(record: RenderedFindingRelativeToHealthWorker | RenderedEvaluationRelativeToHealthWorker): string {
  const specific = asConceptSExpression({ name: record.specific_snomed_concept_name, category: record.specific_snomed_concept_category })
  if (record.type === 'evaluation') {
    assert(record.root_snomed_concept_name === DIAGNOSIS.name, `${record.id} keeps a condition active but is not a diagnosis`)
    return `(diagnosis ${specific} ${certaintyOf(record)})`
  }
  const root = asConceptSExpression({ name: record.root_snomed_concept_name, category: record.root_snomed_concept_category })
  const value = record.value?.type === 'snomed_concept' ? ` ${asConceptSExpression(record.value)}` : ''
  return `(finding ${root} ${specific}${value})`
}

export const brief_history = {
  mostRecentRecords,
  /*
    For each condition, every record keeping it active, by live evaluation of
    (active (condition X possible)): findings and statuses on its concept or a narrower one, and
    diagnoses of any certainty, most recent first. A No to the condition in a later encounter means
    it has resolved, which resolves all of these (patient_findings.recordResolved), so the page
    lists them before asking.
  */
  async activeRecords(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, patient_encounter_id, health_worker_id, conditions }: {
      patient_id: string
      patient_encounter_id: string
      health_worker_id: string
      conditions: CommonCondition[]
    },
  ): Promise<ActiveBriefHistoryRecords> {
    const [first_condition_query, ...other_condition_queries] = conditions.map((condition) =>
      buildExpression(trx, { patient_id, patient_encounter_id }, `(active (condition ${condition.s_expression} possible))`)
        .select(sql<CommonConditionKey>`${sql.lit(condition.key)}::text`.as('key'))
    )
    const matches = await other_condition_queries.reduce((union, query) => union.unionAll(query), first_condition_query).execute()
    const ids = uniq(matches.map((match) => match.id))

    const [findings, evaluations] = arrayIsEmpty(ids) ? [[], []] : await Promise.all([
      patient_findings.searchQuery(trx, { patient_id }, (qb) => qb.where('patient_records_aggregated.id', 'in', ids)).execute()
        .then((records) => patient_record_providers.hydrateIntermediateRecords(trx, { records: records.map(formatRecord), health_worker_id })),
      patient_evaluations.searchQuery(trx, { patient_id }, (qb) => qb.where('patient_records_aggregated.id', 'in', ids)).execute()
        .then((records) => patient_record_providers.hydrateIntermediateRecords(trx, { records: records.map(formatRecord), health_worker_id })),
    ])
    const by_id = new Map<string, ActiveConditionRecord>(
      [...findings, ...evaluations].map((record) => [record.id, { ...record, s_expression: resolvableSExpression(record) }]),
    )

    return fromEntries(conditions.map((condition) => {
      const records = matches
        .filter((match) => match.key === condition.key)
        .map((match) => {
          const record = by_id.get(match.id)
          assert(record, `Record ${match.id} keeps ${condition.key} active but was not found`)
          return record
        })
      return [condition.key, sortBy(records, (record) => -record.created_at.valueOf())]
    })) as ActiveBriefHistoryRecords
  },
  async renderedMostRecentRecords(
    trx: TrxOrDb,
    { patient_id, encounter, health_worker_id, conditions }: {
      patient_id: string
      encounter: RenderedPatientEncounter
      health_worker_id: string
      conditions: CommonCondition[]
    },
  ): Promise<MostRecentBriefHistoryFindings> {
    const most_recent_findings = await mostRecentRecords(trx, {
      patient_id,
      conditions,
    }).then((findings) => findings.map(formatRecord))

    const most_recent_grouped = groupBy(
      most_recent_findings,
      'pertaining_to_key',
    )
      .values()
      .map(mostRecentRecord)
      .toArray()

    const with_providers: RenderedBriefHistoryRelativeToHealthWorker[] = await patient_record_providers.hydrateIntermediateRecords(trx, {
      encounter,
      health_worker_id,
      records: compact(most_recent_grouped),
    })

    return fromEntries(
      conditions.map(
        (condition) => [
          condition.key,
          with_providers.find((finding) => finding.pertaining_to_key === condition.key),
        ],
      ),
    )
  },
}
