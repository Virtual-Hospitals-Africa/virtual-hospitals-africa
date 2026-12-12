import { sql } from 'kysely'
import type {
  AgeDetermination,
  ApplicableRule,
  ApplicableRuleEffectSystemDiagnosisRule,
  FindingRelatedModifiers,
  FindingToCheckFor,
  RulesDryRun,
  TrxOrDb,
  TrxOrDbOrQueryCreator,
} from '../../types.ts'
import type { InsertableFindingBase, Lang } from '../../shared/s_expression_schemas.ts'
import { snomed_predefined_attributes } from './snomed_predefined_attributes.ts'
import { snomed_relevant_qualifiers } from './snomed_relevant_qualifiers.ts'
import { snomed_onset_required } from './snomed_onset_required.ts'
import { jsonArrayFrom } from '../helpers.ts'
import { pMap } from '../../util/inParallel.ts'
import { promiseProps } from '../../util/promiseProps.ts'
import uniq from '../../util/uniq.ts'
import assertHasProperty from '../../util/assertHasProperty.ts'
import { rules_with_evidence } from './rules_with_evidence.ts'
import type { RuleType } from './rules.ts'
import { existingFindingsMatching, isCheckFor } from './additional_tasks.ts'
import { getTaskById } from '../../shared/tasks.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { asNormalFormSExpression, formatRecord } from '../../shared/patient_records.ts'
import { arrayIsEmpty } from '../../util/arraySize.ts'
import sortBy from '../../util/sortBy.ts'
import matching from '../../util/matching.ts'
import { higherPriority, type Priority } from '../../shared/priorities.ts'
import { exists } from '../../util/exists.ts'
import { diagnosisToEvaluation, groupDiagnosisEffectsByConcept } from '../../shared/diagnosis.ts'
import { assert } from 'std/assert/assert.ts'
import { rule_effects } from './rule_effects.ts'
import { patient_findings } from './patient_findings.ts'
import { system_diagnosis_rules } from './system_diagnosis_rules.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'

/*
  The modifiers the finding modal offers for each finding, looked up by its specific concept
  the same way the warning signs search does for its results.
  TODO: batch?
*/
async function modifiersOf(
  trx: TrxOrDbOrQueryCreator,
  nodes: Map<string, Lang['finding']>,
): Promise<Map<string, FindingRelatedModifiers>> {
  const entries = await pMap([...nodes.entries()], async ([s_expression, node]): Promise<[string, FindingRelatedModifiers]> => {
    assertHasProperty(node, 'specific_snomed_concept')
    const snomed_concept = node.specific_snomed_concept
    const row = await trx.selectNoFrom((eb) => [
      jsonArrayFrom(snomed_predefined_attributes.baseQuery(trx, { snomed_concept })).as('predefined_attributes'),
      jsonArrayFrom(snomed_relevant_qualifiers.baseQuery(trx, { snomed_concept })).as('relevant_qualifiers'),
      eb.exists(snomed_onset_required.baseQuery(trx, { snomed_concept })).$castTo<boolean>().as('onset_required'),
    ]).executeTakeFirstOrThrow()
    return [s_expression, row]
  })
  return new Map(entries)
}


type RuleEffects = {
  // The check_for findings by s_expression. The same finding may be checked for by more than one task
  nodes: Map<string, Lang['finding']>
  task_ids_by_s_expression: Map<string, string[]>
  diagnoses: ApplicableRuleEffectSystemDiagnosisRule[]
  priority: null | Priority
}

// Flattens what the applicable rules would do: which findings their tasks check for, which
// diagnoses they indicate and the highest priority they would raise triage to
function collectRuleEffects(applicable_rules: ApplicableRule[]): RuleEffects {
  const nodes = new Map<string, Lang['finding']>()
  const task_ids_by_s_expression = new Map<string, string[]>()
  const diagnoses: ApplicableRuleEffectSystemDiagnosisRule[] = []
  let priority: null | Priority = null
  for (const rule of sortBy(applicable_rules, 'description')) {
    switch (rule.rule_effect.type) {
      case 'task': {
        const { to_be_done } = getTaskById(rule.id)
        if (!isCheckFor(to_be_done)) break
        for (const node of to_be_done.value) {
          const s_expression = inverseSExpression(node)
          nodes.set(s_expression, node)
          task_ids_by_s_expression.set(s_expression, uniq([...(task_ids_by_s_expression.get(s_expression) || []), rule.id]))
        }
        break
      }
      case 'system_diagnosis_rule':
        diagnoses.push(rule.rule_effect)
        break
      case 'system_priority_evaluation':
        priority = exists(higherPriority(rule.rule_effect.priority, priority))
        break
    }
  }
  return { nodes, task_ids_by_s_expression, diagnoses, priority }
}

// Each check_for finding annotated with its modifiers and the record already made for it in
// this encounter, if any
async function findingsToCheckFor(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, patient_encounter_id, nodes, task_ids_by_s_expression }: {
    patient_id: string
    patient_encounter_id: string
  } & Pick<RuleEffects, 'nodes' | 'task_ids_by_s_expression'>,
): Promise<FindingToCheckFor[]> {
  // Rules may have indicated a diagnosis or a priority without checking for anything
  if (!nodes.size) return []

  const { existing_findings, modifiers } = await promiseProps({
    existing_findings: existingFindingsMatching(trx, { patient_id, patient_encounter_id, nodes }),
    modifiers: modifiersOf(trx, nodes),
  })

  return [...nodes.entries()].map(([s_expression, node]) => {
    const existing = existing_findings.find(matching({ s_expression }))
    assertHasProperty(node, 'specific_snomed_concept')
    return {
      s_expression,
      name: node.specific_snomed_concept.name,
      task_ids: task_ids_by_s_expression.get(s_expression)!,
      ...modifiers.get(s_expression)!,
      existing_record: existing
        ? {
          id: existing.id,
          s_expression: asNormalFormSExpression(formatRecord(existing)),
          existence: existing.existence,
        }
        : null,
    }
  })
}

// Names a savepoint uniquely, so dry runs nested in one transaction never shadow each other
let savepoint_count = 0

/*
  Runs `fn` inside a savepoint that is always rolled back, so whatever it writes is gone when it
  returns, whether it returns or throws. Savepoints share the transaction's one connection, so
  callers must never run two of these at once.
*/
async function withinRolledBackSavepoint<T>(trx: TrxOrDb, fn: () => Promise<T>): Promise<T> {
  assert(trx.isTransaction, 'A dry run writes inside a savepoint, so it must be given a transaction')
  const savepoint = sql.id(`rules_dry_run_${savepoint_count++}`)
  await sql`savepoint ${savepoint}`.execute(trx)
  try {
    return await fn()
  } finally {
    await sql`rollback to savepoint ${savepoint}`.execute(trx)
    await sql`release savepoint ${savepoint}`.execute(trx)
  }
}

/*
  The rules that inserting records makes apply, read as the real pipeline reads them. Inside a
  savepoint `insert` writes the records, whose afterInsert tags them and marks what they
  contradict, and the rules on their tags are evaluated against the evidence then. Once that is
  rolled back, the same rules are evaluated again against the evidence as it stands. A rule is
  caused by the insert when it applies after and not before, so one the patient's records already
  satisfied is not reported, however it combines with the new records. What the patient already
  has (rule_effects.alreadyPresent, as the listeners use) is not reported either.
*/
async function rulesCausedBy(
  trx: TrxOrDb,
  search: { patient_id: string; patient_encounter_id: string; patient_age_determination: AgeDetermination; type?: RuleType[] },
  insert: () => Promise<string[]>,
): Promise<ApplicableRule[]> {
  const after = await withinRolledBackSavepoint(trx, async () => {
    const record_ids = await insert()
    return arrayIsEmpty(record_ids) ? [] : rules_with_evidence.getApplicable(trx, { ...search, patient_record_ids: record_ids })
  })
  if (arrayIsEmpty(after)) return []

  const before = await rules_with_evidence.getApplicable(trx, { ...search, rule_ids: after.map((rule) => rule.id) })
  const applied_before = new Set(before.map((rule) => rule.id))
  const caused = after.filter((rule) => !applied_before.has(rule.id))

  const present = await rule_effects.alreadyPresent(trx, { patient_id: search.patient_id, patient_encounter_id: search.patient_encounter_id, rules: caused })
  return caused.filter((rule) => !present.has(rule.id))
}

type DryRunInput = {
  patient_id: string
  patient_encounter_id: string
  patient_age_determination: AgeDetermination
  // Who would record the finding. The insert is rolled back, but its rows need an author.
  employment_id: string
  patient_encounter_employee_id: string
  finding: InsertableFindingBase
}

// Inserts the finding as the warning signs step would, returning its record ids
async function insertFinding(
  trx: TrxOrDb,
  { patient_id, patient_encounter_id, patient_age_determination, employment_id, patient_encounter_employee_id, finding }: DryRunInput,
): Promise<string[]> {
  const { records } = await patient_findings.insertOnePositive(trx, {
    patient_id,
    patient_encounter_id,
    patient_age_determination,
    employment_id,
    patient_encounter_employee_id,
    finding,
    // Any procedure will do, as it is rolled back with the finding
    procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id },
  })
  return records.map((record) => record.id)
}

/*
  What recording the diagnosis the rules would make of `group` adds on top of what the finding
  does by itself: with the finding inserted, the task and priority rules the diagnosis makes
  apply (rulesCausedBy), so an (and (finding ...) (diagnosis ...)) rule can be satisfied and the
  rules the finding already made apply are left out.

  Diagnosis rules are not evaluated again, so a diagnosis never indicates further diagnoses
  here. The real pipeline does chain them: EvaluationAdded in events/handlers.ts runs
  insertSystemDiagnosesIfNotAlreadyIdentified for the diagnosis record too. In practice the only
  diagnoses other diagnosis rules are due to are Fever, which is diagnosed from a body
  temperature measurement alone, Low blood pressure, which is diagnosed from the blood pressure
  measurements alone (so neither can ever follow from a hypothetical finding), and
  Cellulitis of face, which also needs a temperature measurement and so can follow from a finding
  only when one is already on record (orbital cellulitis is due to it). If a diagnosis rule due to
  another finding-only diagnosis is ever added, this dry run will under-report and this pass
  needs to recurse over system_diagnosis_rule as well.

  The certainty is the highest any applicable rule gives the concept, as insertPositiveDiagnoses
  records it, and it decides which due_tos match: a possible diagnosis satisfies a check_for task
  due to (diagnosis X possible) but not a priority rule due to (active (condition X)).
*/
function consequencesOfDiagnosis(
  trx: TrxOrDb,
  input: DryRunInput,
  { group, rule_id, finding_record_ids }: {
    group: ReturnType<typeof groupDiagnosisEffectsByConcept<ApplicableRuleEffectSystemDiagnosisRule>>[number]
    // The rule the diagnosis is attributed to, and the records it stands on
    rule_id: string
    finding_record_ids: string[]
  },
): Promise<RuleEffects> {
  const { patient_id, patient_encounter_id, patient_age_determination } = input
  const { strongest } = group
  return rulesCausedBy(
    trx,
    { patient_id, patient_encounter_id, patient_age_determination, type: ['task', 'system_priority_evaluation'] },
    async () => {
      const inserted = await system_diagnosis_rules.insertOne(trx, {
        patient_id,
        patient_encounter_id,
        patient_age_determination,
        matching_finding_ids: finding_record_ids,
        diagnosis_node: diagnosisToEvaluation({
          snomed_concept: { atom: 'snomed_concept', ...strongest.snomed_concept },
          certainty_qualifier: strongest.certainty,
        }),
        rule_id,
      })
      return [inserted.record_id]
    },
  ).then(collectRuleEffects)
}

export const rules_dry_run = {
  /*
    A dry run of the rules pipeline: what would happen if `finding` were recorded for this
    patient in this encounter? Which check_for findings would the health worker be prompted
    for, which diagnoses would be indicated and what priority would triage be raised to?

    The finding is really inserted, inside a savepoint that is always rolled back, so it is tagged,
    marks what it contradicts and has its rules evaluated by the very code the pipeline runs
    (rulesCausedBy). Then, for each diagnosis the rules would record, the diagnosis is inserted
    alongside the finding the same way (consequencesOfDiagnosis). The check_for findings are
    annotated, after everything is rolled back, with the record already made for each in this
    encounter, if any. `trx` must be a transaction: the caller opens one, and nothing is committed.
  */
  async forHypotheticalFinding(trx: TrxOrDb, input: DryRunInput): Promise<RulesDryRun> {
    const { patient_id, patient_encounter_id, patient_age_determination, finding } = input
    assert(finding.existence === 'Yes', 'dry run only used to test against hypothetical positive findings')
    assert(trx.isTransaction, 'A dry run writes inside a savepoint, so it must be given a transaction')

    const caused_rules = await rulesCausedBy(trx, { patient_id, patient_encounter_id, patient_age_determination }, () => insertFinding(trx, input))
    const effects = collectRuleEffects(caused_rules)

    // One savepoint at a time: the diagnoses are each inserted alongside the finding, in turn
    const would_indicate_diagnoses: RulesDryRun['would_indicate_diagnoses'] = []
    for (const group of groupDiagnosisEffectsByConcept(effects.diagnoses)) {
      const rule = caused_rules.find((rule) =>
        rule.rule_effect.type === 'system_diagnosis_rule' &&
        rule.rule_effect.snomed_concept.id === group.strongest.snomed_concept.id &&
        rule.rule_effect.certainty === group.strongest.certainty
      )
      assert(rule, `No rule gives ${group.strongest.snomed_concept.name} ${group.strongest.certainty}`)
      const diagnosis_effects = await withinRolledBackSavepoint(
        trx,
        async () => consequencesOfDiagnosis(trx, input, { group, rule_id: rule.id, finding_record_ids: await insertFinding(trx, input) }),
      )
      would_indicate_diagnoses.push({
        diagnosis: group.diagnosis,
        would_indicate_priority: diagnosis_effects.priority,
        findings_to_check_for: await findingsToCheckFor(trx, { patient_id, patient_encounter_id, ...diagnosis_effects }),
      })
    }

    return {
      findings_to_check_for: await findingsToCheckFor(trx, { patient_id, patient_encounter_id, ...effects }),
      would_indicate_diagnoses,
      would_indicate_priority: effects.priority,
    }
  },
}
