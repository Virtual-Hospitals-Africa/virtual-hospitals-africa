import { EnteredFinding, FindingToCheckFor, RulesDryRun, WarningSignWithMaybeRecord } from '../../types.ts'
import { parseSExpressionAsInsertableFinding } from '../../shared/parseSExpressionAsInsertableFinding.ts'
import { evaluationFullDisplay, findingFullDisplay } from '../../shared/patient_records.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { NoneOfTheAboveFindingsPostBody } from '../../shared/none_of_the_above_findings_post.ts'
import { TaskGroupsResponse, taskGroupsUrl } from '../../shared/task_groups.ts'
import uniq from '../../util/uniq.ts'
import { CheckedWarningSign, sameSign } from './shared.ts'
import { diagnosisToEvaluation, strongestDiagnosisEffect } from '../../shared/diagnosis.ts'
import { Lang } from '../../shared/s_expression_schemas.ts'

/*
  Follow ups accumulate across saves within a visit to the warning signs page,
  grouped by what caused them, mirroring how the additional tasks page groups
  check_for tasks by their due_to.

  A save raises a group for the sign itself and one for each diagnosis the sign would
  indicate, as the findings a diagnosis has us check for are due to the diagnosis rather
  than to the sign behind it.

  `key` is the sign's uniqueIdentifier rather than the finding's s_expression, as
  editing a sign (adding a finding site, say) changes its s_expression but should
  replace that sign's group rather than add another. A diagnosis's group is keyed by the
  sign's key and the diagnosed concept, so that saving the sign again replaces the groups
  its diagnoses raised before, including those it no longer indicates.
*/
export type FollowUpGroup = {
  key: string
  due_to: EnteredFinding
  saving?: boolean
  findings_to_check_for: FindingToCheckFor[]
}

export const EMPTY_RULES_DRY_RUN: RulesDryRun = {
  findings_to_check_for: [],
  would_indicate_diagnoses: [],
  would_indicate_priority: null,
}

const DIAGNOSIS_KEY_PREFIX = '.diagnosis.'

/*
  Folding a sign's own group in first sweeps the diagnosis groups of its previous save,
  so the diagnosis groups folded in after it are the ones this save indicates.
*/
export function accumulateFollowUps(
  groups: FollowUpGroup[],
  { key, due_to, findings_to_check_for }: {
    key: string
    due_to: EnteredFinding | null
    findings_to_check_for: FindingToCheckFor[]
  },
): FollowUpGroup[] {
  const without_sign = groups.filter((group) => group.key !== key && !group.key.startsWith(key + DIAGNOSIS_KEY_PREFIX))
  if (!due_to || !findings_to_check_for.length) return without_sign
  return [...without_sign, { key, due_to, findings_to_check_for }]
}

/*
  A diagnosis the sign would indicate, as the pipeline would record it: one per concept at
  the highest certainty any applicable rule gives it, displayed as the diagnosis itself
  would be, "Anaphylaxis Diagnosis: Possible diagnosis".
*/
export function indicatedDiagnosisNode(diagnosis: RulesDryRun['would_indicate_diagnoses'][number]['diagnosis']): Lang['diagnosis'] {
  const { snomed_concept, certainty } = strongestDiagnosisEffect(diagnosis)
  return {
    atom: 'diagnosis',
    snomed_concept: { atom: 'snomed_concept', name: snomed_concept.name, category: snomed_concept.category },
    certainty_qualifier: certainty,
  }
}

export function asIndicatedDiagnosis(diagnosis: RulesDryRun['would_indicate_diagnoses'][number]['diagnosis']): EnteredFinding {
  const node = indicatedDiagnosisNode(diagnosis)
  return {
    s_expression: inverseSExpression(node),
    display: evaluationFullDisplay(diagnosisToEvaluation(node)),
  }
}

// The group for one of a sign's indicated diagnoses, to fold in after the sign's own group
export function indicatedDiagnosisFollowUp(
  sign_key: string,
  { diagnosis, findings_to_check_for }: RulesDryRun['would_indicate_diagnoses'][number],
): { key: string; due_to: EnteredFinding; findings_to_check_for: FindingToCheckFor[] } {
  return {
    key: `${sign_key}${DIAGNOSIS_KEY_PREFIX}${strongestDiagnosisEffect(diagnosis).snomed_concept.id}`,
    due_to: asIndicatedDiagnosis(diagnosis),
    findings_to_check_for,
  }
}

export function followUpDisplay(s_expression: string): string {
  return findingFullDisplay(parseSExpressionAsInsertableFinding(s_expression))
}

/*
  A follow up becomes a sign so that checking it behaves exactly like checking a warning
  sign: it joins the checked signs, opens the finding modal, is posted on save and is
  submitted with the page. It has no priority of its own.
*/
export function asFollowUpSign(finding: FindingToCheckFor): WarningSignWithMaybeRecord {
  const display = followUpDisplay(finding.s_expression)
  const { existing_record } = finding
  return {
    category: 'Follow up',
    name: display,
    description: null,
    clinical_finding_s_expression: finding.s_expression,
    predefined_attributes: finding.predefined_attributes,
    relevant_qualifiers: finding.relevant_qualifiers,
    onset_required: finding.onset_required,
    existing_record: existing_record
      ? {
        id: existing_record.id,
        existence: existing_record.existence,
        augmented: existing_record.existence === 'Yes' && existing_record.s_expression !== finding.s_expression
          ? { s_expression: existing_record.s_expression, display: followUpDisplay(existing_record.s_expression) }
          : undefined,
      }
      : undefined,
  }
}

/*
  A follow up already recorded as Yes in this encounter starts out checked, entered as it
  was recorded so that opening it shows any qualifiers added at the time.
*/
export function asCheckedFollowUpSign(finding: FindingToCheckFor): CheckedWarningSign | null {
  const { existing_record } = finding
  if (existing_record?.existence !== 'Yes') return null
  const sign = asFollowUpSign(finding)
  return {
    ...sign,
    entered: sign.existing_record?.augmented || { s_expression: finding.s_expression, display: sign.name },
    saving: false,
  }
}

function normalized(s_expression: string): string {
  return inverseSExpression(parseSExpressionAsInsertableFinding(s_expression))
}

/*
  The checked sign standing for a follow up, if any: the follow up itself when it was checked,
  whatever qualifiers the finding modal then added to what was entered. A follow up may also
  coincide with a warning sign already checked in the tables (the insect bite that prompted
  checking for anaphylaxis is itself listed), so match too on what was entered.
*/
export function findCheckedFollowUp(
  checked_signs: CheckedWarningSign[],
  finding: FindingToCheckFor,
): CheckedWarningSign | undefined {
  const target = normalized(finding.s_expression)
  const follow_up_sign = asFollowUpSign(finding)
  return checked_signs.find((sign) =>
    sameSign(sign, follow_up_sign) ||
    (finding.existing_record && sign.existing_record?.id === finding.existing_record.id) ||
    normalized(sign.entered.s_expression) === target
  )
}

export function isUnanswered(checked_signs: CheckedWarningSign[], finding: FindingToCheckFor): boolean {
  return !finding.existing_record && !findCheckedFollowUp(checked_signs, finding)
}

/*
  One request per task with follow ups still unanswered, listing the positive findings the
  backend will record as negatives. A finding checked for by two tasks is sent with both.
  The backend records nothing for a finding that has since gained a record, so posting the
  requests one after another never records the same finding twice.
*/
export function noneOfTheAboveRequests(
  groups: FollowUpGroup[],
  checked_signs: CheckedWarningSign[],
): NoneOfTheAboveFindingsPostBody[] {
  const by_task = new Map<string, Set<string>>()
  for (const group of groups) {
    for (const finding of group.findings_to_check_for) {
      if (!isUnanswered(checked_signs, finding)) continue
      for (const task_id of finding.task_ids) {
        const s_expressions = by_task.get(task_id) || new Set<string>()
        s_expressions.add(finding.s_expression)
        by_task.set(task_id, s_expressions)
      }
    }
  }
  return [...by_task.entries()].map(([task_description, s_expressions]) => ({
    task_description,
    s_expressions: `(${[...s_expressions].join(' ')})`,
  }))
}

export type FollowUpRoutes = {
  await_rules_processed: string // .../open_encounter/await_rules_processed
  task_groups: string // .../open_encounter/task_groups
}

// The tasks the groups check for, answered or not
export function knownTaskIds(groups: FollowUpGroup[]): string[] {
  return uniq(groups.flatMap((group) => group.findings_to_check_for.flatMap((finding) => finding.task_ids)))
}

/*
  The open check_for groups the rules have raised that the page doesn't show yet: once every
  listener has run, so that a rule a No satisfied (an (and X (no Y)) task, a possible diagnosis
  ruled out) has had its say, the groups of the tasks not among `known_task_ids`.
*/
export async function fetchNewFollowUpGroups(routes: FollowUpRoutes, known_task_ids: string[]): Promise<FollowUpGroup[]> {
  const processed = await fetch(routes.await_rules_processed, { headers: { accept: 'application/json' } })
  if (!processed.ok) throw new Error(`await_rules_processed responded ${processed.status}: ${await processed.text()}`)

  const response = await fetch(taskGroupsUrl(routes.task_groups, { type: 'check_for', status: 'open', omit: known_task_ids }), {
    headers: { accept: 'application/json' },
  })
  if (!response.ok) throw new Error(`task_groups responded ${response.status}: ${await response.text()}`)
  const { groups }: TaskGroupsResponse = await response.json()
  return groups
}

/*
  Folds in the groups fetchNewFollowUpGroups found. The page may have learnt of some of their
  tasks while the request was in flight, from a dry run say, so a finding is only added when a
  task checking for it is still unknown, and a group only when something is left of it and the
  page doesn't already hold one with its key.
*/
export function withNewFollowUpGroups(groups: FollowUpGroup[], new_groups: FollowUpGroup[]): FollowUpGroup[] {
  const known_task_ids = new Set(knownTaskIds(groups))
  const keys = new Set(groups.map((group) => group.key))
  const additions = new_groups
    .filter((group) => !keys.has(group.key))
    .map((group) => ({
      ...group,
      findings_to_check_for: group.findings_to_check_for.filter((finding) => finding.task_ids.some((task_id) => !known_task_ids.has(task_id))),
    }))
    .filter((group) => group.findings_to_check_for.length)
  return [...groups, ...additions]
}
