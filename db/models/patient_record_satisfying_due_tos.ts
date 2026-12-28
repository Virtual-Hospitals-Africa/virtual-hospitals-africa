import { type Expression, sql } from 'kysely'
import { jsonArrayFrom, jsonBuildObject } from 'kysely/helpers/postgres'
import {
  asConceptSExpression,
  DIAGNOSIS,
  FINDING_SITE,
  NO_QUALIFIER,
  OBSOLETE,
  QUALIFIER_VALUE,
  SELF_REPORTED_QUALIFIER,
  UNKNOWN_QUALIFIER,
} from '../../shared/snomed_concepts.ts'
import { Lang, QueryableSingleNode } from '../../shared/s_expression_schemas.ts'
import { AgeDetermination, TrxOrDbOrQueryCreator } from '../../types.ts'
import { arrayIsEmpty } from '../../util/arraySize.ts'
import { buildExpression } from './s_expression.ts'
import { MarkerAuthor, markSuperseded } from './patient_records_base.ts'
import { resolutionsOf } from './record_resolutions.ts'

import { base, identity } from './_base.ts'

// The still-valid evaluations of `record_id` that mark it as one of `concept_ids`
function evaluationsMarking(
  trx: TrxOrDbOrQueryCreator,
  { record_id, concept_ids }: { record_id: Expression<string>; concept_ids: string[] },
) {
  return trx.selectFrom('patient_evaluations')
    .innerJoin('patient_records as marking_records', 'marking_records.id', 'patient_evaluations.id')
    .innerJoin('patient_records_still_valid as marking_still_valid', 'marking_still_valid.id', 'patient_evaluations.id')
    .where('patient_evaluations.evaluates_record_id', '=', record_id)
    .where('marking_records.specific_snomed_concept_id', 'in', concept_ids)
    .select('patient_evaluations.id')
}

/*
  Candidates are an over-approximation read off the due_to pointer tables: only the concepts (and
  roots) are compared, and a record is only paired with due_tos of its own polarity. Qualifiers,
  attributes, values, exclusions and times are left to live evaluation in tagSatisfied. They must
  never leave out a due_to live evaluation would confirm.
*/
type CandidateArgs = { patient_age_determination: AgeDetermination; record_ids: string[] }

function ageFilter(patient_age_determination: AgeDetermination) {
  return sql<AgeDetermination[]>`ARRAY[${patient_age_determination}]::age_determination[]`
}

// The record's concept is `ancestor` or one of its descendants
function descendsFrom(trx: TrxOrDbOrQueryCreator, ancestor: Expression<string>, descendant: Expression<string>) {
  return trx.selectFrom('snomed_concept_active_descendants_realized')
    .where('snomed_concept_active_descendants_realized.ancestor_id', '=', ancestor)
    .where('snomed_concept_active_descendants_realized.descendant_id', '=', descendant)
    .select('snomed_concept_active_descendants_realized.descendant_id')
}

const CANDIDATE_SELECTION = ['patient_records.id as patient_record_id', 'due_to.id as due_to_id', 'due_to.s_expression'] as const

/*
  The due_tos the Yes records among `record_ids` might satisfy, in one query. A Yes is a candidate
  for a due_to of its concept or an ancestor of it, as a Yes on a narrower concept is a Yes on X.
*/
function positiveCandidateDueTos(trx: TrxOrDbOrQueryCreator, { patient_age_determination, record_ids }: CandidateArgs) {
  const age_filter = ageFilter(patient_age_determination)
  const records = trx.selectFrom('patient_records')
    .where('patient_records.id', 'in', record_ids)
    .where((eb) =>
      eb.or([
        eb('patient_records.value_snomed_concept_id', 'is', null),
        eb('patient_records.value_snomed_concept_id', 'not in', [NO_QUALIFIER.id, UNKNOWN_QUALIFIER.id]),
      ])
    )

  const findings = records
    .innerJoin('due_to_findings', 'due_to_findings.root_snomed_concept_id', 'patient_records.root_snomed_concept_id')
    .innerJoin('due_to', 'due_to.id', 'due_to_findings.id')
    .where('due_to.negative', '=', false)
    .where('due_to.age_determinations', '@>', age_filter)
    .where((eb) => eb.exists(descendsFrom(trx, eb.ref('due_to_findings.specific_snomed_concept_id'), eb.ref('patient_records.specific_snomed_concept_id'))))
    .select(CANDIDATE_SELECTION)

  // A condition is met by a clinical finding, a status attribute or a diagnosis of X, so the root is left to live evaluation
  const conditions = records
    .innerJoin('due_to_conditions', (join) => join.onTrue())
    .innerJoin('due_to', 'due_to.id', 'due_to_conditions.id')
    .where('due_to.negative', '=', false)
    .where('due_to.age_determinations', '@>', age_filter)
    .where((eb) => eb.exists(descendsFrom(trx, eb.ref('due_to_conditions.specific_snomed_concept_id'), eb.ref('patient_records.specific_snomed_concept_id'))))
    .select(CANDIDATE_SELECTION)

  // A finding site is recorded as an attribute of the record or defined for its concept by SNOMED
  const finding_sites = records
    .innerJoin('due_to_finding_sites', (join) => join.onTrue())
    .innerJoin('due_to', 'due_to.id', 'due_to_finding_sites.id')
    .where('due_to.negative', '=', false)
    .where('due_to.age_determinations', '@>', age_filter)
    .where((eb) =>
      eb.or([
        eb.exists(
          eb.selectFrom('patient_record_qualifiers')
            .innerJoin('patient_records as site_records', 'site_records.id', 'patient_record_qualifiers.id')
            .whereRef('patient_record_qualifiers.qualifies_record_id', '=', 'patient_records.id')
            .where('site_records.specific_snomed_concept_id', '=', FINDING_SITE.id)
            .where((eb) =>
              eb.exists(descendsFrom(trx, eb.ref('due_to_finding_sites.value_snomed_concept_id'), eb.ref('site_records.value_snomed_concept_id').$notNull()))
            )
            .select('patient_record_qualifiers.id'),
        ),
        eb.exists(
          eb.selectFrom('snomed_relationship')
            .where('snomed_relationship.active', '=', true)
            .where('snomed_relationship.type_id', '=', FINDING_SITE.id)
            .whereRef('snomed_relationship.source_id', '=', 'patient_records.specific_snomed_concept_id')
            .where((eb) => eb.exists(descendsFrom(trx, eb.ref('due_to_finding_sites.value_snomed_concept_id'), eb.ref('snomed_relationship.destination_id'))))
            .select('snomed_relationship.source_id'),
        ),
      ])
    )
    .select(CANDIDATE_SELECTION)

  const measurements = records
    .innerJoin('due_to_measurements', 'due_to_measurements.specific_snomed_concept_id', 'patient_records.specific_snomed_concept_id')
    .innerJoin('due_to', 'due_to.id', 'due_to_measurements.id')
    .where('due_to.negative', '=', false)
    .where('due_to.age_determinations', '@>', age_filter)
    .select(CANDIDATE_SELECTION)

  // root is null when the comparison's subject is a condition
  const event_time_comparisons = records
    .innerJoin('due_to_event_time_comparisons', (join) => join.onTrue())
    .innerJoin('due_to', 'due_to.id', 'due_to_event_time_comparisons.id')
    .where('due_to.negative', '=', false)
    .where('due_to.age_determinations', '@>', age_filter)
    .where((eb) =>
      eb.or([
        eb('due_to_event_time_comparisons.root_snomed_concept_id', 'is', null),
        eb('due_to_event_time_comparisons.root_snomed_concept_id', '=', eb.ref('patient_records.root_snomed_concept_id')),
      ])
    )
    .where((eb) =>
      eb.exists(descendsFrom(trx, eb.ref('due_to_event_time_comparisons.specific_snomed_concept_id'), eb.ref('patient_records.specific_snomed_concept_id')))
    )
    .select(CANDIDATE_SELECTION)

  return findings
    .unionAll(conditions)
    .unionAll(finding_sites)
    .unionAll(measurements)
    .unionAll(event_time_comparisons)
}

/*
  The due_tos the No records among `record_ids` might satisfy, in one query. A No is a candidate
  only for its exact concept (see the decision at the top of test/models/no_finding_tagging.test.ts),
  as live evaluation matches a No exactly.
*/
function negativeCandidateDueTos(trx: TrxOrDbOrQueryCreator, { patient_age_determination, record_ids }: CandidateArgs) {
  const age_filter = ageFilter(patient_age_determination)
  const records = trx.selectFrom('patient_records')
    .where('patient_records.id', 'in', record_ids)
    .where('patient_records.value_snomed_concept_id', '=', NO_QUALIFIER.id)

  const findings = records
    .innerJoin('due_to_findings', (join) =>
      join
        .onRef('due_to_findings.specific_snomed_concept_id', '=', 'patient_records.specific_snomed_concept_id')
        .onRef('due_to_findings.root_snomed_concept_id', '=', 'patient_records.root_snomed_concept_id'))
    .innerJoin('due_to', 'due_to.id', 'due_to_findings.id')
    .where('due_to.negative', '=', true)
    .where('due_to.age_determinations', '@>', age_filter)
    .select(CANDIDATE_SELECTION)

  const conditions = records
    .innerJoin('due_to_conditions', 'due_to_conditions.specific_snomed_concept_id', 'patient_records.specific_snomed_concept_id')
    .innerJoin('due_to', 'due_to.id', 'due_to_conditions.id')
    .where('due_to.negative', '=', true)
    .where('due_to.age_determinations', '@>', age_filter)
    .select(CANDIDATE_SELECTION)

  return findings.unionAll(conditions)
}

type DueToCandidate = { patient_record_id: string; due_to_id: string; s_expression: string }

// Inserts the tags for the candidates that live evaluation confirms and that the record does not already have
async function tagSatisfied(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, patient_encounter_id }: AfterInsert,
  candidates: DueToCandidate[],
): Promise<void> {
  if (arrayIsEmpty(candidates)) return

  const patient = { patient_id, patient_encounter_id }
  const satisfied = candidates.map(({ patient_record_id, due_to_id, s_expression }) =>
    trx.selectNoFrom([
      sql<string>`${patient_record_id}::uuid`.as('patient_record_id'),
      sql<string>`${due_to_id}::uuid`.as('due_to_id'),
    ]).where((eb) =>
      eb.and([
        eb.exists(
          buildExpression(trx, patient, s_expression).where('patient_records_aggregated.id', '=', patient_record_id),
        ),
        eb.not(eb.exists(
          trx.selectFrom('patient_record_satisfying_due_tos as existing_tag')
            .where('existing_tag.patient_record_id', '=', patient_record_id)
            .where('existing_tag.due_to_id', '=', due_to_id)
            .select('existing_tag.id'),
        )),
      ])
    )
  )

  await trx.insertInto('patient_record_satisfying_due_tos')
    .columns(['patient_record_id', 'due_to_id'])
    .expression(satisfied.reduce((all, one) => all.unionAll(one)))
    .execute()
}

export const patient_record_satisfying_due_tos = base({
  top_level_table: 'patient_record_satisfying_due_tos',
  /*
    The due_tos the patient's records satisfy, as they stand for this encounter.

    A tag counts while its record is still valid and has not been retired by a still-valid
    evaluation of it. What retires it depends on what the evaluation says:
      - A resolution (see record_resolutions: a RESOLVED evaluation of a Yes, or the Yes's own
        Resolved event): the condition has since resolved. It was true, so the record still meets
        (history (condition X)) and this encounter's clauses, but no active one.
      - OBSOLETE evaluates a No: X has since been reported. The No is no longer true, so it
        counts for no history, retiring (no (history (condition X))), (no (active (condition X)))
        and (no (clinical_finding X)) alike.

    A record's tags share its polarity (a Yes is only tagged with positive due_tos, a No with
    negative ones), and each evaluation lands on one polarity only, so due_to.negative need not
    be consulted. Which evaluation to insert, and on which earlier records (by the same
    descendant direction tagging uses), is the inserting side's decision; this only reads it.
  */
  baseQuery(trx: TrxOrDbOrQueryCreator, { patient_id, patient_encounter_id, having_to_do_with_rules }: {
    patient_id: string
    patient_encounter_id: string
    // Only the due_tos of these rules
    having_to_do_with_rules?: string[]
  }) {
    return trx
      .selectFrom('patient_record_satisfying_due_tos')
      .innerJoin('patient_records_aggregated', 'patient_records_aggregated.id', 'patient_record_satisfying_due_tos.patient_record_id')
      .innerJoin('patient_records_still_valid', 'patient_records_aggregated.id', 'patient_records_still_valid.id')
      .innerJoin('due_to', 'due_to.id', 'patient_record_satisfying_due_tos.due_to_id')
      .where('patient_records_aggregated.patient_id', '=', patient_id)
      .$if(!!having_to_do_with_rules, (qb) =>
        qb.where(
          'patient_record_satisfying_due_tos.due_to_id',
          'in',
          trx.selectFrom('rule_due_to')
            .where('rule_due_to.rule_id', 'in', having_to_do_with_rules!)
            .select('rule_due_to.due_to_id'),
        ))
      .where((eb) =>
        eb.not(eb.exists(
          evaluationsMarking(trx, { record_id: eb.ref('patient_records_aggregated.id'), concept_ids: [OBSOLETE.id] }),
        ))
      )
      .where((eb) =>
        eb.or([
          eb('due_to.history', '=', 'ever'),
          eb.and([
            eb('due_to.history', '=', 'this_encounter'),
            eb('patient_records_aggregated.patient_encounter_id', '=', patient_encounter_id),
          ]),
          eb.and([
            eb('due_to.history', '=', 'active'),
            eb.not(eb.exists(resolutionsOf(trx, eb.ref('patient_records_aggregated.id')))),
          ]),
        ])
      )
      .select([
        'patient_record_satisfying_due_tos.due_to_id',
        'due_to.s_expression',
        'due_to.history',
        'patient_record_satisfying_due_tos.patient_record_id',
      ])
  },
  formatResult: identity,

  /*
    What every insert path runs once its records are in, before anything reads them. Inserting
    code calls this and nothing else, so no path can skip a step. It:
      - marks the Nos a Yes contradicts OBSOLETE (a No marks nothing here: resolving the Yeses it
        denies is patient_findings.recordResolved, called only by the resolve route), and
      - tags the records with the due_tos they satisfy, once the markers are in.

    Both steps start from an over-approximation read off the tables (positiveCandidateDueTos or
    negativeCandidateDueTos by the records' existence, and contradictionCandidates), then keep
    only what live evaluation (buildExpression) confirms, so neither can drift from it. One
    statement reads both candidate lists; each step that has candidates then writes in one more.
    So a plain insert costs three statements however many records there are, and a fourth only
    when there is an earlier answer to mark.
  */
  async afterInsert(trx: TrxOrDbOrQueryCreator, inserted: AfterInsert): Promise<void> {
    if (arrayIsEmpty(inserted.record_ids)) return
    const is_yes = inserted.existence === 'Yes'
    const { tags, contradictions } = await trx.selectNoFrom([
      jsonArrayFrom(is_yes ? positiveCandidateDueTos(trx, inserted) : negativeCandidateDueTos(trx, inserted)).as('tags'),
      is_yes ? jsonArrayFrom(contradictionCandidates(trx, inserted)).as('contradictions') : sql<ContradictionCandidate[]>`'[]'::json`.as('contradictions'),
    ]).executeTakeFirstOrThrow()
    await markContradicted(trx, inserted, contradictions)
    await tagSatisfied(trx, inserted, tags)
  },

  /*
    Tags records again, for when something since they were inserted may let them satisfy more: a
    No inserted while a Yes it denies was active could not satisfy (no (active (condition X))),
    but once that Yes is resolved it may. Tags they already have are left as they are.
  */
  async tagAgain(trx: TrxOrDbOrQueryCreator, records: AfterInsert): Promise<void> {
    if (arrayIsEmpty(records.record_ids)) return
    const candidates = records.existence === 'Yes' ? positiveCandidateDueTos(trx, records) : negativeCandidateDueTos(trx, records)
    const { tags } = await trx.selectNoFrom(jsonArrayFrom(candidates).as('tags')).executeTakeFirstOrThrow()
    await tagSatisfied(trx, records, tags)
  },
})

export type AfterInsert = {
  patient_id: string
  patient_encounter_id: string
  patient_age_determination: AgeDetermination
  // Every record inserted together has the same existence: insertManyNegative's are No, all others Yes
  existence: 'Yes' | 'No'
  // The top-level records inserted, not their qualifier or attribute records
  record_ids: string[]
  // Who the markers on the earlier answers these records contradict are by
  author: MarkerAuthor
}

type Concept = Lang['snomed_concept']

/*
  An earlier answer that an inserted one may contradict, with what the No of the two said. A Yes
  and a No contradict each other when the Yes is on the No's concept or a narrower one, and the
  later of the two supersedes the earlier: a Yes marks the No OBSOLETE. (A No resolving a
  Yes is patient_findings.recordResolved, which finds the Yeses by live evaluation directly.)
*/
type ContradictionCandidate = {
  inserted_record_id: string
  earlier_record_id: string
  no_specific: { name: string; category: Concept['category'] }
  no_qualifiers: {
    root_snomed_concept_id: string
    root: { name: string; category: Concept['category'] }
    specific: { name: string; category: Concept['category'] }
    value: { name: string; category: Concept['category'] } | null
    is_event: boolean
  }[]
}

/*
  The patient's earlier still-valid answers that the inserted records may
  contradict: for an inserted Yes, Nos on its concept or a broader one; for an inserted No, Yeses
  (findings or diagnoses) on its concept or a narrower one. A No on a narrower concept than a Yes
  (No type 2 diabetes, Yes diabetes) does not contradict it either way. Whether they really
  contradict each other (the No's qualifiers, a diagnosis's certainty) is left to live evaluation.
*/
function contradictionCandidates(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, record_ids, existence }: Pick<AfterInsert, 'patient_id' | 'record_ids' | 'existence'>,
) {
  const yes = existence === 'Yes' ? 'inserted' as const : 'earlier' as const
  const no = existence === 'Yes' ? 'earlier' as const : 'inserted' as const

  return trx.selectFrom('patient_records as inserted')
    .innerJoin('patient_records as earlier', 'earlier.patient_id', 'inserted.patient_id')
    .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'earlier.id')
    .innerJoin('snomed_inferred_canonical_name_and_category as no_specific', 'no_specific.id', `${no}.specific_snomed_concept_id`)
    .where('inserted.patient_id', '=', patient_id)
    .where('inserted.id', 'in', record_ids)
    .where('earlier.id', 'not in', record_ids)
    .where(`${no}.value_snomed_concept_id`, '=', NO_QUALIFIER.id)
    .where((eb) =>
      eb.or([
        eb(`${yes}.value_snomed_concept_id`, 'is', null),
        eb(`${yes}.value_snomed_concept_id`, 'not in', [NO_QUALIFIER.id, UNKNOWN_QUALIFIER.id]),
      ])
    )
    // A top-level finding or a diagnosis, not a qualifier or attribute of one
    .where((eb) =>
      eb.or([
        eb.exists(eb.selectFrom('patient_findings').whereRef('patient_findings.id', '=', 'earlier.id').select('patient_findings.id')),
        eb('earlier.root_snomed_concept_id', '=', DIAGNOSIS.id),
      ])
    )
    .where((eb) =>
      eb.not(
        eb.exists(
          eb.selectFrom('patient_record_qualifiers').whereRef('patient_record_qualifiers.id', '=', 'earlier.id').select('patient_record_qualifiers.id'),
        ),
      )
    )
    .where((eb) => eb.exists(descendsFrom(trx, eb.ref(`${no}.specific_snomed_concept_id`), eb.ref(`${yes}.specific_snomed_concept_id`))))
    .select((eb) => [
      'inserted.id as inserted_record_id',
      'earlier.id as earlier_record_id',
      jsonBuildObject({ name: eb.ref('no_specific.name'), category: eb.ref('no_specific.category') }).as('no_specific'),
      jsonArrayFrom(
        eb.selectFrom('patient_record_qualifiers')
          .innerJoin('patient_records as qualifier_records', 'qualifier_records.id', 'patient_record_qualifiers.id')
          .innerJoin('snomed_inferred_canonical_name_and_category as qualifier_root', 'qualifier_root.id', 'qualifier_records.root_snomed_concept_id')
          .innerJoin(
            'snomed_inferred_canonical_name_and_category as qualifier_specific',
            'qualifier_specific.id',
            'qualifier_records.specific_snomed_concept_id',
          )
          .leftJoin('snomed_inferred_canonical_name_and_category as qualifier_value', 'qualifier_value.id', 'qualifier_records.value_snomed_concept_id')
          .whereRef('patient_record_qualifiers.qualifies_record_id', '=', `${no}.id`)
          .where('qualifier_records.specific_snomed_concept_id', '!=', SELF_REPORTED_QUALIFIER.id)
          .select((eb) => [
            sql<string>`${eb.ref('qualifier_records.root_snomed_concept_id')}::text`.as('root_snomed_concept_id'),
            jsonBuildObject({ name: eb.ref('qualifier_root.name'), category: eb.ref('qualifier_root.category') }).as('root'),
            jsonBuildObject({ name: eb.ref('qualifier_specific.name'), category: eb.ref('qualifier_specific.category') }).as('specific'),
            sql<{ name: string; category: Concept['category'] } | null>`case when ${eb.ref('qualifier_value.id')} is null then null else ${
              jsonBuildObject({ name: eb.ref('qualifier_value.name'), category: eb.ref('qualifier_value.category') })
            } end`.as('value'),
            eb.exists(eb.selectFrom('patient_events').whereRef('patient_events.id', '=', 'qualifier_records.id').select('patient_events.id')).$castTo<boolean>()
              .as('is_event'),
          ]),
      ).as('no_qualifiers'),
    ])
}

/*
  What a No denies, as something to evaluate a Yes against. A bare No denies the condition, so it
  is contradicted by a finding, a status attribute or a diagnosis of its concept or a narrower one:
  a later Yes must be probable or definite to obsolete it, while a later No resolves even a possible
  or equivocal diagnosis (`including_possible`). A qualified No ("no recurrent cough") denies only
  the finding with those qualifiers and attributes, so only a Yes that has them contradicts it.
  Self reported is how the answer was given, not what it says, so it is left out; so are nested
  qualifiers and event attributes, which no No records today.

  `history` is how the Yes must stand: a new Yes contradicts the No even when it was resolved as
  recorded ("cough, gone since the 8th" still says there was a cough), so it is evaluated 'ever'; an
  earlier Yes a new No resolves must still be 'active', so a resolved one is not resolved again.
*/
function positiveFormOfNo(
  { no_specific, no_qualifiers }: ContradictionCandidate,
  { including_possible, history }: { including_possible: boolean; history: 'active' | 'ever' },
): string | QueryableSingleNode {
  const specific: Concept = { atom: 'snomed_concept', ...no_specific }
  const qualifiers: Lang['qualifier'][] = []
  const attributes: Lang['attribute'][] = []
  for (const { root_snomed_concept_id, root, specific, value, is_event } of no_qualifiers) {
    if (root_snomed_concept_id === QUALIFIER_VALUE.id) {
      qualifiers.push({ atom: 'qualifier', specific_snomed_concept: { atom: 'snomed_concept', ...specific }, qualifiers: [] })
    } else if (value && !is_event) {
      attributes.push({
        atom: 'attribute',
        root_snomed_concept: { atom: 'snomed_concept', ...root },
        specific_snomed_concept: { atom: 'snomed_concept', ...specific },
        value: { atom: 'snomed_concept', ...value },
      })
    }
  }

  if (!qualifiers.length && !attributes.length) {
    const condition = `(condition ${asConceptSExpression(no_specific)}${including_possible ? ' possible' : ''})`
    return history === 'active' ? `(active ${condition})` : `(history ${condition})`
  }

  return {
    atom: 'finding',
    root_snomed_concept: null,
    specific_snomed_concept: specific,
    value_snomed_concept: null,
    qualifiers,
    attributes,
    excluding: [],
    exact: false,
    history,
    existence: 'Yes',
  }
}

/*
  Marks each earlier answer the inserted records contradict: OBSOLETE for a No a new Yes
  contradicts, RESOLVED for a Yes a new resolving No contradicts. The inserted record is the marker's
  evidence, so retracting it retracts the marker. One statement keeps the candidates live
  evaluation confirms and writes their markers.
*/
async function markContradicted(
  trx: TrxOrDbOrQueryCreator,
  inserted: AfterInsert,
  candidates: ContradictionCandidate[],
): Promise<void> {
  const { patient_id, patient_encounter_id, existence, author } = inserted
  if (arrayIsEmpty(candidates)) return

  const patient = { patient_id, patient_encounter_id }
  await markSuperseded(trx, {
    patient_id,
    patient_encounter_id,
    author,
    marker: existence === 'Yes' ? 'OBSOLETE' : 'RESOLVED',
    superseded: candidates.map((candidate) => {
      const yes_record_id = existence === 'Yes' ? candidate.inserted_record_id : candidate.earlier_record_id
      const positive_form = positiveFormOfNo(candidate, {
        including_possible: existence === 'No',
        history: existence === 'Yes' ? 'ever' : 'active',
      })
      return {
        record_id: candidate.earlier_record_id,
        by_record_id: candidate.inserted_record_id,
        only_if: buildExpression(trx, patient, positive_form).where('patient_records_aggregated.id', '=', yes_record_id),
      }
    }),
  })
}
