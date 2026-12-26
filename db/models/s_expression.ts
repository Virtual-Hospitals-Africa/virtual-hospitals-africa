import { assert } from 'std/assert/assert.ts'
import type { IdSelection, Maybe, TrxOrDbOrQueryCreator } from '../../types.ts'
import { type ExpressionWrapper, type SelectQueryBuilder, sql } from 'kysely'
import type { DB, Existence } from '../../db.d.ts'
import isString from '../../util/isString.ts'
import { isAtom, parseWithSchema } from '../../shared/s_expression.ts'
import { deduplicate, isExpression } from '../helpers.ts'
import { any_query_single, EventTimeComparison, FindingOrConditionHistory, Lang, QueryableSingleNode } from '../../shared/s_expression_schemas.ts'
import { inverseSExpressions, isSnomedConceptValue } from '../../shared/s_expression_inverse.ts'
import {
  CLINICAL_FINDING,
  DIAGNOSIS,
  DUE_TO,
  EVENT,
  MEASUREMENT_FINDING,
  OBSOLETE,
  QUALIFIER_VALUE,
  RELATIONSHIP,
  SELF_REPORTED_QUALIFIER,
  STATUS_ATTRIBUTE,
  TAKING_MEDICATION,
} from '../../shared/snomed_concepts.ts'
import isKeyOf from '../../util/isKeyOf.ts'
import isObjectLike from '../../util/isObjectLike.ts'
import { CONDITION_DIAGNOSIS_CERTAINTIES, diagnosisToEvaluation } from '../../shared/diagnosis.ts'
import { humanReadableJson } from '../../util/humanReadableJson.ts'
import { resolutionsOf } from './record_resolutions.ts'
import { snomed_inferred_canonical_name_and_category } from './snomed_inferred_canonical_name_and_category.ts'

type PatientIdentifiers = {
  patient_id: string | IdSelection
  patient_encounter_id?: Maybe<string | IdSelection>
  procedure_id?: Maybe<string | IdSelection>
  record_id?: string
}
type SatisfyingResult = {
  satisfies: boolean
  record_ids: string[]
}

export function nameAndCategorySnomedConceptBase(
  trx: TrxOrDbOrQueryCreator,
  snomed_concept: Pick<Lang['snomed_concept'], 'name' | 'category'>,
) {
  return snomed_inferred_canonical_name_and_category.selectSingleId(trx, snomed_concept)
}

export function nameAndCategorySnomedConceptListBase(
  trx: TrxOrDbOrQueryCreator,
  snomed_concepts: Pick<Lang['snomed_concept'], 'name' | 'category'>[],
) {
  return trx
    .selectFrom('snomed_inferred_canonical_name_and_category')
    .where((eb) =>
      eb.or(
        snomed_concepts.map((concept) =>
          eb.and([
            eb('name', '=', concept.name),
            eb('category', '=', concept.category),
          ])
        ),
      )
    )
    .select('id')
}

// A snomed_concept search term can either be an atom, which we resolve with a subquery,
// or a reference to a column in an enclosing query, which we compare directly.
export function snomedConceptSelection(
  trx: TrxOrDbOrQueryCreator,
  // deno-lint-ignore no-explicit-any
  snomed_concept: Lang['snomed_concept'] | ExpressionWrapper<DB, any, string>,
): [
  '=' | 'in',
  // deno-lint-ignore no-explicit-any
  ExpressionWrapper<DB, any, string> | ReturnType<typeof nameAndCategorySnomedConceptBase>,
] {
  return isExpression(snomed_concept) ? ['=', snomed_concept] : ['in', nameAndCategorySnomedConceptBase(trx, snomed_concept)]
}

export function snomedConceptBase(
  trx: TrxOrDbOrQueryCreator,
  snomed_concept: Lang['snomed_concept'],
) {
  assert(isAtom(snomed_concept, 'snomed_concept'))
  return nameAndCategorySnomedConceptBase(trx, snomed_concept)
}

export function maybeSnomedConceptBase(
  trx: TrxOrDbOrQueryCreator,
  snomed_concept: Lang['snomed_concept'] | null,
) {
  return snomed_concept && snomedConceptBase(trx, snomed_concept)
}

function baseQuery(
  trx: TrxOrDbOrQueryCreator,
  {
    patient_id,
    patient_encounter_id,
    record_id,
    root_snomed_concept,
    specific_snomed_concept,
    value_snomed_concept,
    existence,
    include_negative,
    qualifiers = [],
    attributes = [],
    excluding = [],
    history = 'this_encounter',
    exact = false,
  }: PatientIdentifiers & {
    root_snomed_concept?: Maybe<Lang['snomed_concept']>
    specific_snomed_concept?: Maybe<Lang['snomed_concept']>
    value_snomed_concept?: Maybe<Lang['snomed_concept']>
    excluding?: Array<
      Lang['excluding']
    >
    qualifiers?: Array<
      Lang['qualifier']
    >
    attributes?: Array<
      Lang['attribute']
    >
    existence?: Existence | 'Any'
    exact?: boolean
    history?: FindingOrConditionHistory
    include_negative?: boolean
  },
) {
  if (include_negative != null) {
    assert(!existence, 'Cannot specify both existence & include_negative')
  }

  const query = trx.selectFrom('patient_records_aggregated')
    .innerJoin('patient_records_still_valid', 'patient_records_aggregated.id', 'patient_records_still_valid.id')
    .innerJoin('patient_records', 'patient_records.id', 'patient_records_aggregated.id')
    .where('patient_records_aggregated.patient_id', '=', patient_id)
    .$if(
      !!patient_encounter_id && history === 'this_encounter',
      (qb) => qb.where('patient_records_aggregated.patient_encounter_id', '=', patient_encounter_id!),
    )
    .$if(
      !!record_id,
      (qb) => qb.where('patient_records_aggregated.id', '=', record_id!),
    )
    .$if(
      !!root_snomed_concept,
      (qb) =>
        qb.where(
          'patient_records_aggregated.root_snomed_concept_id',
          '=',
          snomedConceptBase(trx, root_snomed_concept!),
        ),
    )
    .$if(
      !!specific_snomed_concept,
      (qb) =>
        qb.where((eb) => {
          const snomed_concept = snomedConceptBase(
            trx,
            specific_snomed_concept!,
          )
          const exact_match = eb(
            'patient_records_aggregated.specific_snomed_concept_id',
            '=',
            snomed_concept,
          )

          if (exact) return exact_match

          // If non-exact matches are allowed, this only refers to "Yes" findings
          // This prevents a "No" finding for a descendant being interpreted as a
          // "No" for the whole parent concept
          return eb.or([
            exact_match,
            eb.and([
              eb(
                'patient_records_aggregated.existence',
                '=',
                'Yes',
              ),
              eb.exists(
                trx.selectFrom('snomed_concept_active_descendants_realized')
                  .where('snomed_concept_active_descendants_realized.descendant_id', '=', eb.ref('patient_records_aggregated.specific_snomed_concept_id'))
                  .where('snomed_concept_active_descendants_realized.ancestor_id', '=', snomed_concept),
              ),
            ]),
          ])
        }),
    )
    .$if(
      !!value_snomed_concept,
      (qb) =>
        qb
          .$if(!exact, (q) =>
            q.innerJoin(
              'snomed_concept_active_descendants_realized as value_descendants',
              (join) =>
                join
                  .onRef('value_descendants.descendant_id', '=', 'patient_records.value_snomed_concept_id')
                  .on('value_descendants.ancestor_id', '=', snomedConceptBase(trx, value_snomed_concept!)),
            ))
          .where((eb) => {
            const snomed_concept = snomedConceptBase(trx, value_snomed_concept!)
            if (exact) {
              return eb.and([
                eb('patient_records.value_snomed_concept_id', 'is not', null),
                eb('patient_records.value_snomed_concept_id', '=', snomed_concept),
              ])
            }
            return eb('patient_records.value_snomed_concept_id', 'is not', null)
          }),
    )
    .$if(
      !!existence && (existence !== 'Any'),
      (qb) => qb.where('patient_records_aggregated.existence', '=', existence as Existence),
    )
    /*
      As patient_record_satisfying_due_tos reads tags: a record still-validly marked OBSOLETE (a No
      since contradicted) counts for no history; a resolved one (see record_resolutions) still counts
      for its history, but is no longer active.
    */
    .where((eb) =>
      eb.not(
        eb.exists(
          trx.selectFrom('patient_evaluations')
            .innerJoin('patient_records as marker_records', 'marker_records.id', 'patient_evaluations.id')
            .innerJoin('patient_records_still_valid as marker_still_valid', 'marker_still_valid.id', 'patient_evaluations.id')
            .where('patient_evaluations.evaluates_record_id', '=', eb.ref('patient_records_aggregated.id'))
            .where('marker_records.specific_snomed_concept_id', '=', OBSOLETE.id)
            .select('patient_evaluations.id'),
        ),
      )
    )
    .$if(history === 'active', (qb) => qb.where((eb) => eb.not(eb.exists(resolutionsOf(trx, eb.ref('patient_records_aggregated.id'))))))
    .select('patient_records_aggregated.id')

  /*
    A No denies what it names, so it satisfies a (no X …) clause when every qualifier and attribute on
    the No is among the clause's: "no cough" satisfies "no recurrent cough", while "no recurrent
    cough" leaves other cough open and satisfies only clauses about recurrent cough. A clause
    qualifier or site the same as or narrower than the No's is among them. Self reported (how the
    answer was given) and events (when) are not what the No denies, so they are left out. Decided
    2026-12-12; tags follow, as tagging checks each candidate with this query.
  */
  if (existence === 'No') {
    // The No's concept (its qualifier, or its attribute's value) is the clause's, or broader than it
    const covers = (on_no: 'specific_snomed_concept_id' | 'value_snomed_concept_id', clause_concept: Lang['snomed_concept']) => {
      const no_concept = sql.ref(`on_no_record.${on_no}`)
      const clause_concept_id = snomedConceptBase(trx, clause_concept)
      return sql<boolean>`(${no_concept} = ${clause_concept_id} or exists (
        select 1 from snomed_concept_active_descendants_realized as narrower
        where narrower.ancestor_id = ${no_concept} and narrower.descendant_id = ${clause_concept_id}
      ))`
    }

    const denying_no_more: typeof query = query.where((eb) =>
      eb.not(eb.exists(
        eb.selectFrom('patient_record_qualifiers as on_no')
          .innerJoin('patient_records as on_no_record', 'on_no_record.id', 'on_no.id')
          .whereRef('on_no.qualifies_record_id', '=', 'patient_records_aggregated.id')
          .where('on_no_record.specific_snomed_concept_id', '!=', SELF_REPORTED_QUALIFIER.id)
          .where((on) => on.not(on.exists(on.selectFrom('patient_events').whereRef('patient_events.id', '=', 'on_no.id').select('patient_events.id'))))
          .where((on) =>
            on.not(on.or([
              ...qualifiers.map((qualifier) =>
                on.and([
                  on('on_no_record.root_snomed_concept_id', '=', QUALIFIER_VALUE.id),
                  covers('specific_snomed_concept_id', qualifier.specific_snomed_concept),
                ])
              ),
              ...attributes.flatMap((attribute) =>
                isSnomedConceptValue(attribute.value)
                  ? [on.and([
                    on('on_no_record.specific_snomed_concept_id', '=', snomedConceptBase(trx, attribute.specific_snomed_concept)),
                    covers('value_snomed_concept_id', attribute.value),
                  ])]
                  : []
              ),
            ]))
          )
          .select('on_no.id'),
      ))
    )

    return excluding.reduce((qb, excl): typeof query =>
      qb.where(
        'patient_records_aggregated.id',
        'not in',
        buildExpression(trx, { patient_id, patient_encounter_id }, excl.finding),
      ), denying_no_more)
  }

  const with_qualifiers: typeof query = qualifiers.reduce((qb, qualifier) => (
    qb.where(
      'patient_records_aggregated.id',
      'in',
      EXPRESSION_BUILDERS.qualifier(trx, {
        patient_id,
        patient_encounter_id,
      }, qualifier)
        .clearSelect()
        .select('patient_record_qualifiers.qualifies_record_id'),
    )
  ), query)

  const with_attributes = attributes.reduce((qb, attribute): typeof query => {
    const attribute_query = EXPRESSION_BUILDERS.attribute(trx, {
      patient_id,
      patient_encounter_id,
    }, attribute)
      .clearSelect()
      .select('patient_record_qualifiers.qualifies_record_id')

    const { value } = attribute
    // attribute() above has refused a number
    assert(typeof value !== 'number')

    if (value.atom === 'event') {
      return qb.where(
        'patient_records_aggregated.id',
        'in',
        attribute_query,
      )
    }

    return qb.where((eb) =>
      eb.or([
        eb('patient_records_aggregated.id', 'in', attribute_query),
        eb.exists(
          trx.selectFrom('snomed_relationship')
            .where('snomed_relationship.active', '=', true)
            .where(
              'snomed_relationship.type_id',
              '=',
              snomedConceptBase(trx, attribute.specific_snomed_concept),
            )
            .where(
              'snomed_relationship.source_id',
              '=',
              eb.ref('patient_records_aggregated.specific_snomed_concept_id'),
            )
            .innerJoin(
              'snomed_concept_active_descendants_realized as dest_descendants',
              (join) =>
                join
                  .onRef('dest_descendants.descendant_id', '=', 'snomed_relationship.destination_id')
                  .on('dest_descendants.ancestor_id', '=', snomedConceptBase(trx, value)),
            ),
        ),
      ])
    )
  }, with_qualifiers)

  return excluding.reduce((qb, excl): typeof query =>
    qb.where(
      'patient_records_aggregated.id',
      'not in',
      buildExpression(trx, {
        patient_id,
        patient_encounter_id,
      }, excl.finding),
    ), with_attributes)
}

export const satisfyingSExpression = deduplicate(
  async function satisfyingSExpression(
    trx: TrxOrDbOrQueryCreator,
    { s_expression, ...patient }: {
      s_expression: string | QueryableSingleNode
    } & PatientIdentifiers,
  ): Promise<SatisfyingResult> {
    const node = isString(s_expression) ? parseWithSchema(s_expression, any_query_single) : s_expression

    if (isAtom(node, 'not')) {
      throw new Error(`Move to evidence ${humanReadableJson(node)}`)
    }
    if (isAtom(node, 'or')) {
      throw new Error(`Move to evidence ${humanReadableJson(node)}`)
    }
    if (isAtom(node, 'and')) {
      throw new Error(`Move to evidence ${humanReadableJson(node)}`)
    }
    if (isAtom(node, 'any2')) {
      throw new Error(`Move to evidence ${humanReadableJson(node)}`)
    }
    const qb = buildExpression(trx, patient, node)
    const rows = await qb.execute()
    return {
      record_ids: rows.map((row) => row.id),
      satisfies: rows.length > 0,
    }
  },
)

function measurement(
  trx: TrxOrDbOrQueryCreator,
  patient: PatientIdentifiers,
  { snomed_concept, units, history }: Lang['measurement'],
) {
  return baseQuery(trx, {
    ...patient,
    root_snomed_concept: {
      atom: 'snomed_concept',
      name: MEASUREMENT_FINDING.name,
      category: MEASUREMENT_FINDING.category,
    },
    history,
  })
    .innerJoin(
      'patient_findings',
      'patient_records_aggregated.id',
      'patient_findings.id',
    )
    .innerJoin(
      'patient_measurements',
      'patient_records_aggregated.id',
      'patient_measurements.id',
    )
    .where(
      'patient_records_aggregated.specific_snomed_concept_id',
      '=',
      snomedConceptBase(trx, snomed_concept),
    )
    .where('patient_measurements.units', '=', units)
}

function evaluation(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, patient_encounter_id, record_id }: PatientIdentifiers,
  {
    root_snomed_concept,
    specific_snomed_concept,
    value_snomed_concept,
    evaluates,
    qualifiers,
    /* attributes */
    history,
  }: Lang['evaluation'],
) {
  return baseQuery(trx, {
    patient_id,
    patient_encounter_id,
    record_id,
    root_snomed_concept,
    specific_snomed_concept,
    value_snomed_concept,
    qualifiers,
    history,
  })
    .innerJoin(
      'patient_evaluations',
      'patient_records_aggregated.id',
      'patient_evaluations.id',
    )
    .$if(!!evaluates, (qb) =>
      qb.where((eb) =>
        eb.or([
          eb(
            'patient_evaluations.evaluates_record_id',
            'in',
            buildExpression(
              trx,
              { patient_id, patient_encounter_id },
              evaluates!.expression,
            ),
          ),
          eb(
            'patient_evaluations.id',
            'in',
            buildExpression(
              trx,
              { patient_id, patient_encounter_id },
              evaluates!.expression,
            )
              .clearSelect()
              .innerJoin(
                'patient_record_relations',
                'patient_records_aggregated.id',
                'patient_record_relations.destination_id',
              )
              .innerJoin(
                'patient_records as relation_records',
                'relation_records.id',
                'patient_record_relations.id',
              )
              .where('relation_records.root_snomed_concept_id', '=', RELATIONSHIP.id)
              .where('relation_records.specific_snomed_concept_id', '=', DUE_TO.id)
              .select('patient_record_relations.source_id'),
          ),
        ])
      ))
}

function finding(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, patient_encounter_id, procedure_id, record_id }: PatientIdentifiers,
  {
    root_snomed_concept,
    value_snomed_concept,
    specific_snomed_concept,
    qualifiers,
    attributes,
    excluding,
    exact,
    existence,
    history,
  }: Lang['finding'],
) {
  return baseQuery(trx, {
    patient_id,
    record_id,
    root_snomed_concept,
    specific_snomed_concept,
    value_snomed_concept,
    qualifiers,
    attributes,
    excluding,
    exact,
    existence,
    patient_encounter_id,
    history,
  })
    .innerJoin(
      'patient_findings',
      'patient_records_aggregated.id',
      'patient_findings.id',
    )
    .$if(
      !!procedure_id,
      (qb) => qb.where('patient_findings.procedure_id', '=', procedure_id!),
    )
}

function attribute(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, patient_encounter_id }: PatientIdentifiers,
  { root_snomed_concept, specific_snomed_concept, value }: Omit<Lang['attribute'], 'value'> & {
    value: Lang['attribute']['value'] | {
      atom: 'event'
      datetime?: never
    }
  },
) {
  assert(
    typeof value !== 'number',
    `${specific_snomed_concept.name} has a number as its value, and attributes with numbers are not queryable`,
  )
  const matches_attr = baseQuery(trx, {
    patient_id,
    patient_encounter_id,
    root_snomed_concept,
    specific_snomed_concept,
    value_snomed_concept: value.atom === 'event' ? undefined : value,
    // TODO revisit this, but I think in practice since these are qualifying an existing record
    // We don't want to exclude historical qualifiers for new records ()
    history: 'ever',
  })
    .innerJoin(
      'patient_record_qualifiers',
      'patient_records_aggregated.id',
      'patient_record_qualifiers.id',
    )

  if (value?.atom !== 'event') {
    return matches_attr
  }

  // Without a datetime we only require that the event attribute exists. Callers
  // wanting to constrain the datetime (the comparator builders below) join
  // patient_events themselves; joining it here too would name the table twice.
  return matches_attr.$if(
    !!value.datetime,
    (qb) =>
      qb
        .innerJoin(
          'patient_events',
          'patient_events.id',
          'patient_record_qualifiers.id',
        )
        .where('patient_events.datetime', '=', new Date(value.datetime!)),
  )
}

// The cutoff datetime that a time_ago duration refers to, evaluated at query
// time. Duration units are singular lowercase ('hour'), which Postgres accepts
// as-is in an interval.
function timeAgoCutoff({ value, units }: EventTimeComparison['duration']) {
  return sql<Date>`now() - ${`${value} ${units}`}::interval`
}

function condition(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, patient_encounter_id, record_id }: PatientIdentifiers,
  node: QueryableSingleNode & { atom: 'condition' },
): SelectQueryBuilder<DB, 'patient_records_aggregated', { id: string }> {
  const certainties = [
    ...CONDITION_DIAGNOSIS_CERTAINTIES.always,
    ...(node.possible ? CONDITION_DIAGNOSIS_CERTAINTIES.when_possible : []),
  ]
  const existence: Existence = node.negative ? 'No' : 'Yes'

  /*
    Only an explicit answer resolves a Yes (see record_resolutions), so a No can stand
    beside a Yes still active. While one is, the condition is active: no No denies it.
  */
  const still_active = node.negative && node.history === 'active'
    ? condition(trx, { patient_id, patient_encounter_id }, { ...node, negative: false, possible: false })
    : null

  return baseQuery(trx, {
    patient_id,
    patient_encounter_id,
    record_id,
    specific_snomed_concept: node.snomed_concept,
    history: node.history,
  })
    .where((eb) =>
      eb.or([
        eb('patient_records_aggregated.root_snomed_concept_id', '=', nameAndCategorySnomedConceptBase(trx, CLINICAL_FINDING)),
        eb.and([
          eb('patient_records_aggregated.root_snomed_concept_id', '=', nameAndCategorySnomedConceptBase(trx, STATUS_ATTRIBUTE)),
          eb('patient_records_aggregated.existence', '=', existence),
        ]),
        eb.and([
          eb('patient_records_aggregated.root_snomed_concept_id', '=', nameAndCategorySnomedConceptBase(trx, DIAGNOSIS)),
          eb('patient_records.value_snomed_concept_id', 'in', nameAndCategorySnomedConceptListBase(trx, certainties)),
        ]),
      ])
    )
    .where('patient_records_aggregated.existence', '=', existence)
    .$if(!!still_active, (qb) => qb.where((eb) => eb.not(eb.exists(still_active!))))
}

export const EXPRESSION_BUILDERS = {
  finding,
  procedure(
    trx,
    { patient_id, patient_encounter_id },
    {
      // root_snomed_concept,
      specific_snomed_concept,
      // value_snomed_concept,
      qualifiers, /* attributes */
      history,
      value,
    },
  ) {
    let qb = baseQuery(trx, {
      patient_id,
      patient_encounter_id,
      // root_snomed_concept,
      specific_snomed_concept,
      qualifiers,
      history,
    })
      .innerJoin(
        'patient_procedures',
        'patient_records_aggregated.id',
        'patient_procedures.id',
      )

    if (isObjectLike(value) && value.atom === 'link') {
      qb = qb.innerJoin(
        'patient_record_links',
        'patient_record_links.id',
        'patient_records_aggregated.id',
      )
        .where(
          'patient_record_links.href',
          '=',
          value.href,
        )
    }
    if (Array.isArray(value)) {
      qb = qb.innerJoin(
        'patient_record_s_expressions',
        'patient_record_s_expressions.id',
        'patient_records_aggregated.id',
      )
        .where(
          'patient_record_s_expressions.s_expression',
          '=',
          inverseSExpressions(value),
        )
    }
    return qb
  },
  evaluation,
  qualifier(
    trx,
    { patient_id, patient_encounter_id },
    { specific_snomed_concept, qualifiers },
  ) {
    return baseQuery(trx, {
      patient_id,
      patient_encounter_id,
      root_snomed_concept: {
        atom: 'snomed_concept',
        name: QUALIFIER_VALUE.name,
        category: QUALIFIER_VALUE.category,
      },
      specific_snomed_concept,
      qualifiers,
      // TODO revisit this, but I think in practice since these are qualifying an existing record
      // We don't want to exclude historical qualifiers for new records ()
      history: 'ever',
    })
      .innerJoin(
        'patient_record_qualifiers',
        'patient_records_aggregated.id',
        'patient_record_qualifiers.id',
      )
  },
  attribute,
  or(trx, { patient_id, patient_encounter_id }, { expressions }) {
    // TODO, the history marker is just to not restrict at this stage
    // These queries feature some clearly redundant components that we might be able to clean up
    return baseQuery(trx, { patient_id, patient_encounter_id, history: 'ever' })
      .where(
        (eb) =>
          eb.or(expressions.map((expression) => (
            assert(expression.atom === 'finding' || expression.atom === 'diagnosis'),
              eb(
                'patient_records_aggregated.id',
                'in',
                buildExpression(
                  trx,
                  { patient_id, patient_encounter_id },
                  expression,
                ),
              )
          ))),
      )
  },
  and(trx, { patient_id, patient_encounter_id }, { expressions }) {
    // TODO, the history marker is just to not restrict at this stage
    // These queries feature some clearly redundant components that we might be able to clean up
    return baseQuery(trx, { patient_id, patient_encounter_id, history: 'ever' })
      .where(
        (eb) =>
          eb.and(expressions.map((expression) => (
            assert(expression.atom === 'finding' || expression.atom === 'diagnosis'),
              eb(
                'patient_records_aggregated.id',
                'in',
                buildExpression(
                  trx,
                  { patient_id, patient_encounter_id },
                  expression,
                ),
              )
          ))),
      )
  },
  diagnosis(trx, patient, diagnosis) {
    return evaluation(trx, patient, diagnosisToEvaluation(diagnosis))
  },
  measurement,
  condition,
  /*
    A medication the patient said they take, from any encounter while still on record: that
    medication or a more specific one (a clinical drug under the generic, say). How they take it,
    what for and the brand do not narrow it.
  */
  taking_medication(trx, { patient_id, patient_encounter_id }, { medication }) {
    return baseQuery(trx, {
      patient_id,
      patient_encounter_id,
      root_snomed_concept: { atom: 'snomed_concept', name: TAKING_MEDICATION.name, category: TAKING_MEDICATION.category },
      specific_snomed_concept: medication.snomed_concept,
      existence: 'Yes',
      history: 'active',
    })
      .innerJoin('patient_medications', 'patient_medications.id', 'patient_records_aggregated.id')
  },
  '>'(trx, patient, node) {
    if (node.type === 'measurement') {
      const { measurement: m, value } = node
      return measurement(trx, patient, m)
        .where((eb) =>
          eb.or([
            eb.and([
              eb('patient_measurements.comparator', '=', '='),
              eb('patient_measurements.value', '>', String(value)),
            ]),
            eb.and([
              eb('patient_measurements.comparator', '=', '>'),
              eb('patient_measurements.value', '>=', String(value)),
            ]),
            eb.and([
              eb('patient_measurements.comparator', '=', '>='),
              eb('patient_measurements.value', '>', String(value)),
            ]),
          ])
        )
    }

    // patient_events.comparator qualifies the stored datetime in time-ago
    // space: ('>=', t) records "the event happened at or before t", i.e. at
    // least that long ago at entry. A duration comparison therefore inverts on
    // datetime — a duration '>' the given time_ago means the event datetime is
    // before the cutoff — and a stored row only matches when its own range
    // guarantees the queried one.
    const cutoff = timeAgoCutoff(node.duration)

    const qb = buildExpression(trx, patient, node.timestamp_of_event.subject)

    const attribute_query = attribute(trx, patient, {
      atom: 'attribute',
      root_snomed_concept: {
        atom: 'snomed_concept' as const,
        name: EVENT.name,
        category: EVENT.category,
      },
      specific_snomed_concept: node.timestamp_of_event.event_snomed_concept,
      value: { atom: 'event' },
    })
      .innerJoin(
        'patient_events',
        'patient_events.id',
        'patient_record_qualifiers.id',
      )
      .clearSelect()
      .where((eb) =>
        eb.or([
          eb.and([
            eb('patient_events.comparator', '=', '='),
            eb('patient_events.datetime', '<', cutoff),
          ]),
          eb.and([
            eb('patient_events.comparator', '=', '>'),
            eb('patient_events.datetime', '<=', cutoff),
          ]),
          eb.and([
            eb('patient_events.comparator', '=', '>='),
            eb('patient_events.datetime', '<', cutoff),
          ]),
        ])
      )
      .select('patient_record_qualifiers.qualifies_record_id')

    return qb.where(
      'patient_records_aggregated.id',
      'in',
      attribute_query,
    )
  },
  '<'(trx, patient, node) {
    if (node.type === 'measurement') {
      const { measurement: m, value } = node
      return measurement(trx, patient, m)
        .where((eb) =>
          eb.or([
            eb.and([
              eb('patient_measurements.comparator', '=', '='),
              eb('patient_measurements.value', '<', String(value)),
            ]),
            eb.and([
              eb('patient_measurements.comparator', '=', '<'),
              eb('patient_measurements.value', '<=', String(value)),
            ]),
            eb.and([
              eb('patient_measurements.comparator', '=', '<='),
              eb('patient_measurements.value', '<', String(value)),
            ]),
          ])
        )
    }

    const cutoff = timeAgoCutoff(node.duration)

    const qb = buildExpression(trx, patient, node.timestamp_of_event.subject)

    const attribute_query = attribute(trx, patient, {
      atom: 'attribute',
      root_snomed_concept: {
        atom: 'snomed_concept' as const,
        name: EVENT.name,
        category: EVENT.category,
      },
      specific_snomed_concept: node.timestamp_of_event.event_snomed_concept,
      value: { atom: 'event' },
    })
      .innerJoin(
        'patient_events',
        'patient_events.id',
        'patient_record_qualifiers.id',
      )
      .clearSelect()
      .where((eb) =>
        eb.or([
          eb.and([
            eb('patient_events.comparator', '=', '='),
            eb('patient_events.datetime', '>', cutoff),
          ]),
          eb.and([
            eb('patient_events.comparator', '=', '<'),
            eb('patient_events.datetime', '>=', cutoff),
          ]),
          eb.and([
            eb('patient_events.comparator', '=', '<='),
            eb('patient_events.datetime', '>', cutoff),
          ]),
        ])
      )
      .select('patient_record_qualifiers.qualifies_record_id')

    return qb.where(
      'patient_records_aggregated.id',
      'in',
      attribute_query,
    )
  },
  '>='(trx, patient, node) {
    if (node.type === 'measurement') {
      const { measurement: m, value } = node
      return measurement(trx, patient, m)
        .where('patient_measurements.comparator', 'in', ['=', '>', '>='])
        .where('patient_measurements.value', '>=', String(value))
    }

    const cutoff = timeAgoCutoff(node.duration)

    const qb = buildExpression(trx, patient, node.timestamp_of_event.subject)

    const attribute_query = attribute(trx, patient, {
      atom: 'attribute',
      root_snomed_concept: {
        atom: 'snomed_concept' as const,
        name: EVENT.name,
        category: EVENT.category,
      },
      specific_snomed_concept: node.timestamp_of_event.event_snomed_concept,
      value: { atom: 'event' },
    })
      .innerJoin(
        'patient_events',
        'patient_events.id',
        'patient_record_qualifiers.id',
      )
      .clearSelect()
      .where('patient_events.comparator', 'in', ['=', '>', '>='])
      .where('patient_events.datetime', '<=', cutoff)
      .select('patient_record_qualifiers.qualifies_record_id')

    return qb.where(
      'patient_records_aggregated.id',
      'in',
      attribute_query,
    )
  },
  '<='(trx, patient, node) {
    if (node.type === 'measurement') {
      const { measurement: m, value } = node
      return measurement(trx, patient, m)
        .where('patient_measurements.comparator', 'in', ['=', '<', '<='])
        .where('patient_measurements.value', '<=', String(value))
    }

    const cutoff = timeAgoCutoff(node.duration)

    const qb = buildExpression(trx, patient, node.timestamp_of_event.subject)

    const attribute_query = attribute(trx, patient, {
      atom: 'attribute',
      root_snomed_concept: {
        atom: 'snomed_concept' as const,
        name: EVENT.name,
        category: EVENT.category,
      },
      specific_snomed_concept: node.timestamp_of_event.event_snomed_concept,
      value: { atom: 'event' },
    })
      .innerJoin(
        'patient_events',
        'patient_events.id',
        'patient_record_qualifiers.id',
      )
      .clearSelect()
      .where('patient_events.comparator', 'in', ['=', '<', '<='])
      .where('patient_events.datetime', '>=', cutoff)
      .select('patient_record_qualifiers.qualifies_record_id')

    return qb.where(
      'patient_records_aggregated.id',
      'in',
      attribute_query,
    )
  },
  '='(trx, patient, node) {
    if (node.type === 'measurement') {
      const { measurement: m, value } = node
      return measurement(trx, patient, m)
        .where('patient_measurements.comparator', '=', '=')
        .where('patient_measurements.value', '=', String(value))
    }

    const cutoff = timeAgoCutoff(node.duration)

    const qb = buildExpression(trx, patient, node.timestamp_of_event.subject)

    const attribute_query = attribute(trx, patient, {
      atom: 'attribute',
      root_snomed_concept: {
        atom: 'snomed_concept' as const,
        name: EVENT.name,
        category: EVENT.category,
      },
      specific_snomed_concept: node.timestamp_of_event.event_snomed_concept,
      value: { atom: 'event' },
    })
      .innerJoin(
        'patient_events',
        'patient_events.id',
        'patient_record_qualifiers.id',
      )
      .clearSelect()
      .where('patient_events.comparator', '=', '=')
      .where('patient_events.datetime', '=', cutoff)
      .select('patient_record_qualifiers.qualifies_record_id')

    return qb.where(
      'patient_records_aggregated.id',
      'in',
      attribute_query,
    )
  },
} satisfies {
  [T in QueryableSingleNode['atom']]: (
    trx: TrxOrDbOrQueryCreator,
    patient: PatientIdentifiers,
    node: QueryableSingleNode & { atom: T },
  ) => SelectQueryBuilder<DB, 'patient_records_aggregated', { id: string }>
}

export function buildExpression(
  trx: TrxOrDbOrQueryCreator,
  patient: PatientIdentifiers,
  s_expression: QueryableSingleNode | string,
): SelectQueryBuilder<DB, 'patient_records_aggregated', { id: string }> {
  const node = typeof s_expression === 'string' ? parseWithSchema(s_expression, any_query_single) : s_expression

  if (!isKeyOf(node.atom, EXPRESSION_BUILDERS)) {
    throw new Error(`${node.atom} is not directly queryable`)
  }

  // deno-lint-ignore ban-types
  const builder = EXPRESSION_BUILDERS[node.atom] as Function
  // deno-lint-ignore no-explicit-any
  return builder(trx, patient, node as any) as SelectQueryBuilder<
    DB,
    'patient_records_aggregated',
    { id: string }
  >
}
