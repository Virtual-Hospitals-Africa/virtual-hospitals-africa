import { ApplicableRule, RuleRunnerInput, TrxOrDb } from '../../types.ts'
import { patient_triage } from './patient_triage.ts'
import { pMap } from '../../util/inParallel.ts'
import { rules_with_evidence } from './rules_with_evidence.ts'
import isString from '../../util/isString.ts'
import { assert } from 'std/assert/assert.ts'
import { humanReadableJson } from '../../util/humanReadableJson.ts'
import { rule_effects } from './rule_effects.ts'

export const system_priority_evaluations = {
  async insertSystemPriorityEvaluationsIfNotAlreadyIdentified(
    trx: TrxOrDb,
    input: RuleRunnerInput,
  ) {
    const rules_result = await rules_with_evidence.getApplicableBasedOnNewRecords(trx, input, 'system_priority_evaluation')

    if (isString(rules_result)) return rules_result
    return system_priority_evaluations.insertForRules(trx, input, rules_result)
  },

  // Inserts the priority each applicable priority rule sets, unless rule_effects.alreadyPresent says the patient has it
  async insertForRules(
    trx: TrxOrDb,
    { patient_id, patient_encounter_id }: Pick<RuleRunnerInput, 'patient_id' | 'patient_encounter_id'>,
    applicable_rules: ApplicableRule[],
  ): Promise<string> {
    const priority_rules = applicable_rules.filter((rule) => rule.rule_effect.type === 'system_priority_evaluation')
    if (!priority_rules.length) return 'None to insert'

    for (const rule of priority_rules) {
      assert(rule.matching_finding_ids.length, `Priority rule applies without evidence: ${humanReadableJson(rule)}`)
    }

    const present = await rule_effects.alreadyPresent(trx, { patient_id, patient_encounter_id, rules: priority_rules })
    const rules_needing_insert = priority_rules.filter((rule) => !present.has(rule.id))

    if (!rules_needing_insert.length) {
      return `system_priority_evaluation rule matched, but all records already have that priority level or higher`
    }

    const inserted = await pMap(
      rules_needing_insert,
      ({ id, rule_effect, matching_finding_ids }) => {
        assert(rule_effect.type === 'system_priority_evaluation')
        return patient_triage.insertLevel(trx, {
          patient_id,
          patient_encounter_id,
          by_system: true,
          triage_level: rule_effect.priority,
          evaluates_record_ids: matching_finding_ids,
          rule_id: id,
        })
      },
    )

    return `Inserted ${inserted.length} priority evaluation(s)`
  },
}
