import { assert } from 'std/assert/assert.ts'
import { ApplicableRule, ApplicableRuleEffectSystemDiagnosisRule, TrxOrDbOrQueryCreator } from '../../types.ts'
import { JsonValue } from '../../db.d.ts'
import { CERTAINTY_ORDER, CERTAINTY_QUALIFIER_TO_CONCEPT, diagnosisToEvaluation } from '../../shared/diagnosis.ts'
import { ORDERED_PRIORITIES, Priority } from '../../shared/priorities.ts'
import { EXPRESSION_BUILDERS } from './s_expression.ts'
import { nonGroupedBaseQuery } from './patient_records_base.ts'
import { priorityQuery } from './patient_records.ts'
import { arrayIsEmpty } from '../../util/arraySize.ts'
import { groupBy } from '../../util/groupBy.ts'
import { pMap } from '../../util/inParallel.ts'
import isObjectLike from '../../util/isObjectLike.ts'
import isKeyOf from '../../util/isKeyOf.ts'
import uniq from '../../util/uniq.ts'
import { isUUID } from '../../util/uuid.ts'

export type DiagnosisRule = ApplicableRule & { rule_effect: ApplicableRuleEffectSystemDiagnosisRule }
export type Certainty = keyof typeof CERTAINTY_ORDER

const concept_to_certainty_qualifier_map = Object.fromEntries(
  Object.entries(CERTAINTY_QUALIFIER_TO_CONCEPT).map(([certainty, concept]) => [concept.name, certainty]),
) as Record<string, keyof typeof CERTAINTY_QUALIFIER_TO_CONCEPT>

export type PresentDiagnosis = {
  id: string
  certainty: 'definite' | 'probable' | 'equivocal' | 'possible' | 'improbable'
  rule_id: string | null
  patient_encounter_id: string
}

export function presentDiagnosis(
  present_diagnosis: {
    id: string
    value: JsonValue
    rule_id: string | null
    patient_encounter_id: string
  } | undefined,
): PresentDiagnosis | undefined {
  if (!present_diagnosis) return
  assert(isObjectLike(present_diagnosis.value))
  assert(isKeyOf(present_diagnosis.value.name, concept_to_certainty_qualifier_map))
  const certainty = concept_to_certainty_qualifier_map[present_diagnosis.value.name]
  const { id, rule_id, patient_encounter_id } = present_diagnosis
  return { id, certainty, rule_id, patient_encounter_id }
}

/*
  Whether a diagnosis at the rule's certainty should be inserted over the one present.
  One a health worker made during this encounter stands, whatever the rules then find.
  While possible is a "higher" certainty than improbable, improbable is the result of having
  ruled the possible diagnosis out, so a possible one is not inserted anew over it.
*/
export function replacesPresentDiagnosis(
  { patient_encounter_id }: { patient_encounter_id: string },
  present_diagnosis: PresentDiagnosis | undefined,
  rule_effect: ApplicableRuleEffectSystemDiagnosisRule,
): boolean {
  if (!present_diagnosis) return true
  if (!present_diagnosis.rule_id && present_diagnosis.patient_encounter_id === patient_encounter_id) return false
  switch (present_diagnosis.certainty) {
    case 'definite':
      return false
    case 'probable':
      return rule_effect.certainty === 'definite'
    case 'improbable':
      return ['probable', 'definite'].includes(rule_effect.certainty)
    case 'equivocal':
      return ['probable', 'improbable', 'definite'].includes(rule_effect.certainty)
    case 'possible':
      return rule_effect.certainty !== 'possible'
  }
}

export function isDiagnosisRule(rule: ApplicableRule): rule is DiagnosisRule {
  return rule.rule_effect.type === 'system_diagnosis_rule'
}

// The diagnosis rules that apply, by concept, each group led by its rule of highest certainty
export function diagnosisRulesByConcept(applicable_rules: ApplicableRule[]): { highest: DiagnosisRule; rules: DiagnosisRule[] }[] {
  const grouped = groupBy(applicable_rules.filter(isDiagnosisRule), (rule) => rule.rule_effect.snomed_concept.id)
  return [...grouped.values()].map((rules) => ({
    rules,
    highest: rules.reduce((best, rule) => CERTAINTY_ORDER[rule.rule_effect.certainty] > CERTAINTY_ORDER[best.rule_effect.certainty] ? rule : best),
  }))
}

// The diagnosis node a group of diagnosis rules would insert: the concept at the highest certainty
export function diagnosisNodeOf(highest: DiagnosisRule) {
  return diagnosisToEvaluation({
    snomed_concept: {
      atom: 'snomed_concept',
      ...highest.rule_effect.snomed_concept,
    },
    certainty_qualifier: highest.rule_effect.certainty,
  })
}

// The latest diagnosis of the concept a health worker made during the encounter, at any certainty
function latestDiagnosisByHealthWorker(
  trx: TrxOrDbOrQueryCreator,
  patient: { patient_id: string; patient_encounter_id: string },
  { rule_effect: { snomed_concept } }: DiagnosisRule,
): Promise<PresentDiagnosis | undefined> {
  return EXPRESSION_BUILDERS.evaluation(
    trx,
    patient,
    diagnosisToEvaluation({ snomed_concept: { atom: 'snomed_concept', ...snomed_concept } }),
  )
    .where('patient_records_aggregated.patient_encounter_id', '=', patient.patient_encounter_id)
    .where('patient_records_aggregated.specific_snomed_concept_id', '=', snomed_concept.id)
    .where('patient_evaluations.rule_id', 'is', null)
    .select(['patient_records_aggregated.value', 'patient_records_aggregated.patient_encounter_id', 'patient_evaluations.rule_id'])
    .orderBy('patient_records_aggregated.created_at', 'desc')
    .limit(1)
    .executeTakeFirst()
    .then(presentDiagnosis)
}

// What a health worker diagnosed of the concept during the encounter or, failing that, its latest diagnosis in any encounter
export async function latestDiagnosis(
  trx: TrxOrDbOrQueryCreator,
  patient: { patient_id: string; patient_encounter_id: string },
  highest: DiagnosisRule,
): Promise<PresentDiagnosis | undefined> {
  const by_health_worker = await latestDiagnosisByHealthWorker(trx, patient, highest)
  if (by_health_worker) return by_health_worker

  return EXPRESSION_BUILDERS.evaluation(trx, patient, diagnosisNodeOf(highest))
    .select(['patient_records_aggregated.value', 'patient_records_aggregated.patient_encounter_id', 'patient_evaluations.rule_id'])
    .orderBy('patient_records_aggregated.created_at', 'desc')
    .limit(1)
    .executeTakeFirst()
    .then(presentDiagnosis)
}

/*
  What the system does for a rule that applies is done once. These are the rules, among
  `rules`, whose effect the patient already has, so the listeners that insert effects, the
  dry run and the reconciliation after a retraction skip them alike:
    - task: a still-valid evaluation of that task in this encounter, done or not. A copy is
      never made again while one stands, including after the diagnosis behind a check_for
      task has been ruled out.
    - priority: every record the rule matched already at that priority or higher.
    - diagnosis: the latest diagnosis of the concept, in any encounter, at a certainty the
      rules of the concept would not replace (see replacesPresentDiagnosis). Then every rule
      of the concept is present.
*/
export const rule_effects = {
  async alreadyPresent(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, patient_encounter_id, rules }: {
      patient_id: string
      patient_encounter_id: string
      rules: ApplicableRule[]
    },
  ): Promise<Set<string>> {
    if (arrayIsEmpty(rules)) return new Set()
    const patient = { patient_id, patient_encounter_id }

    const [tasks, priorities, diagnoses] = await Promise.all([
      tasksPresent(trx, patient, rules.filter((rule) => rule.rule_effect.type === 'task')),
      prioritiesPresent(trx, rules.filter((rule) => rule.rule_effect.type === 'system_priority_evaluation')),
      diagnosesPresent(trx, patient, rules),
    ])
    return new Set([...tasks, ...priorities, ...diagnoses])
  },
}

async function tasksPresent(
  trx: TrxOrDbOrQueryCreator,
  { patient_encounter_id }: { patient_id: string; patient_encounter_id: string },
  task_rules: ApplicableRule[],
): Promise<string[]> {
  if (arrayIsEmpty(task_rules)) return []
  const rows = await trx.selectFrom('patient_record_tasks')
    .innerJoin('patient_records', 'patient_records.id', 'patient_record_tasks.id')
    .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_record_tasks.id')
    .where('patient_records.patient_encounter_id', '=', patient_encounter_id)
    .where('patient_record_tasks.task_id', 'in', task_rules.map((rule) => rule.id))
    .select('patient_record_tasks.task_id')
    .distinct()
    .execute()
  return rows.map((row) => row.task_id)
}

async function prioritiesPresent(trx: TrxOrDbOrQueryCreator, priority_rules: ApplicableRule[]): Promise<string[]> {
  if (arrayIsEmpty(priority_rules)) return []
  // A record a dry run has not inserted has no priority yet
  const record_ids = uniq(priority_rules.flatMap((rule) => rule.matching_finding_ids)).filter(isUUID)
  const records: { id: string; priority: Priority | null }[] = arrayIsEmpty(record_ids) ? [] : await nonGroupedBaseQuery(trx)
    .clearSelect()
    .where('patient_records_aggregated.id', 'in', record_ids)
    .select((eb) => ['patient_records_aggregated.id', priorityQuery(eb)])
    .execute()
  const priority_by_id = new Map(records.map((record) => [record.id, record.priority]))

  return priority_rules.filter(({ rule_effect, matching_finding_ids }) => {
    assert(rule_effect.type === 'system_priority_evaluation')
    return matching_finding_ids.every((id) => {
      const priority = priority_by_id.get(id)
      return !!priority && ORDERED_PRIORITIES.indexOf(priority) <= ORDERED_PRIORITIES.indexOf(rule_effect.priority)
    })
  }).map((rule) => rule.id)
}

async function diagnosesPresent(
  trx: TrxOrDbOrQueryCreator,
  patient: { patient_id: string; patient_encounter_id: string },
  rules: ApplicableRule[],
): Promise<string[]> {
  const present = await pMap(diagnosisRulesByConcept(rules), async ({ highest, rules }) => {
    const latest = await latestDiagnosis(trx, patient, highest)
    return replacesPresentDiagnosis(patient, latest, highest.rule_effect) ? [] : rules.map((rule) => rule.id)
  })
  return present.flat()
}
