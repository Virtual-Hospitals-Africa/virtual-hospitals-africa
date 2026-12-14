import { assert } from 'std/assert/assert.ts'
import { patient_evaluations } from './patient_evaluations.ts'
import { EXPRESSION_BUILDERS } from './s_expression.ts'
import { ApplicableRule, RuleRunnerInput, TrxOrDb } from '../../types.ts'
import { blankSelection, success_true } from '../helpers.ts'
import { EVIDENCE_OF_CONTEXTUAL_QUALIFIER, RELATIONSHIP } from '../../shared/snomed_concepts.ts'

import { Lang } from '../../shared/s_expression_schemas.ts'

import generateUUID from '../../util/uuid.ts'
import { events } from './events.ts'
import { CERTAINTY_ORDER, diagnosisToEvaluation } from '../../shared/diagnosis.ts'
import { rules_with_evidence } from './rules_with_evidence.ts'
import isString from '../../util/isString.ts'
import { SnomedCategory } from '../../db.d.ts'
import { exists } from '../../util/exists.ts'
import { pMap } from '../../util/inParallel.ts'
import compact from '../../util/compact.ts'
import uniq from '../../util/uniq.ts'
import { diagnosisNodeOf, diagnosisRulesByConcept, latestDiagnosis, presentDiagnosis, replacesPresentDiagnosis } from './rule_effects.ts'

import { getTaskById } from '../../shared/tasks.ts'
import { isCheckFor } from './additional_tasks.ts'
import { s_expression_evidence } from './s_expression_evidence.ts'
import { patient_record_satisfying_due_tos } from './patient_record_satisfying_due_tos.ts'

type InsertDiagnosisResult = {
  certainty: 'definite' | 'probable' | 'equivocal' | 'possible' | 'improbable'
  record_id: string
  specific_snomed_concept: { name: string; category: SnomedCategory }
  result: 'already_present' | 'inserted'
}

type InsertedDiagnosis = {
  record_id: string
  specific_snomed_concept_id: string
  value_snomed_concept_id: string
}

export const system_diagnosis_rules = {
  async insertOne(
    trx: TrxOrDb,
    {
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      matching_finding_ids,
      diagnosis_node,
      rule_id,
    }: Pick<RuleRunnerInput, 'patient_id' | 'patient_encounter_id' | 'patient_age_determination'> & {
      matching_finding_ids: string[]
      diagnosis_node: ReturnType<typeof diagnosisToEvaluation>
      // The rule the diagnosis is attributed to
      rule_id: string
    },
  ): Promise<InsertedDiagnosis> {
    assert(diagnosis_node.value_snomed_concept)
    const evaluation_id = generateUUID()
    const relations = matching_finding_ids.map((record_id) => ({
      id: generateUUID(),
      source_id: evaluation_id,
      destination_id: record_id,
    }))

    const inserted = await patient_evaluations.insertOneNestedQuery(trx, {
      evaluation_id,
      patient_id,
      patient_encounter_id,
      evaluation: diagnosis_node,
      by_system: true,
      rule_id,
    })
      .with(
        'inserting_relation_patient_records',
        (qb) =>
          relations.length
            ? qb.insertInto('patient_records').values(relations.map(({ id }) => ({
              id,
              patient_id,
              patient_encounter_id,
              root_snomed_concept_id: RELATIONSHIP.id,
              specific_snomed_concept_id: EVIDENCE_OF_CONTEXTUAL_QUALIFIER.id,
            })))
            : blankSelection(qb),
      ).with(
        'inserting_relations',
        (qb) => relations.length ? qb.insertInto('patient_record_relations').values(relations) : blankSelection(qb),
      )
      .selectFrom('inserting_records')
      .select((eb) => [
        success_true,
        'inserting_records.id as record_id',
        'inserting_records.specific_snomed_concept_id',
        eb.ref('inserting_records.value_snomed_concept_id').$notNull().as('value_snomed_concept_id'),
      ]).executeTakeFirstOrThrow()

    // Before EvaluationAdded is processed, so its listeners read the diagnosis's tags
    await patient_record_satisfying_due_tos.afterInsert(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination: exists(patient_age_determination),
      existence: 'Yes',
      author: { by_system: true, rule_id },
      record_ids: [inserted.record_id],
    })

    await events.insert(
      trx,
      {
        type: 'EvaluationAdded',
        data: {
          patient_id,
          patient_encounter_id,
          patient_age_determination: exists(patient_age_determination),
          record_id: evaluation_id,
        },
      },
    )

    assert(inserted.value_snomed_concept_id)
    return inserted
  },
  /*
    Inserts, for each diagnosed concept, the diagnosis of highest certainty the rules apply,
    unless the latest diagnosis of the concept is one rule_effects.replacesPresentDiagnosis
    says it does not replace.
  */
  insertPositiveDiagnoses(
    trx: TrxOrDb,
    input: Pick<RuleRunnerInput, 'patient_id' | 'patient_encounter_id' | 'patient_age_determination'>,
    rules_result: string | ApplicableRule[],
  ): Promise<InsertDiagnosisResult[]> {
    if (isString(rules_result)) return Promise.resolve([])

    return pMap(diagnosisRulesByConcept(rules_result), async ({ highest, rules }) => {
      const matching_finding_ids = uniq(rules.flatMap((r) => r.matching_finding_ids))
      const diagnosis_node = diagnosisNodeOf(highest)
      const already_present_diagnosis = await latestDiagnosis(trx, input, highest)

      if (!replacesPresentDiagnosis(already_present_diagnosis, highest.rule_effect)) {
        assert(already_present_diagnosis)
        return {
          certainty: already_present_diagnosis.certainty,
          record_id: already_present_diagnosis.id,
          specific_snomed_concept: exists(diagnosis_node.specific_snomed_concept),
          result: 'already_present' as const,
        }
      }

      const inserted_diagnosis = await system_diagnosis_rules.insertOne(trx, {
        ...input,
        diagnosis_node,
        matching_finding_ids,
        rule_id: highest.id,
      })

      return {
        certainty: highest.rule_effect.certainty,
        record_id: inserted_diagnosis.record_id,
        specific_snomed_concept: exists(diagnosis_node.specific_snomed_concept),
        result: 'inserted' as const,
      }
    }).then(compact)
  },
  /*
    Rules a possible diagnosis out once the health worker has answered the check_for task it
    prompted. The task is named on the FindingsAdded of the submission that answered it, as
    when none of the remaining findings apply from the warning signs page. Nothing is ruled
    out while the latest diagnosis of the concept is anything but possible: a probable or
    definite diagnosis, whether inserted by this run's rules or by an earlier submission,
    stands, and an improbable one means the task was already answered.
  */
  async insertImprobable(
    trx: TrxOrDb,
    input: RuleRunnerInput,
    positive_diagnoses: InsertDiagnosisResult[],
  ): Promise<string> {
    const { task_description_completed } = input
    if (!task_description_completed) return 'No task completed'

    const task = getTaskById(task_description_completed)
    if (!task.rules_out_diagnosis) return `Task "${task_description_completed}" does not rule out a diagnosis`
    const { due_to } = task
    if (!(due_to.atom === 'diagnosis' && due_to.certainty_qualifier === 'possible')) {
      return `Task "${task_description_completed}" is not due to a possible diagnosis`
    }
    assert(isCheckFor(task.to_be_done), `Task "${task_description_completed}" due to a possible diagnosis is not a check_for task`)

    const { snomed_concept } = due_to

    const settled_by_this_submission = positive_diagnoses.find((diagnosis) =>
      diagnosis.specific_snomed_concept.name === snomed_concept.name &&
      CERTAINTY_ORDER[diagnosis.certainty] > CERTAINTY_ORDER.possible
    )
    if (settled_by_this_submission) {
      return `${snomed_concept.name} is ${settled_by_this_submission.certainty}, so not ruled out by task "${task_description_completed}"`
    }

    const latest_diagnosis = await EXPRESSION_BUILDERS.evaluation(
      trx,
      input,
      diagnosisToEvaluation({ snomed_concept }),
    )
      .select(['patient_records_aggregated.value', 'patient_evaluations.rule_id'])
      .orderBy('patient_records_aggregated.created_at', 'desc')
      .limit(1)
      .executeTakeFirst()
      .then(presentDiagnosis)

    if (!latest_diagnosis) return `No possible ${snomed_concept.name} diagnosis to rule out`
    if (latest_diagnosis.certainty !== 'possible') {
      return `${snomed_concept.name} is ${latest_diagnosis.certainty}, so not ruled out by task "${task_description_completed}"`
    }

    // While we do have record_ids of "No" records on hand, the health worker could have
    // entered "No" records at any point, so find every finding that could have contributed.
    const explicit_no_findings = await s_expression_evidence.evaluate(
      trx,
      input,
      {
        atom: 'or' as const,
        expressions: task.to_be_done.value.map((finding): Lang['finding'] => ({ ...finding, existence: 'No' })),
      },
    )
    assert(
      explicit_no_findings.satisfies,
      `Task "${task_description_completed}" was answered without any of its findings being recorded as No`,
    )

    // Ruling out the possible diagnosis is attributed to the rule that made it possible
    assert(
      latest_diagnosis.rule_id,
      `The possible ${snomed_concept.name} diagnosis ${latest_diagnosis.id} was not made by a system diagnosis rule, so ruling it out cannot be attributed to one`,
    )

    const improbable_diagnosis = await system_diagnosis_rules.insertOne(trx, {
      ...input,
      diagnosis_node: diagnosisToEvaluation({ snomed_concept, certainty_qualifier: 'improbable' }),
      matching_finding_ids: explicit_no_findings.contributing_records,
      rule_id: latest_diagnosis.rule_id,
    })

    return `Inserted 1 improbable diagnosis(es): ${improbable_diagnosis.record_id}`
  },
  async insertSystemDiagnosesIfNotAlreadyIdentified(
    trx: TrxOrDb,
    input: RuleRunnerInput,
  ): Promise<string> {
    const rules_result = await rules_with_evidence.getApplicableBasedOnNewRecords(trx, input, 'system_diagnosis_rule')
    const inserted_diagnoses = await system_diagnosis_rules.insertPositiveDiagnoses(trx, input, rules_result)

    const positive_message = inserted_diagnoses.length
      ? `Inserted ${inserted_diagnoses.length} diagnosis(es): ${inserted_diagnoses.map((d) => d.record_id).join(', ')}`
      : isString(rules_result)
      ? rules_result
      : 'No new system diagnoses to insert'

    if (!input.task_description_completed) return positive_message

    const improbable_message = await system_diagnosis_rules.insertImprobable(trx, input, inserted_diagnoses)
    return `${positive_message}\n${improbable_message}`
  },
}
