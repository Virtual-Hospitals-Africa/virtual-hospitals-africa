import { sql } from 'kysely'
import { AgeDetermination, ApplicableRule, ApplicableRuleEffect, NewRecordsToConsiderWithSatisfyingDueToIds, TrxOrDbOrQueryCreator } from '../../types.ts'
import { asText, jsonBuildObject, literalString } from '../helpers.ts'

import { EventTimeComparison, Lang, QueryableEvidenceNode } from '../../shared/s_expression_schemas.ts'
import uniq from '../../util/uniq.ts'
import { uniqBy } from '../../util/uniqBy.ts'
import { allEvidenceToLookFor, EvidenceNode, s_expression_evidence } from './s_expression_evidence.ts'
import compactMap from '../../util/compactMap.ts'
import { base, identity } from './_base.ts'
import { jsonArrayFrom } from '../helpers.ts'
import { arrayIsEmpty } from '../../util/arraySize.ts'
import { assert } from 'std/assert/assert.ts'

import { activeConditionAsOr } from '../../shared/s_expression_active_condition_as_or.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { diagnosisToEvaluation } from '../../shared/diagnosis.ts'
import { getRuleByDescription } from '../../shared/rules.ts'
import type { HypotheticalDueToMatch } from './due_to.ts'
import { CLINICAL_FINDING, NO_QUALIFIER, STATUS_ATTRIBUTE } from '../../shared/snomed_concepts.ts'
import { WARNING_SIGNS } from '../../shared/warning_signs.ts'
import { COMMON_SYMPTOMS } from '../../shared/common_symptoms.ts'
import { parseSExpressionAsInsertableFinding } from '../../shared/parseSExpressionAsInsertableFinding.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'

type RuleType = 'task' | 'system_priority_evaluation' | 'system_diagnosis_rule'

// Stands in for the id of a record that has not been inserted when evaluating rules for it
export const HYPOTHETICAL_RECORD_ID = 'hypothetical'

type RuleSearchTerms =
  & {
    patient_id: string
    patient_encounter_id: string
    patient_age_determination: AgeDetermination
    type?: RuleType | RuleType[]
  }
  & (
    // Rules linked to due_tos that inserted records have been tagged as satisfying
    | { patient_record_ids: string[]; due_to_ids?: never }
    // Rules linked to these due_tos directly, for a record that has not been inserted
    | { due_to_ids: string[]; patient_record_ids?: never }
  )

export const rules = base({
  top_level_table: 'rules',
  baseQuery(trx: TrxOrDbOrQueryCreator, {
    patient_id,
    patient_encounter_id,
    patient_age_determination,
    patient_record_ids,
    due_to_ids,
    type,
  }: RuleSearchTerms) {
    const age_filter = sql<AgeDetermination[]>`ARRAY[${patient_age_determination}]::age_determination[]`

    const matching_rules_query = patient_record_ids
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
      .select((eb) => [
        jsonArrayFrom(
          eb.selectFrom('patient_record_satisfying_due_tos')
            .innerJoin('due_to', 'patient_record_satisfying_due_tos.due_to_id', 'due_to.id')
            .innerJoin('rule_due_to', 'rule_due_to.due_to_id', 'due_to.id')
            .where('rule_due_to.rule_id', '=', eb.ref('rules.id'))
            .innerJoin('patient_records_aggregated', 'patient_record_satisfying_due_tos.patient_record_id', 'patient_records_aggregated.id')
            .where('patient_records_aggregated.patient_id', '=', patient_id)
            .where((eb2) =>
              eb2.or([
                eb2('history', '=', true),
                eb2('patient_records_aggregated.patient_encounter_id', '=', patient_encounter_id),
              ])
            )
            .distinct()
            .select([
              'patient_record_id',
              's_expression',
              'always_applies_if_present',
              'history',
            ]),
        )
          .as('evidence'),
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
          .end().$notNull().as('rule_effect'),
      ])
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

  async getApplicableBasedOnNewRecords(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, patient_encounter_id, patient_age_determination, /*procedure_id, */ records }: NewRecordsToConsiderWithSatisfyingDueToIds,
    type?: RuleType,
  ): Promise<string | ApplicableRule[]> {
    const positive_records: string[] = compactMap(records, (r) => {
      if (r.existence === 'Yes') return r.id
    })
    const negative_records: string[] = compactMap(records, (r) => {
      if (r.existence === 'No') return r.id
    })
    const due_tos_awaiting_a_no = await dueToIdsAskingForNo(trx, negative_records)

    if (arrayIsEmpty(positive_records) && arrayIsEmpty(due_tos_awaiting_a_no)) return 'Skipped: no positive findings'

    const search = { patient_id, patient_encounter_id, patient_age_determination, type }
    const [by_positive_records, by_negative_records] = await Promise.all([
      arrayIsEmpty(positive_records) ? [] : rules.findAll(trx, { ...search, patient_record_ids: positive_records }),
      arrayIsEmpty(due_tos_awaiting_a_no) ? [] : rules.findAll(trx, { ...search, due_to_ids: due_tos_awaiting_a_no }),
    ])
    const rules_matching_some_record = uniqBy([...by_positive_records, ...by_negative_records], 'id')

    return applicableRules(await withNegativeEvidence(trx, { patient_id, patient_encounter_id }, rules_matching_some_record))
  },

  /*
    Which rules would apply if a record satisfying `matched_due_tos` were inserted now.
    The patient's real evidence is read from patient_record_satisfying_due_tos as usual;
    the hypothetical record's evidence is added in memory under HYPOTHETICAL_RECORD_ID,
    so and/any2 rules combine it with what is already recorded. Nothing is written.
  */
  async getApplicableForHypotheticalRecord(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, patient_encounter_id, patient_age_determination, matched_due_tos, type }: {
      patient_id: string
      patient_encounter_id: string
      patient_age_determination: AgeDetermination
      matched_due_tos: HypotheticalDueToMatch[]
      type?: RuleType | RuleType[]
    },
  ): Promise<ApplicableRule[]> {
    if (arrayIsEmpty(matched_due_tos)) return []

    const matched_by_due_to_id = new Map(matched_due_tos.map((match) => [match.due_to_id, match]))

    const rules_matching = await rules.findAll(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      due_to_ids: [...matched_by_due_to_id.keys()],
      type,
    })
    if (arrayIsEmpty(rules_matching)) return []

    const rule_due_tos = await trx.selectFrom('rule_due_to')
      .where('rule_due_to.rule_id', 'in', rules_matching.map((rule) => rule.id))
      .where('rule_due_to.due_to_id', 'in', [...matched_by_due_to_id.keys()])
      .select(['rule_due_to.rule_id', 'rule_due_to.due_to_id', 'rule_due_to.always_applies_if_present'])
      .execute()

    const with_negative_evidence = await withNegativeEvidence(
      trx,
      { patient_id, patient_encounter_id },
      rules_matching,
      new Set(matched_due_tos.map((match) => match.s_expression)),
    )

    return applicableRules(with_negative_evidence.map((rule) => ({
      ...rule,
      evidence: [
        ...rule.evidence,
        ...compactMap(rule_due_tos, ({ rule_id, due_to_id, always_applies_if_present }) => {
          if (rule_id !== rule.id) return
          const matched = matched_by_due_to_id.get(due_to_id)
          assert(matched)
          return {
            patient_record_id: HYPOTHETICAL_RECORD_ID,
            s_expression: matched.s_expression,
            history: matched.history,
            always_applies_if_present,
          }
        }),
      ],
    })))
  },
})

type Evidence = {
  patient_record_id: string
  always_applies_if_present: boolean
  history: boolean
  s_expression: string
}[]

/*
  Negative records are deliberately not tagged with due_tos when inserted (see
  patient_findings.insertManyNegative), so a rule requiring (no X) is handled here instead.

  Which due_tos ask for a No to the concept of one of these records. This only decides which
  rules to look at: withNegativeEvidence then checks qualifiers and attributes. A self-reported
  status of No from brief history, such as "Pregnancy: No", is looked at for the clinical finding
  of the same concept.
*/
async function dueToIdsAskingForNo(trx: TrxOrDbOrQueryCreator, negative_record_ids: string[]): Promise<string[]> {
  if (arrayIsEmpty(negative_record_ids)) return []
  const rows = await trx.selectFrom('patient_records')
    .innerJoin('due_to_findings', (join) =>
      join
        .onRef('due_to_findings.specific_snomed_concept_id', '=', 'patient_records.specific_snomed_concept_id')
        .on((eb) =>
          eb.or([
            eb('due_to_findings.root_snomed_concept_id', '=', eb.ref('patient_records.root_snomed_concept_id')),
            eb.and([
              eb('patient_records.root_snomed_concept_id', '=', STATUS_ATTRIBUTE.id),
              eb('due_to_findings.root_snomed_concept_id', '=', CLINICAL_FINDING.id),
            ]),
          ])
        ))
    .where('patient_records.id', 'in', negative_record_ids)
    .where('due_to_findings.value_snomed_concept_id', '=', NO_QUALIFIER.id)
    .select('due_to_findings.id')
    .distinct()
    .execute()
  return rows.map(({ id }) => id)
}

// A (no X) clause of a rule
type NoClause = {
  s_expression: string
  node: Lang['finding']
}

/*
  The rule's own (no X) clauses, the findings it needs recorded as absent. It does not follow a
  clause into a diagnosis or another rule, so a No needed there is not collected here.
*/
function noClausesOfRule(rule: { description: string }): NoClause[] {
  const no_clauses: NoClause[] = []
  for (const node of allEvidenceToLookFor(getRuleByDescription(rule.description).due_to)) {
    if (node.atom !== 'finding' || node.existence !== 'No') continue
    no_clauses.push({ s_expression: inverseSExpression(node), node })
  }
  return no_clauses
}

/*
  The finding a (no X) clause asks about, as a Yes, used to look for a Yes that contradicts the No.
  The value is cleared and nothing else about the finding changes.
*/
function asYes(node: Lang['finding']): Lang['finding'] {
  return { ...node, existence: 'Yes', value_snomed_concept: null }
}

// A (no X) clause with what this encounter has on record for it
type EvaluatedNoClause = NoClause & {
  no_record_ids: string[]
  answered_yes: boolean
}

/*
  Looks up, for each clause, the No records answering it and whether a Yes for the same thing
  is on record in this encounter or is the hypothetical record being considered. The match is
  s_expression_evidence's: exact on the concept, so a No to a narrower concept says nothing of
  the broader one. An unanswered question has no No records, and neither has one answered only
  by leaving a sign unticked on the warning signs page.
*/
async function evaluateNoClauses(
  trx: TrxOrDbOrQueryCreator,
  patient: { patient_id: string; patient_encounter_id: string },
  no_clauses: NoClause[],
  hypothetical_s_expressions: Set<string>,
): Promise<EvaluatedNoClause[]> {
  const clauses = no_clauses.map((clause) => {
    const no_nodes = [clause.node, ...asSelfReportedStatus(clause.node)]
    return { ...clause, no_nodes, yes_nodes: no_nodes.map(asYes) }
  })
  const results = await s_expression_evidence.evaluateMultiple(
    trx,
    patient,
    clauses.flatMap(({ no_nodes, yes_nodes }) => [...no_nodes, ...yes_nodes]),
  )
  const recordsSatisfying = (nodes: Lang['finding'][]) =>
    nodes.flatMap((node) => {
      const result = results.get(node)
      return result?.satisfies ? result.contributing_records : []
    })
  const unticked = await recordsOfSignsLeftUnticked(trx, clauses.flatMap(({ no_nodes }) => recordsSatisfying(no_nodes)))

  return clauses.map(({ no_nodes, yes_nodes, ...clause }) => {
    const yes_on_record = yes_nodes.some((node) => !!results.get(node)?.satisfies)
    const yes_being_considered = yes_nodes.some((node) => hypothetical_s_expressions.has(inverseSExpression(node)))
    return {
      ...clause,
      no_record_ids: recordsSatisfying(no_nodes).filter((id) => !unticked.has(id)),
      answered_yes: yes_on_record || yes_being_considered,
    }
  })
}

/*
  Brief history records a condition such as pregnancy or diabetes as the patient's self-reported
  status, (finding Status <condition> No), not as a clinical finding. As active_condition does
  for a Yes, a No to the clinical finding is also answered by that status. Only a clause naming
  the condition alone is, as a status carries no qualifiers or attributes to compare.
*/
function asSelfReportedStatus(node: Lang['finding']): Lang['finding'][] {
  const names_the_condition_alone = node.root_snomed_concept?.name === CLINICAL_FINDING.name &&
    arrayIsEmpty(node.qualifiers) && arrayIsEmpty(node.attributes) && arrayIsEmpty(node.excluding ?? [])
  if (!names_the_condition_alone) return []
  return [{
    ...node,
    root_snomed_concept: { atom: 'snomed_concept', name: STATUS_ATTRIBUTE.name, category: STATUS_ATTRIBUTE.category },
  }]
}

/*
  The warning signs page records every sign it lists that the health worker leaves unticked as
  No (insertUncheckedSignsAsAbsent in triage/warning_signs.tsx). Until a clinician has said which
  of those may stand for a No that was asked and answered, none of them answers a (no X) clause,
  because a wrong No can make a patient look safer than they are.

  Such a record is recognized by having been recorded under the warning signs step for a concept
  the page lists, for any age. A "None of the above" given in that page's follow ups for one of
  those concepts can't be told apart from it, so it is set aside too.
*/
const WARNING_SIGNS_STEP = WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs

const CONCEPTS_THE_WARNING_SIGNS_PAGE_LISTS: string[] = uniq(
  [...WARNING_SIGNS.adult, ...WARNING_SIGNS['older child'], ...WARNING_SIGNS['younger child'], ...COMMON_SYMPTOMS]
    .map((sign) => parseSExpressionAsInsertableFinding(sign.clinical_finding_s_expression).specific_snomed_concept.name),
)

async function recordsOfSignsLeftUnticked(trx: TrxOrDbOrQueryCreator, record_ids: string[]): Promise<Set<string>> {
  if (arrayIsEmpty(record_ids)) return new Set()
  const rows = await trx.selectFrom('patient_findings')
    .innerJoin('patient_records as finding_records', 'finding_records.id', 'patient_findings.id')
    .innerJoin('patient_records as procedure_records', 'procedure_records.id', 'patient_findings.procedure_id')
    .innerJoin('snomed_inferred_canonical_name_and_category as concept', 'concept.id', 'finding_records.specific_snomed_concept_id')
    .where('patient_findings.id', 'in', uniq(record_ids))
    .where('procedure_records.specific_snomed_concept_id', '=', WARNING_SIGNS_STEP.id)
    .where('concept.name', 'in', CONCEPTS_THE_WARNING_SIGNS_PAGE_LISTS)
    .select('patient_findings.id')
    .execute()
  return new Set(rows.map(({ id }) => id))
}

// A No is set aside when the same thing was also answered Yes
function withoutClausesContradictedByAYes(clauses: EvaluatedNoClause[]): EvaluatedNoClause[] {
  return clauses.filter((clause) => !clause.answered_yes)
}

/*
  The No records answering each clause, by the clause's s_expression. Clauses that no No answers
  are left out.
*/
function noRecordsByClause(clauses: EvaluatedNoClause[]): Map<string, string[]> {
  const no_records = new Map<string, string[]>()
  for (const clause of clauses) {
    if (arrayIsEmpty(clause.no_record_ids)) continue
    no_records.set(clause.s_expression, clause.no_record_ids)
  }
  return no_records
}

/*
  Adds to each rule's evidence the No records answering its (no X) clauses.
  An unanswered question is not a No, so it adds nothing.
*/
async function withNegativeEvidence<Rule extends { id: string; description: string; evidence: Evidence }>(
  trx: TrxOrDbOrQueryCreator,
  patient: { patient_id: string; patient_encounter_id: string },
  rules_with_evidence: Rule[],
  hypothetical_s_expressions: Set<string> = new Set(),
): Promise<Rule[]> {
  const no_clauses_by_rule_id = new Map(rules_with_evidence.map((rule) => [rule.id, noClausesOfRule(rule)]))
  const no_clauses = uniqBy([...no_clauses_by_rule_id.values()].flat(), 's_expression')
  if (arrayIsEmpty(no_clauses)) return rules_with_evidence

  const evaluated_clauses = await evaluateNoClauses(trx, patient, no_clauses, hypothetical_s_expressions)
  const no_records = noRecordsByClause(withoutClausesContradictedByAYes(evaluated_clauses))

  return rules_with_evidence.map((rule) => {
    const no_evidence = (no_clauses_by_rule_id.get(rule.id) ?? []).flatMap(({ s_expression }) =>
      (no_records.get(s_expression) ?? []).map((patient_record_id) => ({
        patient_record_id,
        s_expression,
        history: false,
        always_applies_if_present: false,
      }))
    )
    return { ...rule, evidence: [...rule.evidence, ...no_evidence] }
  })
}

function applicableRules<
  Rule extends { id: string; description: string; evidence: Evidence; rule_effect: ApplicableRuleEffect },
>(
  rules_with_evidence: Rule[],
): ApplicableRule[] {
  const parsed_rules = rules_with_evidence.map((rule) => ({
    ...rule,
    ...getRuleByDescription(rule.description),
    // TODO The uniq could be removed probably if upstream we enforce uniqueness
    matching_finding_ids: uniq(rule.evidence.map((record) => record.patient_record_id)),
    certainly_applies: rule.evidence.some((record) => record.always_applies_if_present),
  }))

  return compactMap(parsed_rules, (rule) => {
    const result = evaluateEvidence(rule.due_to, rule.evidence)
    return result.satisfies && {
      ...rule,
      matching_finding_ids: result.contributing_records,
    }
  })
}

type Result =
  | { satisfies: true; contributing_records: string[] }
  | { satisfies: false }

export function evaluateEvidence(due_to: QueryableEvidenceNode, evidence: Evidence): Result {
  switch (due_to.atom) {
    case 'or': {
      const contributing_records: string[] = []
      let any_true = false
      for (const expr of due_to.expressions) {
        const result = evaluateEvidence(expr, evidence)
        if (result.satisfies) {
          any_true = true
          contributing_records.push(...result.contributing_records)
        }
      }
      if (any_true) return { satisfies: true, contributing_records }
      return { satisfies: false }
    }

    case 'and': {
      const contributing_records: string[] = []
      for (const expr of due_to.expressions) {
        const result = evaluateEvidence(expr, evidence)
        if (!result.satisfies) return { satisfies: false }
        contributing_records.push(...result.contributing_records)
      }
      return { satisfies: true, contributing_records }
    }

    case 'any2': {
      const contributing_records: string[] = []
      let true_count = 0
      for (const expr of due_to.expressions) {
        const result = evaluateEvidence(expr, evidence)
        if (result.satisfies) {
          true_count++
          contributing_records.push(...result.contributing_records)
        }
      }
      if (true_count >= 2) return { satisfies: true, contributing_records }
      return { satisfies: false }
    }

    case 'finding':
    case 'evaluation':
      return evaluateSingle(due_to, evidence)

    case 'diagnosis':
      return evaluateSingle(diagnosisToEvaluation(due_to), evidence)

    case 'active_condition':
      return evaluateEvidence(activeConditionAsOr(due_to), evidence)

    case '<':
    case '<=':
    case '=':
    case '>':
    case '>=':
      // Both measurement and event_time comparisons are resolved in SQL when tagging
      // due_tos, so the evidence rows already carry the due_to's s_expression if satisfied
      return evaluateSingle(due_to, evidence)

    default:
      throw new Error(`Not supported ${(due_to as QueryableEvidenceNode).atom}`)
  }
}

export function evaluateSingle(due_to: EvidenceNode | EventTimeComparison, evidence: Evidence): Result {
  const due_to_s_expression = inverseSExpression(due_to)
  const contributing_records = evidence
    .filter((record) => record.s_expression === due_to_s_expression)
    .map((record) => record.patient_record_id)

  if (contributing_records.length) {
    return { satisfies: true, contributing_records }
  }
  return { satisfies: false }
}
