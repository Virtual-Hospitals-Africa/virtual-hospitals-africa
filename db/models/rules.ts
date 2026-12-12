import { sql } from 'kysely'
import { AgeDetermination, TrxOrDbOrQueryCreator } from '../../types.ts'
import { asText, jsonBuildObject, literalString } from '../helpers.ts'
import { base, identity } from './_base.ts'
import { assert } from 'std/assert/assert.ts'

export type RuleType = 'task' | 'system_priority_evaluation' | 'system_diagnosis_rule'

export type RuleSearchTerms =
  & {
    patient_age_determination: AgeDetermination
    type?: RuleType | RuleType[]
  }
  & (
    // Rules linked to due_tos that inserted records have been tagged as satisfying
    | { patient_record_ids: string[]; due_to_ids?: never; rule_ids?: never }
    // Rules linked to these due_tos directly, for a record that has not been inserted
    | { due_to_ids: string[]; patient_record_ids?: never; rule_ids?: never }
    // These rules, as when re-running the rules behind what the system did
    | { rule_ids: string[]; patient_record_ids?: never; due_to_ids?: never }
  )

// The rules that apply at the patient's age, each with what it would do. rules_with_evidence adds the patient's evidence for each.
export const rules = base({
  top_level_table: 'rules',
  baseQuery(trx: TrxOrDbOrQueryCreator, {
    patient_age_determination,
    patient_record_ids,
    due_to_ids,
    rule_ids,
    type,
  }: RuleSearchTerms) {
    const age_filter = sql<AgeDetermination[]>`ARRAY[${patient_age_determination}]::age_determination[]`

    const matching_rules_query = rule_ids
      ? (assert(rule_ids.length),
        trx
          .selectFrom('rules')
          .where('rules.id', 'in', rule_ids)
          .where('rules.age_determinations', '@>', age_filter)
          .select('rules.id'))
      : patient_record_ids
      ? (assert(patient_record_ids.length),
        trx
          .selectFrom('patient_record_satisfying_due_tos')
          .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_record_satisfying_due_tos.patient_record_id')
          .where('patient_records_still_valid.id', 'in', patient_record_ids)
          .innerJoin('rule_due_to', 'rule_due_to.due_to_id', 'patient_record_satisfying_due_tos.due_to_id')
          .innerJoin('rules', 'rules.id', 'rule_due_to.rule_id')
          .where('rules.age_determinations', '@>', age_filter)
          .select('rules.id')
          .distinct())
      : (assert(due_to_ids.length),
        trx
          .selectFrom('rule_due_to')
          .where('rule_due_to.due_to_id', 'in', due_to_ids)
          .innerJoin('rules', 'rules.id', 'rule_due_to.rule_id')
          .where('rules.age_determinations', '@>', age_filter)
          .select('rules.id')
          .distinct())

    return trx.with('matching_rules', () => matching_rules_query)
      .selectFrom('matching_rules')
      .innerJoin('rules', 'matching_rules.id', 'rules.id')
      .selectAll('rules')
      .leftJoin('tasks', 'matching_rules.id', 'tasks.id')
      .leftJoin('system_priority_evaluations', 'matching_rules.id', 'system_priority_evaluations.id')
      .leftJoin('system_diagnosis_rules', 'matching_rules.id', 'system_diagnosis_rules.id')
      .leftJoin(
        'snomed_inferred_canonical_name_and_category as diagnosis_snomed_concept',
        'system_diagnosis_rules.snomed_concept_id',
        'diagnosis_snomed_concept.id',
      )
      .select((eb) =>
        eb.case()
          .when('tasks.id', 'is not', null)
          .then(jsonBuildObject({
            type: literalString('task' as const),
          }))
          .when('system_priority_evaluations.id', 'is not', null)
          .then(jsonBuildObject({
            type: literalString('system_priority_evaluation' as const),
            priority: eb.ref('system_priority_evaluations.priority').$notNull(),
          }))
          .when('system_diagnosis_rules.id', 'is not', null)
          .then(jsonBuildObject({
            type: literalString('system_diagnosis_rule' as const),
            snomed_concept: jsonBuildObject({
              id: asText(eb, 'system_diagnosis_rules.snomed_concept_id').$notNull(),
              name: eb.ref('diagnosis_snomed_concept.name').$notNull(),
              category: eb.ref('diagnosis_snomed_concept.category').$notNull(),
            }),
            certainty: eb.ref('system_diagnosis_rules.certainty').$notNull(),
          }))
          .end().$notNull().as('rule_effect')
      )
      .$if(!!type, (qb) => {
        const types = Array.isArray(type) ? type : [type!]
        assert(types.length)
        return qb.where((eb) =>
          eb.or(
            types.map((type) => eb(sql`${sql.table(`${type}s`)}.id`, 'is not', null)),
          )
        )
      })
  },

  formatResult: identity,
})
