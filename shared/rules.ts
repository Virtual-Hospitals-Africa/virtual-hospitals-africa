import { assert } from 'std/assert/assert.ts'
import { AgeDetermination, Comparator } from '../db.d.ts'

import { diagnosisToEvaluation } from './diagnosis.ts'
import { inverseSExpression, isSnomedConceptValue } from './s_expression_inverse.ts'
import { EventTimeComparison, FindingOrConditionHistory, Lang, QueryableEvidenceNode } from './s_expression_schemas.ts'
import findMatching from '../util/findMatching.ts'
import memoize from '../util/memoize.ts'
import { SYSTEM_PRIORITY_EVALUATIONS_PARSED } from './system_priority_evaluations.ts'
import { TASKS } from './tasks.ts'
import { SYSTEM_DIAGNOSIS_RULES_PARSED } from './system_diagnosis_rules.ts'

export type DueToInsert =
  | ({
    type: 'finding'
    s_expression: string
    root_snomed_concept: null | Lang['snomed_concept']
    specific_snomed_concept: Lang['snomed_concept']
    value_snomed_concept: null | Lang['snomed_concept']
    is_somehow_qualified: boolean
    always_applies_if_present: boolean
    // A (no X) is a finding with negative: true and no value, rather than the value No
    negative: boolean
  } & Lang['finding' | 'evaluation'])
  // A condition is matched as it is, against a finding, a status attribute or a diagnosis, so it has no root or value
  | {
    type: 'condition'
    s_expression: string
    specific_snomed_concept: Lang['snomed_concept']
    possible: boolean
    is_somehow_qualified?: never
    always_applies_if_present: boolean
    history: FindingOrConditionHistory
    negative: boolean
  }
  | {
    type: 'finding_site'
    s_expression: string
    value_snomed_concept: Lang['snomed_concept']
    is_somehow_qualified: boolean
    always_applies_if_present: boolean
    history: FindingOrConditionHistory
    negative: false
  }
  | {
    type: 'measurement'
    s_expression: string
    specific_snomed_concept: Lang['snomed_concept']
    is_somehow_qualified?: never
    always_applies_if_present: boolean
    value: string
    comparator: Comparator
    history: 'this_encounter'
    negative: false
  }
  | {
    type: 'event_time_comparison'
    s_expression: string
    event_snomed_concept: Lang['snomed_concept']
    root_snomed_concept: null | Lang['snomed_concept']
    specific_snomed_concept: Lang['snomed_concept']
    // Those of a finding subject, stored as due_to_qualifiers rows; a condition subject has none
    qualifiers: Lang['qualifier'][]
    attributes: Lang['attribute'][]
    is_somehow_qualified?: never
    always_applies_if_present: boolean
    comparator: Comparator
    duration: EventTimeComparison['duration']
    history: 'this_encounter'
    negative: false
  }

type X = DueToInsert & { type: 'event_time_comparison' }

export function dueToInsert(due_to: QueryableEvidenceNode): DueToInsert[] {
  switch (due_to.atom) {
    case 'finding': {
      assert(!due_to.exact, 'exact not supported')
      if (!due_to.specific_snomed_concept) {
        assert(due_to.existence !== 'No', `A (no …) due_to must name a specific concept\n${inverseSExpression(due_to)}`)
        assert(due_to.root_snomed_concept?.name === 'Clinical finding')
        assert(!due_to.qualifiers.length)
        assert(due_to.attributes.length === 1)
        assert(due_to.attributes[0].specific_snomed_concept.name === 'Finding site')
        const finding_site = due_to.attributes[0].value
        assert(isSnomedConceptValue(finding_site))
        // due_to_finding_sites has nowhere to store an exclusion
        assert(!due_to.excluding.length, `A finding site due_to cannot exclude anything\n${inverseSExpression(due_to)}`)
        return [{
          type: 'finding_site',
          s_expression: inverseSExpression(due_to),
          value_snomed_concept: finding_site,
          always_applies_if_present: true,
          history: due_to.history,
          is_somehow_qualified: false,
          negative: false,
        }]
      }
      assert(due_to.specific_snomed_concept, `Must have a specific_snomed_concept\n${inverseSExpression(due_to)}`)
      // due_to_findings stores one exclusion, as the root and specific concept of a positive finding
      assert(due_to.excluding.length <= 1, `A due_to can exclude at most one finding\n${inverseSExpression(due_to)}`)
      for (const { finding: excluded } of due_to.excluding) {
        assert(
          excluded.atom === 'finding' && excluded.specific_snomed_concept && excluded.existence === 'Yes' && !excluded.exact &&
            !excluded.value_snomed_concept && !excluded.qualifiers.length && !excluded.attributes.length && !excluded.excluding.length,
          `A due_to can only exclude a plain finding, with no value, qualifiers or attributes\n${inverseSExpression(due_to)}`,
        )
      }
      const is_somehow_qualified = !!(due_to.attributes.length || due_to.qualifiers.length || due_to.excluding.length)
      const negative = due_to.existence === 'No'
      return [{
        ...due_to,
        type: 'finding',
        s_expression: inverseSExpression(due_to),
        root_snomed_concept: due_to.root_snomed_concept,
        specific_snomed_concept: due_to.specific_snomed_concept,
        // The parsed node carries the value No, but that is what negative says, so the due_to stores no value
        value_snomed_concept: negative ? null : due_to.value_snomed_concept,
        is_somehow_qualified,
        always_applies_if_present: !is_somehow_qualified,
        history: due_to.history,
        negative,
      }]
    }
    case 'condition': {
      return [{
        type: 'condition',
        s_expression: inverseSExpression(due_to),
        specific_snomed_concept: due_to.snomed_concept,
        possible: due_to.possible,
        always_applies_if_present: true,
        history: due_to.history,
        negative: due_to.negative,
      }]
    }
    case 'evaluation': {
      assert(due_to.specific_snomed_concept, `Must have a specific_snomed_concept\n${inverseSExpression(due_to)}`)
      // due_to_findings has nowhere to store what an evaluation evaluates
      assert(!due_to.evaluates, `A due_to cannot say what an evaluation evaluates\n${inverseSExpression(due_to)}`)
      const is_somehow_qualified = !!due_to.attributes.length || !!due_to.qualifiers.length
      return [{
        ...due_to,
        type: 'finding',
        s_expression: inverseSExpression(due_to),
        root_snomed_concept: due_to.root_snomed_concept,
        specific_snomed_concept: due_to.specific_snomed_concept,
        value_snomed_concept: due_to.value_snomed_concept,
        is_somehow_qualified,
        always_applies_if_present: !is_somehow_qualified,
        history: due_to.history,
        negative: false,
      }]
    }
    case 'diagnosis': {
      return dueToInsert(diagnosisToEvaluation(due_to))
    }
    case '<':
    case '<=':
    case '=':
    case '>':
    case '>=': {
      if (due_to.type === 'measurement') {
        return [{
          type: 'measurement',
          s_expression: inverseSExpression(due_to),
          specific_snomed_concept: due_to.measurement.snomed_concept,
          comparator: due_to.atom,
          value: due_to.value.toString(),
          always_applies_if_present: true,
          history: 'this_encounter' as const,
          negative: false,
        }]
      }

      assert(due_to.type === 'event_time_comparison')
      assert(due_to.atom !== '=', `An event time comparison in a due_to must constrain a range, not an exact time\n${inverseSExpression(due_to)}`)
      const { subject, event_snomed_concept } = due_to.timestamp_of_event
      assert(
        subject.atom === 'condition' || !subject.excluding.length,
        `The subject of an event time comparison in a due_to cannot exclude anything\n${inverseSExpression(due_to)}`,
      )
      // due_to_event_time_comparisons stores no value for its subject
      assert(
        subject.atom === 'condition' || !subject.value_snomed_concept,
        `The subject of an event time comparison in a due_to cannot have a value\n${inverseSExpression(due_to)}`,
      )
      return [{
        type: 'event_time_comparison' as const,
        s_expression: inverseSExpression(due_to),
        event_snomed_concept,
        ...(subject.atom === 'condition'
          ? { root_snomed_concept: null, specific_snomed_concept: subject.snomed_concept, qualifiers: [], attributes: [], history: true }
          : {
            root_snomed_concept: subject.root_snomed_concept,
            specific_snomed_concept: subject.specific_snomed_concept,
            qualifiers: subject.qualifiers,
            attributes: subject.attributes,
            history: subject.history,
          }),
        comparator: due_to.atom,
        duration: due_to.duration,
        always_applies_if_present: true,
        history: 'this_encounter',
        negative: false,
      }]
    }
    case 'or': {
      const all_to_insert = due_to.expressions.flatMap(dueToInsert)
      const all_always_apply = all_to_insert.every((to_insert) => to_insert.always_applies_if_present)
      if (all_always_apply) return all_to_insert
      return all_to_insert.map((to_insert) => ({
        ...to_insert,
        always_applies_if_present: false,
      }))
    }
    case 'and':
    case 'any2':
      return due_to.expressions.flatMap(dueToInsert).map((to_insert) => ({
        ...to_insert,
        always_applies_if_present: false,
      }))
    case 'not':
      return []
    default:
      throw new Error(`Not supported ${due_to.atom}`)
  }
}
export type AnyRule = (
  | typeof TASKS
  | typeof SYSTEM_PRIORITY_EVALUATIONS_PARSED
  | typeof SYSTEM_DIAGNOSIS_RULES_PARSED
)[number]

export type DueToEntry = {
  s_expression: string
  age_determinations: AgeDetermination[]
  insert: DueToInsert
}

export const ALL_RULES: AnyRule[] = [
  ...TASKS,
  ...SYSTEM_PRIORITY_EVALUATIONS_PARSED,
  ...SYSTEM_DIAGNOSIS_RULES_PARSED,
]

export const getRuleByDescription = memoize((description) => {
  return findMatching(ALL_RULES, { description })
})
