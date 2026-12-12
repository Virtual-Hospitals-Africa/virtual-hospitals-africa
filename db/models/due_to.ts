import { type Expression, type ExpressionBuilder, type QueryCreator, sql } from 'kysely'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { AgeDetermination } from '../../db.d.ts'
import { InsertableFindingBase, Lang } from '../../shared/s_expression_schemas.ts'
import { CLINICAL_FINDING, FINDING_SITE, QUALIFIER_VALUE } from '../../shared/snomed_concepts.ts'
import { TrxOrDbOrQueryCreator } from '../../types.ts'
import { literalBoolean } from '../helpers.ts'
import { snomedConceptBase } from './s_expression.ts'

export type HypotheticalDueToMatch = {
  due_to_id: string
  s_expression: string
}

/*
  The query reads two CTEs of literal rows in place of records: hypothetical_finding, the
  finding itself, and hypothetical_modifiers, its qualifiers and attributes. They are not in DB,
  so the builders below are loosely typed.
*/
// deno-lint-ignore no-explicit-any
type AnyExpressionBuilder = ExpressionBuilder<any, any>
// deno-lint-ignore no-explicit-any
type AnyQueryCreator = QueryCreator<any>
type ConceptId = Expression<string | null>

const NULL_CONCEPT_ID = sql<string | null>`null::bigint`
const NULL_DATETIME = sql<Date | null>`null::timestamptz`
const conceptIdLiteral = (id: string) => sql<string>`${sql.lit(id)}::bigint`

// `descendant` is `ancestor` or one of its active descendants
function descends(eb: AnyExpressionBuilder, { ancestor, descendant }: { ancestor: ConceptId; descendant: ConceptId }) {
  return eb.exists(
    eb.selectFrom('snomed_concept_active_descendants_realized as descends')
      .where('descends.ancestor_id', '=', ancestor)
      .where('descends.descendant_id', '=', descendant)
      .select('descends.descendant_id'),
  )
}

// SNOMED itself defines `source` as having `attribute_type` = (a descendant of) `value`, e.g. Rhinitis has Finding site = Nasal structure
function snomedDefines(
  eb: AnyExpressionBuilder,
  { source, attribute_type, value }: { source: ConceptId; attribute_type: ConceptId; value: ConceptId },
) {
  return eb.exists(
    eb.selectFrom('snomed_relationship as defined')
      .innerJoin('snomed_concept_active_descendants_realized as defined_value', 'defined_value.descendant_id', 'defined.destination_id')
      .where('defined.active', '=', true)
      .where('defined.source_id', '=', source)
      .where('defined.type_id', '=', attribute_type)
      .where('defined_value.ancestor_id', '=', value)
      .select('defined.source_id'),
  )
}

// The due_to is positive and applies at the patient's age. Its history is not consulted: a hypothetical finding is this encounter's, which satisfies any.
function applies(eb: AnyExpressionBuilder, patient_age_determination: AgeDetermination) {
  return eb.and([
    eb('due_to.negative', '=', false),
    eb('due_to.age_determinations', '@>', sql<AgeDetermination[]>`ARRAY[${patient_age_determination}]::age_determination[]`),
  ])
}

/*
  Every due_to_qualifiers row of the due_to is met, either by one of the finding's qualifiers or
  attributes, or by an attribute SNOMED defines for the finding's concept. A row with no root or
  no value leaves that part unconstrained.
*/
function qualifiersMet(eb: AnyExpressionBuilder) {
  return eb.not(eb.exists(
    eb.selectFrom('due_to_qualifiers as required')
      .whereRef('required.due_to_id', '=', 'due_to.id')
      .where((eb) =>
        eb.not(eb.or([
          eb.exists(
            eb.selectFrom('hypothetical_modifiers as modifier')
              .where((eb) =>
                eb.and([
                  descends(eb, { ancestor: eb.ref('required.specific_snomed_concept_id'), descendant: eb.ref('modifier.specific_snomed_concept_id') }),
                  eb.or([
                    eb('required.root_snomed_concept_id', 'is', null),
                    eb('modifier.root_snomed_concept_id', '=', eb.ref('required.root_snomed_concept_id')),
                  ]),
                  eb.or([
                    eb('required.value_snomed_concept_id', 'is', null),
                    descends(eb, { ancestor: eb.ref('required.value_snomed_concept_id'), descendant: eb.ref('modifier.value_snomed_concept_id') }),
                  ]),
                ])
              )
              .select('modifier.specific_snomed_concept_id'),
          ),
          eb.and([
            eb('required.value_snomed_concept_id', 'is not', null),
            snomedDefines(eb, {
              source: eb.ref('finding.specific_snomed_concept_id'),
              attribute_type: eb.ref('required.specific_snomed_concept_id'),
              value: eb.ref('required.value_snomed_concept_id'),
            }),
          ]),
        ]))
      )
      .select('required.id'),
  ))
}

function modifierRows(qb: AnyQueryCreator, trx: TrxOrDbOrQueryCreator, finding: InsertableFindingBase) {
  const rows = [
    ...finding.qualifiers.map((qualifier) =>
      qb.selectNoFrom([
        conceptIdLiteral(QUALIFIER_VALUE.id).as('root_snomed_concept_id'),
        snomedConceptBase(trx, qualifier.specific_snomed_concept).as('specific_snomed_concept_id'),
        NULL_CONCEPT_ID.as('value_snomed_concept_id'),
        NULL_DATETIME.as('datetime'),
      ])
    ),
    ...finding.attributes.map((attribute: Lang['attribute']) =>
      qb.selectNoFrom([
        snomedConceptBase(trx, attribute.root_snomed_concept).as('root_snomed_concept_id'),
        snomedConceptBase(trx, attribute.specific_snomed_concept).as('specific_snomed_concept_id'),
        attribute.value.atom === 'event'
          ? NULL_CONCEPT_ID.as('value_snomed_concept_id')
          : snomedConceptBase(trx, attribute.value).as('value_snomed_concept_id'),
        attribute.value.atom === 'event' ? sql<Date>`${attribute.value.datetime}::timestamptz`.as('datetime') : NULL_DATETIME.as('datetime'),
      ])
    ),
  ]
  if (!rows.length) {
    return qb.selectNoFrom([
      NULL_CONCEPT_ID.as('root_snomed_concept_id'),
      NULL_CONCEPT_ID.as('specific_snomed_concept_id'),
      NULL_CONCEPT_ID.as('value_snomed_concept_id'),
      NULL_DATETIME.as('datetime'),
    ]).where(literalBoolean(false))
  }
  return rows.reduce((all, row) => all.unionAll(row))
}

export const due_to = {
  /*
    Which due_tos a positive finding that has not been recorded would satisfy, for any patient of
    the given age determination. Only the due_to tables and SNOMED are read: together they hold
    the whole of each due_to (see 31_rules.ts), so no s_expression is parsed.
  */
  forHypotheticalPositiveFinding(
    trx: TrxOrDbOrQueryCreator,
    { patient_age_determination, finding }: {
      patient_age_determination: AgeDetermination
      finding: InsertableFindingBase & { existence: 'Yes' }
    },
  ): Promise<HypotheticalDueToMatch[]> {
    assertEquals(finding.existence, 'Yes')

    return (trx as AnyQueryCreator)
      .with('hypothetical_finding', (qb) =>
        qb.selectNoFrom([
          snomedConceptBase(trx, finding.root_snomed_concept).as('root_snomed_concept_id'),
          snomedConceptBase(trx, finding.specific_snomed_concept).as('specific_snomed_concept_id'),
          (finding.value_snomed_concept ? snomedConceptBase(trx, finding.value_snomed_concept) : NULL_CONCEPT_ID).as('value_snomed_concept_id'),
        ]))
      .with('hypothetical_modifiers', (qb) => modifierRows(qb, trx, finding))
      .with('matching_due_tos', (qb) => {
        const by_findings = qb.selectFrom('hypothetical_finding as finding')
          .innerJoin('snomed_concept_active_descendants_realized as finding_ancestors', 'finding_ancestors.descendant_id', 'finding.specific_snomed_concept_id')
          .innerJoin('due_to_findings', 'due_to_findings.specific_snomed_concept_id', 'finding_ancestors.ancestor_id')
          .innerJoin('due_to', 'due_to.id', 'due_to_findings.id')
          .where((eb) => applies(eb, patient_age_determination))
          .whereRef('due_to_findings.root_snomed_concept_id', '=', 'finding.root_snomed_concept_id')
          .where((eb) =>
            eb.or([
              eb('due_to_findings.value_snomed_concept_id', 'is', null),
              descends(eb, { ancestor: eb.ref('due_to_findings.value_snomed_concept_id'), descendant: eb.ref('finding.value_snomed_concept_id') }),
            ])
          )
          .where((eb) =>
            eb.or([
              eb('due_to_findings.is_somehow_qualified', '=', false),
              eb.and([
                qualifiersMet(eb),
                eb.or([
                  eb('due_to_findings.excluding_specific_snomed_concept_id', 'is', null),
                  eb.not(eb.and([
                    eb.or([
                      eb('due_to_findings.excluding_root_snomed_concept_id', 'is', null),
                      eb('due_to_findings.excluding_root_snomed_concept_id', '=', eb.ref('finding.root_snomed_concept_id')),
                    ]),
                    descends(eb, {
                      ancestor: eb.ref('due_to_findings.excluding_specific_snomed_concept_id'),
                      descendant: eb.ref('finding.specific_snomed_concept_id'),
                    }),
                  ])),
                ]),
              ]),
            ])
          )
          .select(['due_to.id as due_to_id', 'due_to.s_expression'])

        // A positive (condition X), (active …) or (history …) is met by a clinical finding of X
        const by_conditions = qb.selectFrom('hypothetical_finding as finding')
          .innerJoin('snomed_concept_active_descendants_realized as finding_ancestors', 'finding_ancestors.descendant_id', 'finding.specific_snomed_concept_id')
          .innerJoin('due_to_conditions', 'due_to_conditions.specific_snomed_concept_id', 'finding_ancestors.ancestor_id')
          .innerJoin('due_to', 'due_to.id', 'due_to_conditions.id')
          .where((eb) => applies(eb, patient_age_determination))
          .where('finding.root_snomed_concept_id', '=', conceptIdLiteral(CLINICAL_FINDING.id))
          .select(['due_to.id as due_to_id', 'due_to.s_expression'])

        // A clinical finding at the site, recorded on the finding or defined by SNOMED for its concept
        const by_finding_sites = qb.selectFrom('hypothetical_finding as finding')
          .innerJoin('due_to_finding_sites', (join) => join.onTrue())
          .innerJoin('due_to', 'due_to.id', 'due_to_finding_sites.id')
          .where((eb) => applies(eb, patient_age_determination))
          .where('finding.root_snomed_concept_id', '=', conceptIdLiteral(CLINICAL_FINDING.id))
          // The other branches join on the finding's concept, so one SNOMED does not know matches nothing. This one must say so.
          .where('finding.specific_snomed_concept_id', 'is not', null)
          .where((eb) =>
            eb.or([
              eb.exists(
                eb.selectFrom('hypothetical_modifiers as modifier')
                  .where('modifier.specific_snomed_concept_id', '=', conceptIdLiteral(FINDING_SITE.id))
                  .where((eb) =>
                    descends(eb, { ancestor: eb.ref('due_to_finding_sites.value_snomed_concept_id'), descendant: eb.ref('modifier.value_snomed_concept_id') })
                  )
                  .select('modifier.specific_snomed_concept_id'),
              ),
              snomedDefines(eb, {
                source: eb.ref('finding.specific_snomed_concept_id'),
                attribute_type: conceptIdLiteral(FINDING_SITE.id),
                value: eb.ref('due_to_finding_sites.value_snomed_concept_id'),
              }),
            ])
          )
          .select(['due_to.id as due_to_id', 'due_to.s_expression'])

        /*
          The finding is the subject, with the subject's qualifiers and attributes, and carries an
          event in the compared range. patient_events.comparator semantics do not apply: a
          hypothetical event is at an exact datetime. In time-ago space a duration greater than
          the given one means the event is before now() - duration.
        */
        const by_event_time_comparisons = qb.selectFrom('hypothetical_finding as finding')
          .innerJoin('snomed_concept_active_descendants_realized as finding_ancestors', 'finding_ancestors.descendant_id', 'finding.specific_snomed_concept_id')
          .innerJoin(
            'due_to_event_time_comparisons as comparison',
            'comparison.specific_snomed_concept_id',
            'finding_ancestors.ancestor_id',
          )
          .innerJoin('due_to', 'due_to.id', 'comparison.id')
          .where((eb) => applies(eb, patient_age_determination))
          // A condition subject has no root, and is met by a clinical finding
          .where((eb) =>
            eb(
              eb.fn.coalesce('comparison.root_snomed_concept_id', conceptIdLiteral(CLINICAL_FINDING.id)),
              '=',
              eb.ref('finding.root_snomed_concept_id'),
            )
          )
          .where((eb) => qualifiersMet(eb))
          .where((eb) =>
            eb.exists(
              eb.selectFrom('hypothetical_modifiers as event')
                .where('event.datetime', 'is not', null)
                .where((eb) =>
                  eb.and([
                    descends(eb, { ancestor: eb.ref('comparison.event_snomed_concept_id'), descendant: eb.ref('event.specific_snomed_concept_id') }),
                    sql<boolean>`CASE comparison.comparator
                      WHEN '>' THEN event.datetime < now() - comparison.duration
                      WHEN '>=' THEN event.datetime <= now() - comparison.duration
                      WHEN '<' THEN event.datetime > now() - comparison.duration
                      WHEN '<=' THEN event.datetime >= now() - comparison.duration
                      ELSE event.datetime = now() - comparison.duration
                    END`,
                  ])
                )
                .select('event.specific_snomed_concept_id'),
            )
          )
          .select(['due_to.id as due_to_id', 'due_to.s_expression'])

        return by_findings
          .unionAll(by_conditions)
          .unionAll(by_finding_sites)
          .unionAll(by_event_time_comparisons)
      })
      .selectFrom('matching_due_tos')
      .select(['matching_due_tos.due_to_id', 'matching_due_tos.s_expression'])
      .distinct()
      .execute()
  },
}
