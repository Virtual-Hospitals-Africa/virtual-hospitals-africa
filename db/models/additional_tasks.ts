import { pMap } from '../../util/inParallel.ts'
import type { FollowUpGroupStatus } from '../../shared/task_groups.ts'
import { patient_evaluations } from './patient_evaluations.ts'

import { buildExpression } from './s_expression.ts'
import generateUUID from '../../util/uuid.ts'
import { rule_effects } from './rule_effects.ts'
import {
  ApplicableRule,
  EnteredFinding,
  FindingRelatedModifiers,
  FindingToCheckFor,
  NewRecordsToConsiderWithSatisfyingDueToIds,
  RecordValueMeasurement,
  RenderedEvaluationRelativeToHealthWorker,
  RenderedFindingRelativeToHealthWorker,
  RenderedPatientEncounter,
  RenderedTaskToBeDone,
  TaskGroup,
  TrxOrDbOrQueryCreator,
} from '../../types.ts'
import { exists } from '../../util/exists.ts'
import { jsonArrayFrom, literalString, success_true } from '../helpers.ts'
import { snomed_predefined_attributes } from './snomed_predefined_attributes.ts'
import { snomed_relevant_qualifiers } from './snomed_relevant_qualifiers.ts'
import { snomed_onset_required } from './snomed_onset_required.ts'
import assertHasProperty from '../../util/assertHasProperty.ts'
import { arrayIsEmpty } from '../../util/arraySize.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { promiseProps } from '../../util/promiseProps.ts'
import matching from '../../util/matching.ts'
import { groupBy } from '../../util/groupBy.ts'
import { patient_record_providers } from './patient_record_providers.ts'
import { ACTION_STATUS, DONE, DUE_TO, RELATIONSHIP, TO_BE_DONE } from '../../shared/snomed_concepts.ts'
import { assert } from 'std/assert/assert.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { asNormalFormSExpression, formatRecord, toDisplayableRecord } from '../../shared/patient_records.ts'
import { patient_findings } from './patient_findings.ts'
import {
  Lang,
  MatchingFinding,
  QueryableEvidenceNode,
  ToBeDone,
  ToBeDoneProcedureCheckFor,
  ToBeDoneProcedureLink,
  ToBeDoneProcedureMeasurements,
  ToBeDoneProcedureProcedure,
} from '../../shared/s_expression_schemas.ts'
import compactMap from '../../util/compactMap.ts'
import isString from '../../util/isString.ts'

import compact from '../../util/compact.ts'

import uniq from '../../util/uniq.ts'
import { rules_with_evidence } from './rules_with_evidence.ts'
import { getTaskById, recordedAtVitals } from '../../shared/tasks.ts'
import isObjectLike from '../../util/isObjectLike.ts'
import { patient_procedures } from './patient_procedures.ts'
import { humanReadableJson } from '../../util/humanReadableJson.ts'

import sortBy from '../../util/sortBy.ts'
import { assertUnreachable } from '../../util/assertUnreachable.ts'

type TaskToInsert = {
  id: string
  description: string
  matching_finding_ids: string[]
  procedure_id: string | null
  due_to: QueryableEvidenceNode
  to_be_done: ToBeDone
}

function isLink(to_be_done: ToBeDone): to_be_done is ToBeDoneProcedureLink {
  return isObjectLike(to_be_done.value) && to_be_done.value.atom === 'link'
}

function isProcedure(to_be_done: ToBeDone): to_be_done is ToBeDoneProcedureProcedure {
  return isObjectLike(to_be_done.value) && to_be_done.value.atom === 'snomed_concept'
}

export function isCheckFor(to_be_done: ToBeDone): to_be_done is ToBeDoneProcedureCheckFor {
  return Array.isArray(to_be_done.value) && to_be_done.value[0].atom === 'finding'
}

export function isMeasurements(to_be_done: ToBeDone): to_be_done is ToBeDoneProcedureMeasurements {
  return Array.isArray(to_be_done.value) && to_be_done.value[0].atom === 'measurement'
}

/*
  For each s_expression (keyed to its parsed node), the most recently recorded finding in
  this encounter satisfying it, including negative findings. Rows carry the s_expression
  they were found for alongside the full patient_findings row.
*/
export function existingFindingsMatching(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, patient_encounter_id, nodes }: {
    patient_id: string
    patient_encounter_id: string
    nodes: Map<string, Lang['measurement'] | MatchingFinding | Lang['finding']>
  },
) {
  if (!nodes.size) return Promise.resolve([])

  const existing_findings_query = trx.with('existing_findings', (qb) => {
    const [first, ...others] = nodes.entries().map(([s_expression, node]) =>
      qb.selectNoFrom([
        literalString(s_expression)
          .as('s_expression'),
        buildExpression(
          trx,
          { patient_id, patient_encounter_id },
          node,
        )
          .orderBy('patient_records_aggregated.created_at', 'desc')
          .limit(1)
          .as('finding_id'),
      ])
    )

    return others.reduce(
      (acc, curr) => acc.unionAll(curr),
      first,
    )
  })
    .selectFrom('existing_findings')
    .innerJoin(
      patient_findings.baseQuery(trx, { include_negative: true }).as('join_against'),
      'join_against.id',
      'existing_findings.finding_id',
    )
    .select('existing_findings.s_expression')
    .selectAll('join_against')

  return existing_findings_query.execute()
}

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
      jsonArrayFrom(snomed_predefined_attributes.attributesInAnyGroup(trx, { snomed_concept })).as('predefined_attributes'),
      jsonArrayFrom(snomed_relevant_qualifiers.baseQuery(trx, { snomed_concept })).as('relevant_qualifiers'),
      eb.exists(snomed_onset_required.baseQuery(trx, { snomed_concept })).$castTo<boolean>().as('onset_required'),
    ]).executeTakeFirstOrThrow()
    return [s_expression, row]
  })
  return new Map(entries)
}

/*
  Each check_for finding annotated with the tasks checking for it, its modifiers and the record
  already made for it in this encounter, if any. Used by the rules dry run for the warning signs
  page's follow ups, and by followUpGroups for the additional tasks page's.
*/
export async function findingsToCheckFor(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, patient_encounter_id, nodes, task_ids_by_s_expression }: {
    patient_id: string
    patient_encounter_id: string
    // The check_for findings by s_expression. The same finding may be checked for by more than one task
    nodes: Map<string, Lang['finding']>
    task_ids_by_s_expression: Map<string, string[]>
  },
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

// Each applicable task rule as the task it would insert, with the procedure already done for it, if any
function tasksToInsert(
  trx: TrxOrDbOrQueryCreator,
  patient: { patient_id: string; patient_encounter_id: string },
  applicable_rules: ApplicableRule[],
): Promise<TaskToInsert[]> {
  return pMap(applicable_rules, async ({ rule_effect, ...applicable_rule }) => {
    assertEquals(rule_effect.type, 'task')
    const { to_be_done } = getTaskById(applicable_rule.id)

    const existing_procedure = await buildExpression(
      trx,
      patient,
      to_be_done,
    ).limit(1).executeTakeFirst()

    return {
      ...applicable_rule,
      procedure_id: existing_procedure?.id || null,
      to_be_done,
    }
  }).then(compact)
}

export const additional_tasks = {
  async getTasksToInsertUsingPreComputedTables(
    trx: TrxOrDbOrQueryCreator,
    new_records: NewRecordsToConsiderWithSatisfyingDueToIds,
  ): Promise<string | TaskToInsert[]> {
    const applicable_rules = await rules_with_evidence.getApplicableBasedOnNewRecords(trx, new_records, 'task')
    if (isString(applicable_rules)) return applicable_rules
    return tasksToInsert(trx, new_records, applicable_rules)
  },
  async insertTasksIfNotAlreadyIdentified(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, patient_encounter_id, patient_age_determination, records }: NewRecordsToConsiderWithSatisfyingDueToIds,
  ) {
    const applicable_rules = await rules_with_evidence.getApplicableBasedOnNewRecords(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      records,
    }, 'task')
    if (isString(applicable_rules)) return applicable_rules
    return additional_tasks.insertForRules(trx, { patient_id, patient_encounter_id }, applicable_rules)
  },

  // Inserts the task of each applicable task rule, unless rule_effects.alreadyPresent says the encounter has it
  async insertForRules(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, patient_encounter_id }: { patient_id: string; patient_encounter_id: string },
    applicable_rules: ApplicableRule[],
  ): Promise<string> {
    const task_rules = applicable_rules.filter((rule) => rule.rule_effect.type === 'task')
    const present = await rule_effects.alreadyPresent(trx, { patient_id, patient_encounter_id, rules: task_rules })
    const tasks_to_insert = await tasksToInsert(
      trx,
      { patient_id, patient_encounter_id },
      task_rules.filter((rule) => !present.has(rule.id)),
    )

    const results = await pMap(tasks_to_insert, async (task) => {
      const evaluation_id = generateUUID()
      const relations = uniq(task.matching_finding_ids).map((finding_id) => ({
        id: generateUUID(),
        source_id: evaluation_id,
        destination_id: finding_id,
      }))

      await patient_evaluations.insertOneNestedQuery(
        trx,
        {
          evaluation_id,
          patient_id,
          patient_encounter_id,
          by_system: true,
          // A task's id is the id of the rule that made it
          rule_id: task.id,
          evaluation: `(evaluation ${ACTION_STATUS.s_expression} ${TO_BE_DONE.s_expression})`,
          value: {
            type: 'task' as const,
            task_id: task.id,
          },
        },
      ).with(
        'inserting_relation_patient_records',
        (qb) =>
          qb.insertInto('patient_records').values(relations.map(({ id }) => ({
            id,
            patient_id,
            patient_encounter_id,
            root_snomed_concept_id: RELATIONSHIP.id,
            specific_snomed_concept_id: DUE_TO.id,
          }))),
      ).with(
        'inserting_relations',
        (qb) => qb.insertInto('patient_record_relations').values(relations),
      ).selectNoFrom([
        success_true,
      ]).executeTakeFirstOrThrow()

      return task.description
    })

    const inserted = results.filter((r) => r != null)
    return inserted.length ? `Inserted ${inserted.length} task(s): ${inserted.join(', ')}` : 'No new tasks to insert'
  },
  async getTasksGroups(
    trx: TrxOrDbOrQueryCreator,
    { health_worker_id, encounter }: {
      health_worker_id: string
      encounter: RenderedPatientEncounter
    },
  ): Promise<{
    evaluation_ids: string[]
    task_groups: TaskGroup[]
    /*
      The tasks checking for each check_for finding, by its s_expression. A finding two tasks
      check for is listed in only one of task_groups, so this is where the other task is kept.
    */
    check_for_task_ids_by_s_expression: Map<string, string[]>
    // The evaluations of the tasks asking for each measurement, by its s_expression
    measure_task_evaluation_ids_by_s_expression: Map<string, string[]>
  }> {
    const { patient, patient_encounter_id } = encounter
    const patient_id = patient.id

    const evaluations = await patient_evaluations.findAll(trx, {
      patient_id,
      patient_encounter_id,
      s_expression: `(evaluation ${ACTION_STATUS.s_expression} ${TO_BE_DONE.s_expression})`,
    })

    const check_for_task_ids_by_s_expression = new Map<string, string[]>()
    const measure_task_evaluation_ids_by_s_expression = new Map<string, string[]>()
    if (arrayIsEmpty(evaluations)) {
      return { evaluation_ids: [], task_groups: [], check_for_task_ids_by_s_expression, measure_task_evaluation_ids_by_s_expression }
    }

    const task_atom_order = { 'link': 0, 'procedure': 1, 'finding': 2, 'measurement': 3 }

    const evaluations_with_proto_tasks = sortBy(
      evaluations.map((evaluation) => {
        assert(evaluation.value)
        assert(evaluation.value.type === 'task')
        const task = getTaskById(evaluation.value.task_id)
        return { ...evaluation, task }
      }),
      ({ task }) => task_atom_order[task.to_be_done.atom],
      ({ task }) => task.description,
    )

    const s_expression_to_existing_findings = new Map<string, Lang['measurement'] | MatchingFinding>()
    const s_expression_to_already_done = new Map<string, ToBeDone>()
    for (const { task } of evaluations_with_proto_tasks) {
      const value = task.to_be_done.value satisfies
        | Lang['snomed_concept']
        | Lang['link']
        | Lang['measurement'][]
        | MatchingFinding[]

      if (Array.isArray(value)) {
        // Compiler needed some extra convincing 🙃
        const finding_and_measurements: Lang['measurement'][] | MatchingFinding[] = value
        for (const finding_or_measurement of finding_and_measurements) {
          const s_expression = inverseSExpression(finding_or_measurement)
          s_expression_to_existing_findings.set(s_expression, finding_or_measurement)
          if (finding_or_measurement.atom === 'finding') {
            check_for_task_ids_by_s_expression.set(
              s_expression,
              uniq([...(check_for_task_ids_by_s_expression.get(s_expression) || []), task.description]),
            )
          }
        }
      } else if (value.atom === 'snomed_concept') {
        const s_expression = inverseSExpression(task.to_be_done)
        s_expression_to_already_done.set(s_expression, task.to_be_done)
      } else {
        assertEquals(value.atom, 'link')
      }
    }

    function existingFindings() {
      return existingFindingsMatching(trx, { patient_id, patient_encounter_id, nodes: s_expression_to_existing_findings })
    }

    function alreadyDone() {
      if (!s_expression_to_already_done.size) return Promise.resolve([])

      const already_done_query = trx.with('already_done', (qb) => {
        const [first, ...others] = s_expression_to_already_done.entries().map(([s_expression, node]) =>
          qb.selectNoFrom([
            literalString(s_expression)
              .as('s_expression'),
            buildExpression(
              trx,
              { patient_id, patient_encounter_id },
              node,
            )
              .orderBy('patient_records_aggregated.created_at', 'desc')
              .limit(1)
              .as('procedure_id'),
          ])
        )

        return others.reduce(
          (acc, curr) => acc.unionAll(curr),
          first,
        )
      })
        .selectFrom('already_done')
        .innerJoin(
          patient_procedures.baseQuery(trx, {}).as('join_against'),
          'join_against.id',
          'already_done.procedure_id',
        )
        .select('already_done.s_expression')
        .selectAll('join_against')

      return already_done_query.execute()
    }

    const due_to_record_ids = evaluations.flatMap((evaluation) =>
      evaluation.destination_relations.map((destination_relation) => {
        assertEquals(
          destination_relation.relation_name,
          DUE_TO.name,
        )
        return destination_relation.id
      })
    )

    const { already_done, existing_findings, due_to_findings, due_to_evaluations } = await promiseProps({
      already_done: alreadyDone().then((procedures) =>
        patient_record_providers.hydrateIntermediateRecords(trx, {
          records: procedures.map(formatRecord),
          encounter,
          health_worker_id,
        })
      ),
      existing_findings: existingFindings().then((findings) =>
        patient_record_providers.hydrateIntermediateRecords(trx, {
          records: findings.map(formatRecord),
          encounter,
          health_worker_id,
        })
      ),
      due_to_findings: patient_findings.getByIds(trx, due_to_record_ids, { include_invalid: true, include_negative: true }).then((findings) =>
        patient_record_providers.hydrateIntermediateRecords(trx, {
          records: findings,
          encounter,
          health_worker_id,
        })
      ),
      due_to_evaluations: patient_evaluations.getByIds(trx, due_to_record_ids, { include_invalid: true }).then((evaluations) =>
        patient_record_providers.hydrateIntermediateRecords(trx, {
          records: evaluations,
          encounter,
          health_worker_id,
        })
      ) satisfies Promise<RenderedEvaluationRelativeToHealthWorker[]>,
    })

    const task_group_map = groupBy(
      evaluations_with_proto_tasks,
      (evaluation) => evaluation.destination_relations.map((relation) => relation.id).join(';'),
    )

    const evaluation_ids: string[] = []
    const unsorted_task_groups_with_potentially_duplicative_findings: TaskGroup[] = []

    for (const [record_ids_joined, evaluations] of task_group_map) {
      const due_to = record_ids_joined.split(';').map((record_id) =>
        exists(
          due_to_findings.find(matching({ id: record_id })) ||
            due_to_evaluations.find(matching({ id: record_id })),
        )
      )

      const tasks: RenderedTaskToBeDone[] = evaluations.flatMap((evaluation): RenderedTaskToBeDone[] => {
        evaluation_ids.push(evaluation.id)
        const { to_be_done } = evaluation.task

        if (isLink(to_be_done)) {
          return [to_be_done.value]
        }

        if (isProcedure(to_be_done)) {
          const { displays } = formatRecord(toDisplayableRecord(to_be_done))
          const s_expression = inverseSExpression(to_be_done)
          // const existing_procedure: null | RenderedProcedureRelativeToHealthWorker = already_done.find(matching({ s_expression })) || null
          const existing_record = already_done.find(matching({ s_expression })) || null
          return [{
            ...to_be_done,
            displays,
            s_expression,
            existing_record,
            description: evaluation.task.description,
          }]
        }

        if (isCheckFor(to_be_done)) {
          return compactMap(to_be_done.value, (finding) => {
            const s_expression = inverseSExpression(finding)
            const { displays } = formatRecord(toDisplayableRecord(finding))
            const existing_record: null | RenderedFindingRelativeToHealthWorker = existing_findings.find(matching({ s_expression })) || null

            return {
              ...finding,
              displays,
              s_expression,
              existing_record,
              description: evaluation.task.description,
            }
          })
        }

        if (isMeasurements(to_be_done)) {
          return compactMap(to_be_done.value, (measurement) => {
            const s_expression = inverseSExpression(measurement)
            const { displays } = formatRecord(toDisplayableRecord(measurement))
            measure_task_evaluation_ids_by_s_expression.set(
              s_expression,
              uniq([...(measure_task_evaluation_ids_by_s_expression.get(s_expression) || []), evaluation.id]),
            )

            return {
              ...measurement,
              displays,
              s_expression,
              existing_record: existingMeasurement(),
              description: evaluation.task.description,
            }

            function existingMeasurement() {
              const existing_record: null | RenderedFindingRelativeToHealthWorker = existing_findings.find(matching({ s_expression })) || null
              if (!existing_record) return null
              assert(isMeasurement(existing_record))
              return existing_record
            }
          })
        }

        throw new Error(`to_be_done unclear ${humanReadableJson(to_be_done)}`)
      })

      const completed = tasks.every((task) => task.atom === 'link' || task.existing_record)

      unsorted_task_groups_with_potentially_duplicative_findings.push({
        due_to,
        completed,
        tasks: sortBy(
          tasks,
          (task) => task.existing_record ? 1 : 0,
          (task) => task.atom === 'link' ? '' : task.description,
        ),
      })
    }

    const task_groups_complete_first_with_potentially_duplicative_findings = sortBy(
      unsorted_task_groups_with_potentially_duplicative_findings,
      (task_group) => task_group.completed ? 0 : 1,
    )

    const seen_finding_s_expressions = new Set<string>()
    const task_groups_complete_first = task_groups_complete_first_with_potentially_duplicative_findings.map((task_group) => ({
      ...task_group,
      tasks: task_group.tasks.filter((task) => {
        switch (task.atom) {
          case 'link':
          case 'procedure':
            return true
          case 'finding':
          case 'measurement': {
            if (seen_finding_s_expressions.has(task.s_expression)) {
              return false
            }
            seen_finding_s_expressions.add(task.s_expression)
            return true
          }
          default:
            return assertUnreachable(task)
        }
      }),
    }))

    // incomplete first
    return {
      evaluation_ids,
      task_groups: task_groups_complete_first.toReversed(),
      check_for_task_ids_by_s_expression,
      measure_task_evaluation_ids_by_s_expression,
    }
  },
  /*
    The measure tasks the vitals page asks for: those open, or answered at the vitals step, so a
    return to the page shows what was recorded. A measurement one of the page's own inputs asks
    for (blood oxygen saturation, blood glucose) is answered by that input, so isn't asked twice.
    The vitals submission marks the evaluation_ids done.
  */
  async vitalsMeasureTasks(
    trx: TrxOrDbOrQueryCreator,
    { health_worker_id, encounter, vital_input_concept_names }: {
      health_worker_id: string
      encounter: RenderedPatientEncounter
      vital_input_concept_names: string[]
    },
  ): Promise<{ tasks: (RenderedTaskToBeDone & { atom: 'measurement' })[]; evaluation_ids: string[] }> {
    const { task_groups, measure_task_evaluation_ids_by_s_expression } = await additional_tasks.getTasksGroups(trx, { health_worker_id, encounter })
    const tasks = task_groups
      .flatMap((group) => group.tasks)
      .filter((task): task is RenderedTaskToBeDone & { atom: 'measurement' } => task.atom === 'measurement')
      .filter((task) => !vital_input_concept_names.includes(task.snomed_concept.name))
      .filter((task) => !task.existing_record || recordedAtVitals(task))
    return {
      tasks,
      evaluation_ids: uniq(tasks.flatMap((task) => measure_task_evaluation_ids_by_s_expression.get(task.s_expression) || [])),
    }
  },
  /*
    The encounter's check_for tasks as the follow up groups the warning signs page shows (see
    islands/WarningSigns/follow_ups.ts): one per record the tasks are due to, listing each finding
    with the tasks checking for it and the record this encounter already made for it, if any. A
    task already answered is listed too, its findings showing as answered.

    `omit_task_ids` leaves out the tasks the caller already shows: a finding is left out when
    every task checking for it is omitted, and a group with nothing left is dropped. `status`
    keeps only the groups with a finding still unanswered (open) or with none (closed).
  */
  async followUpGroups(
    trx: TrxOrDbOrQueryCreator,
    { health_worker_id, encounter, omit_task_ids = [], status = 'all' }: {
      health_worker_id: string
      encounter: RenderedPatientEncounter
      omit_task_ids?: string[]
      status?: FollowUpGroupStatus
    },
  ): Promise<{ key: string; due_to: EnteredFinding; findings_to_check_for: FindingToCheckFor[] }[]> {
    const { task_groups, check_for_task_ids_by_s_expression } = await additional_tasks.getTasksGroups(trx, { health_worker_id, encounter })

    const omitted = new Set(omit_task_ids)
    const checkedForByAnotherTask = (s_expression: string) =>
      exists(check_for_task_ids_by_s_expression.get(s_expression)).some((task_id) => !omitted.has(task_id))

    const check_for_by_group = task_groups.map((group) => ({
      group,
      tasks: group.tasks.filter((task): task is Extract<RenderedTaskToBeDone, { atom: 'finding' }> =>
        task.atom === 'finding' && checkedForByAnotherTask(task.s_expression)
      ),
    })).filter(({ tasks }) => tasks.length)

    const nodes = new Map<string, Lang['finding']>()
    for (const { tasks } of check_for_by_group) {
      for (const { description: _description, displays: _displays, s_expression, existing_record: _existing_record, ...node } of tasks) {
        nodes.set(s_expression, node)
      }
    }

    const findings = await findingsToCheckFor(trx, {
      patient_id: encounter.patient.id,
      patient_encounter_id: encounter.patient_encounter_id,
      nodes,
      task_ids_by_s_expression: check_for_task_ids_by_s_expression,
    })
    const by_s_expression = new Map(findings.map((finding) => [finding.s_expression, finding]))

    const groups = check_for_by_group.map(({ group, tasks }) => ({
      key: group.due_to.map((record) => record.id).join(';'),
      due_to: {
        s_expression: group.due_to.map((record) => asNormalFormSExpression(record)).join(' '),
        display: group.due_to.map((record) => record.displays.full).join(', '),
      },
      findings_to_check_for: tasks.map((task) => exists(by_s_expression.get(task.s_expression))),
    }))
    if (status === 'all') return groups
    return groups.filter((group) => group.findings_to_check_for.some((finding) => !finding.existing_record) === (status === 'open'))
  },
  /*
    Marks a task done from a procedure other than the additional tasks page, as when the
    health worker says none of a check_for task's findings apply from the warning signs
    page. The task's evaluation is materialised asynchronously once the record it is due to
    has been tagged, so it may not exist yet, in which case this throws rather than silently
    leaving the task open. Should the pipeline have materialised the task more than once,
    every evaluation is marked done.

    The DONE relations are a record of who answered the task and when. Nothing downstream
    relies on them: a check_for task shows as complete once every finding it asks about has
    a record, and the diagnosis rules learn of the task from the task_description_completed
    on the FindingsAdded the answering submission dispatches.
  */
  async markTaskDone(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, patient_encounter_id, procedure_id, task_description }: {
      patient_id: string
      patient_encounter_id: string
      procedure_id: string
      task_description: string
    },
  ): Promise<{ evaluation_ids: string[]; message: string }> {
    const evaluations = await trx.selectFrom('patient_record_tasks')
      .innerJoin('patient_records', 'patient_records.id', 'patient_record_tasks.id')
      .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_records.id')
      .leftJoin(
        (eb) =>
          eb.selectFrom('patient_record_relations')
            .innerJoin('patient_records as done_records', 'done_records.id', 'patient_record_relations.id')
            .where('patient_record_relations.source_id', '=', procedure_id)
            .where('done_records.specific_snomed_concept_id', '=', DONE.id)
            .select('patient_record_relations.destination_id')
            .as('already_done'),
        (join) => join.onRef('already_done.destination_id', '=', 'patient_record_tasks.id'),
      )
      .where('patient_records.patient_encounter_id', '=', patient_encounter_id)
      .where('patient_record_tasks.task_id', '=', task_description)
      .select(['patient_record_tasks.id', 'already_done.destination_id as already_done'])
      .execute()

    assert(
      evaluations.length,
      `No evaluation for task "${task_description}" in encounter ${patient_encounter_id}. The task pipeline for the record it is due to may not have run yet`,
    )

    const evaluation_ids = compactMap(evaluations, (evaluation) => !evaluation.already_done && evaluation.id)
    if (!evaluation_ids.length) {
      return { evaluation_ids, message: `Task "${task_description}" was already marked done by procedure ${procedure_id}` }
    }

    await additional_tasks.procedureCompletedTasks(trx, {
      patient_id,
      patient_encounter_id,
      procedure_id,
      evaluation_ids,
    })
    return { evaluation_ids, message: `Marked task "${task_description}" done by procedure ${procedure_id}` }
  },
  /*
    Records the DONE relations tying a procedure to the task evaluations it completed. No event
    is dispatched: see markTaskDone.
  */
  async procedureCompletedTasks(
    trx: TrxOrDbOrQueryCreator,
    { procedure_id, evaluation_ids, patient_id, patient_encounter_id }: {
      procedure_id: string
      evaluation_ids: string[]
      patient_id: string
      patient_encounter_id: string
    },
  ) {
    if (!evaluation_ids.length) return

    const relations = evaluation_ids.map((evaluation_id) => ({
      id: generateUUID(),
      source_id: procedure_id,
      destination_id: evaluation_id,
    }))

    await trx.with(
      'inserting_relation_patient_records',
      (qb) =>
        qb.insertInto('patient_records').values(relations.map(({ id }) => ({
          id,
          patient_id,
          patient_encounter_id,
          root_snomed_concept_id: ACTION_STATUS.id,
          specific_snomed_concept_id: DONE.id,
        }))),
    ).with(
      'inserting_relations',
      (qb) => qb.insertInto('patient_record_relations').values(relations),
    ).selectNoFrom([
      success_true,
    ]).executeTakeFirstOrThrow()
  },
}

function isMeasurement(finding: RenderedFindingRelativeToHealthWorker): finding is RenderedFindingRelativeToHealthWorker & { value: RecordValueMeasurement } {
  return finding.value?.type === 'measurement'
}
