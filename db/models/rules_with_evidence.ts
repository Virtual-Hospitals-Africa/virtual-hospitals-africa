import { ApplicableRule, ApplicableRuleEffect, NewRecordsToConsiderWithSatisfyingDueToIds, TrxOrDbOrQueryCreator } from '../../types.ts'
import { EventTimeComparison, FindingOrConditionHistory, QueryableEvidenceNode } from '../../shared/s_expression_schemas.ts'
import uniq from '../../util/uniq.ts'
import type { EvidenceNode } from './s_expression_evidence.ts'
import compactMap from '../../util/compactMap.ts'
import { base, identity } from './_base.ts'
import { jsonArrayFrom } from '../helpers.ts'
import { arrayIsEmpty } from '../../util/arraySize.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { diagnosisToEvaluation } from '../../shared/diagnosis.ts'
import { getRuleByDescription } from '../../shared/rules.ts'
import { rules, type RuleSearchTerms, type RuleType } from './rules.ts'
import { patient_record_satisfying_due_tos } from './patient_record_satisfying_due_tos.ts'

export type RulesWithEvidenceSearchTerms = RuleSearchTerms & {
  patient_id: string
  patient_encounter_id: string
}

export const rules_with_evidence = base({
  top_level_table: 'rules',
  /*
    The rules, each with the patient's tags on its due_tos as evidence. Tags are read through
    patient_record_satisfying_due_tos.baseQuery, the one reader, so a record that is no longer
    valid, or retired by a marker, is never evidence.
  */
  baseQuery(trx: TrxOrDbOrQueryCreator, { patient_id, patient_encounter_id, ...search }: RulesWithEvidenceSearchTerms) {
    return rules.baseQuery(trx, search)
      .select((eb) =>
        jsonArrayFrom(
          patient_record_satisfying_due_tos.baseQuery(trx, { patient_id, patient_encounter_id })
            .innerJoin('rule_due_to', 'rule_due_to.due_to_id', 'patient_record_satisfying_due_tos.due_to_id')
            .where('rule_due_to.rule_id', '=', eb.ref('rules.id'))
            .clearSelect()
            .distinct()
            .select([
              'patient_record_satisfying_due_tos.patient_record_id',
              'due_to.s_expression',
              'rule_due_to.always_applies_if_present',
              'due_to.history',
            ]),
        ).as('evidence')
      )
  },

  formatResult: identity,

  // Those of the rules found by `search` that apply to the patient's evidence now
  async getApplicable(trx: TrxOrDbOrQueryCreator, search: RulesWithEvidenceSearchTerms): Promise<ApplicableRule[]> {
    return applicableRules(await rules_with_evidence.findAll(trx, search))
  },

  async getApplicableBasedOnNewRecords(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, patient_encounter_id, patient_age_determination, records }: NewRecordsToConsiderWithSatisfyingDueToIds,
    type?: RuleType,
  ): Promise<string | ApplicableRule[]> {
    // Yes and No records alike: a No is tagged with the (no X) due_tos it satisfies, as a Yes is with the rest
    const record_ids = compactMap(records, (r) => r.existence !== 'Unknown' && r.id)
    if (arrayIsEmpty(record_ids)) return 'Skipped: no Yes or No records'

    const rules_touching_the_records = await rules_with_evidence.findAll(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      type,
      patient_record_ids: record_ids,
    })
    return applicableRules(rules_touching_the_records)
  },
})

type Evidence = {
  patient_record_id: string
  always_applies_if_present: boolean
  history: FindingOrConditionHistory
  s_expression: string
}[]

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

export type EvaluationResult =
  | { satisfies: true; contributing_records: string[] }
  | { satisfies: false }
type Result = EvaluationResult

// What evaluating a rule reads of its evidence: which record satisfies which due_to
type EvaluableEvidence = Pick<Evidence[number], 'patient_record_id' | 's_expression'>

// The s_expression a leaf of a rule is found under among the evidence: a diagnosis as the evaluation it is recorded as
export function evidenceKey(due_to: EvidenceNode | EventTimeComparison): string {
  return inverseSExpression(due_to.atom === 'diagnosis' ? diagnosisToEvaluation(due_to) : due_to)
}

/*
  The one evaluator of and/or/any2: whether `due_to` is satisfied by `evidence`, rows saying which
  record satisfies which leaf (keyed by evidenceKey), and by which records. Rules evaluate their
  tags with it; s_expression_evidence.evaluate the rows it finds live.
*/
export function evaluateEvidence<E extends EvaluableEvidence>(due_to: QueryableEvidenceNode, evidence: E[]): Result {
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
    case 'diagnosis':
    case 'condition':
    case '<':
    case '<=':
    case '=':
    case '>':
    case '>=':
      // Conditions, measurements and event_time comparisons are resolved in SQL when tagging
      // due_tos, so the evidence rows already carry the due_to's s_expression if satisfied
      return evaluateSingle(due_to, evidence)

    default:
      throw new Error(`Not supported ${(due_to as QueryableEvidenceNode).atom}`)
  }
}

export function evaluateSingle<E extends EvaluableEvidence>(due_to: EvidenceNode | EventTimeComparison, evidence: E[]): Result {
  const due_to_s_expression = evidenceKey(due_to)
  const contributing_records = evidence
    .filter((record) => record.s_expression === due_to_s_expression)
    .map((record) => record.patient_record_id)

  if (contributing_records.length) {
    return { satisfies: true, contributing_records }
  }
  return { satisfies: false }
}
