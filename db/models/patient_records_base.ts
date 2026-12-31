import { Maybe, RecordValue, Selecting, TrxOrDbOrQueryCreator } from '../../types.ts'
import generateUUID from '../../util/uuid.ts'
import { asText, success_true } from '../helpers.ts'
import { ALTERED, DUE_TO, ENTERED_IN_ERROR, EVALUATION_ACTION, OBSOLETE, RELATIONSHIP, RESOLVED } from '../../shared/snomed_concepts.ts'

import zip from '../../util/zip.ts'
import { type Expression, sql } from 'kysely'

export const RECORD_NOW_INVALID = {
  ALTERED,
  ENTERED_IN_ERROR,
}

export type RecordInvalidReason = keyof typeof RECORD_NOW_INVALID

type MarkInvalidSharedOpts =
  & {
    patient_id: string
    patient_encounter_id: string
    procedure_id?: Maybe<string>
    altered_record_ids: string[]
  }
  & ({
    employment_id: string
    by_system?: never
    rule_id?: never
  } | {
    employment_id?: never
    by_system: true
    // The rule that made the record invalid
    rule_id: string
  })

/*
  The evaluations that stand on `cited_record_ids` and so fall with them, each with a fresh id for
  the ALTERED evaluation that will invalidate it: the still-valid OBSOLETE or RESOLVED markers they
  caused (DUE_TO), so that retracting a Yes brings back the No it had made obsolete. A marker has no
  rule to re-run, so it falls at once. What the system did by rule on the record (diagnoses, tasks,
  priorities) is not invalidated here: the caller reconciles it with
  rule_reconciliation.reconcileAfterRetraction, which keeps what the rule still supports.
*/
function fallingWith(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, cited_record_ids }: { patient_id: string; patient_encounter_id: string; cited_record_ids: string[] },
) {
  const citing = (relation_concept_id: string) =>
    trx.selectFrom('patient_record_relations')
      .innerJoin('patient_records', 'patient_records.id', 'patient_record_relations.id')
      .where('patient_record_relations.destination_id', 'in', cited_record_ids)
      .where('patient_records.specific_snomed_concept_id', '=', relation_concept_id)
      .select('patient_record_relations.source_id')

  const markers = trx.selectFrom('patient_evaluations')
    .innerJoin('patient_records', 'patient_records.id', 'patient_evaluations.id')
    .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_evaluations.id')
    .where('patient_records.patient_id', '=', patient_id)
    .where('patient_records.specific_snomed_concept_id', 'in', [OBSOLETE.id, RESOLVED.id])
    .where('patient_evaluations.id', 'in', citing(DUE_TO.id))
    .select('patient_evaluations.id')

  return trx.selectFrom(markers.as('falling'))
    .select(['falling.id', sql<string>`gen_random_uuid()`.as('invalid_id')])
}

function markInvalid(
  trx: TrxOrDbOrQueryCreator,
  input: MarkInvalidSharedOpts & {
    snomed_concept: keyof typeof RECORD_NOW_INVALID
  },
) {
  const {
    patient_id,
    patient_encounter_id,
    employment_id,
    by_system,
    rule_id,
    procedure_id,
    altered_record_ids,
    snomed_concept,
  } = input

  if (!altered_record_ids.length) {
    return Promise.resolve({
      success: true,
      vacuous: true,
    })
  }

  const records = altered_record_ids.map(() => ({
    id: generateUUID(),
    patient_id,
    patient_encounter_id,
    root_snomed_concept_id: EVALUATION_ACTION.id,
    specific_snomed_concept_id: RECORD_NOW_INVALID[snomed_concept].id,
  }))

  const evaluations = zip(altered_record_ids, records).map(([altered_record_id, { id }]) => ({
    id,
    employment_id,
    procedure_id,
    evaluates_record_id: altered_record_id,
    by_system: by_system || false,
    rule_id,
  })).toArray()

  return trx.with('falling_with', () => fallingWith(trx, { patient_id, patient_encounter_id, cited_record_ids: altered_record_ids }))
    .with('inserting_falling_records', (qb) =>
      qb.insertInto('patient_records')
        .columns(['id', 'patient_id', 'patient_encounter_id', 'root_snomed_concept_id', 'specific_snomed_concept_id'])
        .expression(
          qb.selectFrom('falling_with')
            .select([
              'falling_with.invalid_id as id',
              sql.lit(patient_id).as('patient_id'),
              sql.lit(patient_encounter_id).as('patient_encounter_id'),
              sql.lit(EVALUATION_ACTION.id).as('root_snomed_concept_id'),
              sql.lit(ALTERED.id).as('specific_snomed_concept_id'),
            ]),
        ))
    .with('inserting_falling_evaluations', (qb) =>
      qb.insertInto('patient_evaluations')
        .columns(['id', 'employment_id', 'procedure_id', 'evaluates_record_id', 'by_system', 'rule_id'])
        .expression(
          qb.selectFrom('falling_with')
            .select([
              'falling_with.invalid_id as id',
              sql.lit(employment_id ?? null).as('employment_id'),
              sql.lit(procedure_id ?? null).as('procedure_id'),
              'falling_with.id as evaluates_record_id',
              sql.lit(by_system || false).as('by_system'),
              sql.lit(rule_id ?? null).as('rule_id'),
            ]),
        ))
    .with('inserting_records', (qb) =>
      qb.insertInto('patient_records')
        .values(records).returning('id')).with(
      'inserting_evaluations',
      (qb) =>
        qb.insertInto('patient_evaluations')
          .values(evaluations),
    ).selectNoFrom(success_true)
    .executeTakeFirstOrThrow()
}

export const SUPERSEDING_MARKERS = {
  // A Yes whose condition has since resolved: it no longer counts for an active condition
  RESOLVED,
  // A No since contradicted by a Yes: it no longer counts for anything
  OBSOLETE,
}

/*
  Marks records superseded by a later answer, without invalidating them (only ALTERED and
  ENTERED_IN_ERROR do that). Each marker is an evaluation of the superseded record, related
  (DUE_TO) to the record that superseded it when there is one, so that retracting that record
  retracts the marker too (markInvalid). In one statement however many records there are.
*/
// Who wrote a marker: a person, in a procedure, or the system, attributed to the rule whose effect superseded the record
export type MarkerAuthor =
  | { by_system: false; employment_id: string; procedure_id: string }
  | { by_system: true; rule_id: string }

export type Superseded = {
  record_id: string
  by_record_id?: string
  // When given, the record is only marked if this query returns a row (checked in the same statement)
  only_if?: Expression<unknown>
}

export async function markSuperseded(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, patient_encounter_id, author, marker, superseded }: {
    patient_id: string
    patient_encounter_id: string
    author: MarkerAuthor
    marker: keyof typeof SUPERSEDING_MARKERS
    superseded: Superseded[]
  },
): Promise<string[]> {
  if (!superseded.length) return []

  // Ids are chosen up front, so the rows that pass their only_if keep their marker and relation ids together
  const candidates = superseded.map(({ record_id, by_record_id, only_if }) =>
    trx.selectNoFrom([
      sql<string>`${generateUUID()}::uuid`.as('id'),
      sql<string>`${record_id}::uuid`.as('record_id'),
      sql<string | null>`${by_record_id ?? null}::uuid`.as('by_record_id'),
      sql<string | null>`${by_record_id ? generateUUID() : null}::uuid`.as('relation_id'),
    ]).$if(!!only_if, (qb) => qb.where((eb) => eb.exists(only_if!)))
  )

  const marked = await trx
    .with('marking', () => candidates.reduce((all, one) => all.unionAll(one)))
    .with('inserting_marker_records', (qb) =>
      qb.insertInto('patient_records')
        .columns(['id', 'patient_id', 'patient_encounter_id', 'root_snomed_concept_id', 'specific_snomed_concept_id'])
        .expression(
          qb.selectFrom('marking').select((eb) => [
            'marking.id',
            eb.val(patient_id).as('patient_id'),
            eb.val(patient_encounter_id).as('patient_encounter_id'),
            eb.val(EVALUATION_ACTION.id).as('root_snomed_concept_id'),
            eb.val(SUPERSEDING_MARKERS[marker].id).as('specific_snomed_concept_id'),
          ]),
        ))
    .with('inserting_marker_evaluations', (qb) =>
      qb.insertInto('patient_evaluations')
        .columns(['id', 'employment_id', 'procedure_id', 'rule_id', 'evaluates_record_id', 'by_system'])
        .expression(
          qb.selectFrom('marking').select((eb) => [
            'marking.id',
            eb.val(author.by_system ? null : author.employment_id).as('employment_id'),
            eb.val(author.by_system ? null : author.procedure_id).as('procedure_id'),
            eb.val(author.by_system ? author.rule_id : null).as('rule_id'),
            'marking.record_id as evaluates_record_id',
            eb.val(author.by_system).as('by_system'),
          ]),
        ))
    .with('inserting_relation_records', (qb) =>
      qb.insertInto('patient_records')
        .columns(['id', 'patient_id', 'patient_encounter_id', 'root_snomed_concept_id', 'specific_snomed_concept_id'])
        .expression(
          qb.selectFrom('marking').where('marking.relation_id', 'is not', null).select((eb) => [
            eb.ref('marking.relation_id').$notNull().as('id'),
            eb.val(patient_id).as('patient_id'),
            eb.val(patient_encounter_id).as('patient_encounter_id'),
            eb.val(RELATIONSHIP.id).as('root_snomed_concept_id'),
            eb.val(DUE_TO.id).as('specific_snomed_concept_id'),
          ]),
        ))
    .with('inserting_relations', (qb) =>
      qb.insertInto('patient_record_relations')
        .columns(['id', 'source_id', 'destination_id'])
        .expression(
          qb.selectFrom('marking').where('marking.relation_id', 'is not', null).select((eb) => [
            eb.ref('marking.relation_id').$notNull().as('id'),
            'marking.id as source_id',
            eb.ref('marking.by_record_id').$notNull().as('destination_id'),
          ]),
        ))
    .selectFrom('marking')
    .select('marking.id')
    .execute()

  return marked.map(({ id }) => id)
}

/*
  Marks a single finding entered in error, expressing every precondition in SQL rather than
  reading the record into JS first. The target CTE yields the finding only when it belongs to
  this patient, belongs to this encounter, and is still valid; nothing else in the statement
  produces rows without it. So an undefined result means the caller asked for something it
  isn't entitled to alter, which callers surface as a 400.
*/
export function markFindingEnteredInError(
  trx: TrxOrDbOrQueryCreator,
  {
    patient_id,
    patient_encounter_id,
    employment_id,
    procedure_id,
    record_id,
  }: {
    patient_id: string
    patient_encounter_id: string
    employment_id: string
    procedure_id: string
    record_id: string
  },
) {
  const entered_in_error_id = generateUUID()

  return trx.with('target', () =>
    trx.selectFrom('patient_findings')
      .innerJoin('patient_records', 'patient_records.id', 'patient_findings.id')
      .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_findings.id')
      .where('patient_findings.id', '=', record_id)
      .where('patient_records.patient_id', '=', patient_id)
      .where('patient_records.patient_encounter_id', '=', patient_encounter_id)
      .select('patient_findings.id'))
    // Only when the target passed its checks, so nothing falls with a record the caller may not alter
    .with('falling_with', (qb) =>
      qb.selectFrom(fallingWith(trx, { patient_id, patient_encounter_id, cited_record_ids: [record_id] }).as('falling'))
        .where((eb) => eb.exists(eb.selectFrom('target').select('target.id')))
        .selectAll('falling'))
    .with('inserting_falling_records', (qb) =>
      qb.insertInto('patient_records')
        .columns(['id', 'patient_id', 'patient_encounter_id', 'root_snomed_concept_id', 'specific_snomed_concept_id'])
        .expression(
          qb.selectFrom('falling_with')
            .select([
              'falling_with.invalid_id as id',
              sql.lit(patient_id).as('patient_id'),
              sql.lit(patient_encounter_id).as('patient_encounter_id'),
              sql.lit(EVALUATION_ACTION.id).as('root_snomed_concept_id'),
              sql.lit(ALTERED.id).as('specific_snomed_concept_id'),
            ]),
        ))
    .with('inserting_falling_evaluations', (qb) =>
      qb.insertInto('patient_evaluations')
        .columns(['id', 'employment_id', 'procedure_id', 'evaluates_record_id', 'by_system'])
        .expression(
          qb.selectFrom('falling_with')
            .select([
              'falling_with.invalid_id as id',
              sql.lit(employment_id).as('employment_id'),
              sql.lit(procedure_id).as('procedure_id'),
              'falling_with.id as evaluates_record_id',
              sql.lit(false).as('by_system'),
            ]),
        ))
    .with('inserting_record', (qb) =>
      qb.insertInto('patient_records')
        .columns(['id', 'patient_id', 'patient_encounter_id', 'root_snomed_concept_id', 'specific_snomed_concept_id'])
        .expression(
          qb.selectFrom('target')
            .select([
              sql.lit(entered_in_error_id).as('id'),
              sql.lit(patient_id).as('patient_id'),
              sql.lit(patient_encounter_id).as('patient_encounter_id'),
              sql.lit(EVALUATION_ACTION.id).as('root_snomed_concept_id'),
              sql.lit(ENTERED_IN_ERROR.id).as('specific_snomed_concept_id'),
            ]),
        ))
    .with('inserting_evaluation', (qb) =>
      qb.insertInto('patient_evaluations')
        .columns(['id', 'employment_id', 'procedure_id', 'evaluates_record_id', 'by_system'])
        .expression(
          qb.selectFrom('target')
            .select([
              sql.lit(entered_in_error_id).as('id'),
              sql.lit(employment_id).as('employment_id'),
              sql.lit(procedure_id).as('procedure_id'),
              'target.id as evaluates_record_id',
              sql.lit(false).as('by_system'),
            ]),
        ))
    .selectFrom('target')
    .select(success_true)
    .executeTakeFirst()
}

export function markAltered(
  trx: TrxOrDbOrQueryCreator,
  opts: MarkInvalidSharedOpts,
) {
  return markInvalid(trx, {
    ...opts,
    snomed_concept: 'ALTERED',
  })
}

export function markEnteredInError(
  trx: TrxOrDbOrQueryCreator,
  opts: MarkInvalidSharedOpts,
) {
  return markInvalid(trx, {
    ...opts,
    snomed_concept: 'ENTERED_IN_ERROR',
  })
}

export type IntermediateBaseRecord = Selecting<
  ReturnType<typeof nonGroupedBaseQuery>
>

export function nonGroupedBaseQuery(
  trx: TrxOrDbOrQueryCreator,
  opts: { include_invalid?: boolean } = {},
) {
  return trx.selectFrom('patient_records_aggregated')
    .$if(!opts.include_invalid, (qb) => qb.innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_records_aggregated.id'))
    .select((eb) => [
      'patient_records_aggregated.id',
      'patient_records_aggregated.created_at',
      'patient_records_aggregated.patient_id',
      'patient_records_aggregated.patient_encounter_id',
      asText(eb, 'patient_records_aggregated.root_snomed_concept_id').as('root_snomed_concept_id'),
      'patient_records_aggregated.root_snomed_concept_name',
      'patient_records_aggregated.root_snomed_concept_category',
      asText(eb, 'patient_records_aggregated.specific_snomed_concept_id').as('specific_snomed_concept_id'),
      'patient_records_aggregated.specific_snomed_concept_name',
      'patient_records_aggregated.specific_snomed_concept_category',
      'patient_records_aggregated.existence',
      eb.ref('patient_records_aggregated.value').$castTo<RecordValue | null>().as('value'),
    ])
}
