import { afterAll, describe, it } from 'std/testing/bdd.ts'
import { normalForm, parseWithSchema } from '../../shared/s_expression.ts'
import { TASKS_LISP } from '../../s_expression/tasks.ts'
import {
  finding_site_findings,
  insertable_finding_base,
  type Lang,
  system_diagnosis_rule,
  system_priority_evaluation,
  task,
} from '../../shared/s_expression_schemas.ts'
import db from '../../db/db.ts'
import { collect, filter } from '../../util/inParallel.ts'
import { assertArrayEmpty } from '../../util/arraySize.ts'
import { SYSTEM_PRIORITY_EVALUATIONS_LISP } from '../../s_expression/system_priority_evaluations.ts'
import { SYSTEM_DIAGNOSIS_RULES_LISP } from '../../s_expression/system_diagnosis_rules.ts'
import { parseFindingSiteFindingsLispFile, parseLispFile, walkDirectory } from '../../s_expression/compile.ts'
import { FINDING_SITE_FINDINGS_LISP } from '../../s_expression/finding_site_findings.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { allEvidenceToLookFor, allPositiveEvidenceToLookFor, type EvidenceNode } from '../../db/models/s_expression_evidence.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { ALL_ASSESSMENT_OPTIONS_PARSED, VITALS_COMPUTED_SNOMED_CONCEPT_NAMES, VITALS_SHARED_SNOMED_CONCEPT_NAMES } from '../../shared/vitals.ts'
import { isCheckFor, isMeasurements } from '../../db/models/additional_tasks.ts'
import compactMap from '../../util/compactMap.ts'
import { allConceptsToLookFor } from '../../shared/s_expression_concepts.ts'
import { conceptDoesNotExist } from '../../db/models/snomed_concept_exists.ts'
import { WARNING_SIGNS } from '../../shared/warning_signs.ts'
import { COMMON_SYMPTOMS } from '../../shared/common_symptoms.ts'
import { Maybe, Yielded } from '../../types.ts'
import { groupBy } from '../../util/groupBy.ts'

function* nodesAndConceptsTasks() {
  for (const s_expression of TASKS_LISP) {
    const node = parseWithSchema(s_expression, task)
    for (const concept of allConceptsToLookFor(node)) {
      yield { concept, node }
    }
  }
}

function* nodesAndConceptsSystemPriorityEvaluations() {
  for (const s_expression of SYSTEM_PRIORITY_EVALUATIONS_LISP) {
    const node = parseWithSchema(s_expression, system_priority_evaluation)
    for (const concept of allConceptsToLookFor(node)) {
      yield { concept, node }
    }
  }
}

function* nodesAndConceptsFindingSiteFindings() {
  for (const s_expression of FINDING_SITE_FINDINGS_LISP) {
    const node = parseWithSchema(s_expression, finding_site_findings)
    for (const concept of [node.finding_site_structure, ...node.excluding_structures]) {
      yield { concept, node }
    }
    for (const clinical_finding of node.clinical_findings) {
      for (const concept of allConceptsToLookFor(clinical_finding)) {
        yield { concept, node }
      }
    }
  }
}

function* nodesAndConceptsSystemDiagnosisRules() {
  for (const s_expression of SYSTEM_DIAGNOSIS_RULES_LISP) {
    const node = parseWithSchema(s_expression, system_diagnosis_rule)
    for (const concept of allConceptsToLookFor(node)) {
      yield { concept, node }
    }
  }
}

function* allFindingsToLookFor(rule: Lang['system_priority_evaluation' | 'system_diagnosis_rule']) {
  for (const evidence of allPositiveEvidenceToLookFor(rule.due_to)) {
    switch (evidence.atom) {
      case '>':
      case '<':
      case '>=':
      case '<=':
      case '=':
        yield evidence.measurement
        break
      default: {
        yield evidence
        break
      }
    }
  }
}

function specificSnomedConceptOf(finding: EvidenceFinding): Maybe<Lang['snomed_concept']> {
  switch (finding.atom) {
    case 'condition':
      return finding.snomed_concept
    case 'diagnosis':
      return finding.snomed_concept
    case 'finding':
      return finding.specific_snomed_concept
    case 'evaluation':
      return finding.specific_snomed_concept
    case 'measurement':
      throw new Error('Should have been handled')
    default: {
      // deno-lint-ignore no-explicit-any
      throw new Error((finding as any).atom)
    }
  }
}

type EvidenceFinding = Yielded<typeof allFindingsToLookFor>

// ── Known-issue skip lists for the apc-adult page review ────────────────────────────────
// The rules under s_expression/rules/apc-adult are being reviewed page-by-page against the APC
// page images (see docs/apc-adult-rules-briefing.md). Until a page has been reviewed, its
// check_for findings are excluded from the coverage checks below so that the tests stay green
// for the pages that have been completed. Remove a page number from this set once its rules
// file has been brought up to standard.
// Emptied for the APC 2026 rule set: the list held APC 2023 page numbers, which would skip
// unrelated 2026 pages, so every 2026 page now gets every check.
const APC_PAGES_NOT_YET_REVIEWED = new Set<string>([])

// Individual known issues that survive a page review. Every entry MUST be explained in
// s_expression/rules/apc-adult/<page>-<slug>-remaining-questions.md. Keyed by page number and
// the exact (inverse) s-expression reported by the failing test.
const APC_KNOWN_ISSUES: { page: string; s_expression: string; reason: string }[] = [
  // { page: '20', s_expression: '(allergy (snomed_concept "Drug or medicament" "substance"))', reason: 'see 20-anaphylaxis-remaining-questions.md' },
]

function apcPageNumberOf(file_path: string): Maybe<string> {
  if (!file_path.includes('s_expression/rules/apc-adult/')) return null
  return file_path.split('/').pop()!.match(/^(\d+)/)?.[1] ?? null
}

function isApcPageNotYetReviewed(file_path: string): boolean {
  const page = apcPageNumberOf(file_path)
  return !!page && APC_PAGES_NOT_YET_REVIEWED.has(page)
}

function isApcKnownIssue(file_path: string, s_expression: string): boolean {
  const page = apcPageNumberOf(file_path)
  return !!page && APC_KNOWN_ISSUES.some((issue) => issue.page === page && issue.s_expression === s_expression)
}

// A condition, (active (condition X)) or its negation, is answered by checking for the plain
// finding X: a check_for can only hold findings, and a Yes or No to X is what satisfies or
// rules out the condition. So coverage compares a condition by the finding we would check for.
function asCheckedFor(evidence: EvidenceNode | EvidenceFinding): string {
  if (evidence.atom !== 'condition') return inverseSExpression(evidence)
  const { name, category } = evidence.snomed_concept
  return normalForm(`(clinical_finding (snomed_concept "${name}" "${category}"))`)
}

// What a task asks the health worker to record: the findings of a check_for, or the
// measurements of a measure task. Either is evidence the rules engine can rely on.
function recordedByTask(task_node: Lang['task']): string[] {
  const { to_be_done } = task_node
  if (isCheckFor(to_be_done)) return to_be_done.value.map(inverseSExpression)
  if (isMeasurements(to_be_done)) return to_be_done.value.map(inverseSExpression)
  return []
}

const CONDITIONS_DIAGNOSED_FROM_VITALS = new Set(['Fever', 'Low blood pressure'])

function evidenceCollectedDuringWarningSignsOrVitals(
  finding: EvidenceFinding,
  rule: Lang['system_priority_evaluation' | 'system_diagnosis_rule'],
) {
  if (finding.atom === 'measurement') {
    // Height and weight are in VITALS_SHARED_SNOMED_CONCEPT_NAMES; BMI is computed from them
    return VITALS_SHARED_SNOMED_CONCEPT_NAMES.has(finding.snomed_concept.name) ||
      VITALS_COMPUTED_SNOMED_CONCEPT_NAMES.has(finding.snomed_concept.name)
  }
  // Diagnosed straight from routine vitals (see "Diagnose fever" and "Diagnose low blood pressure"),
  // so there is nothing to check for
  if (finding.atom === 'condition' && CONDITIONS_DIAGNOSED_FROM_VITALS.has(finding.snomed_concept.name)) {
    return true
  }

  const snomed_concept = specificSnomedConceptOf(finding)
  if (!snomed_concept) return false

  const matches_some_assessment_option = ALL_ASSESSMENT_OPTIONS_PARSED.some((option) =>
    option.specific_snomed_concept!.name === snomed_concept?.name &&
    option.specific_snomed_concept!.category === snomed_concept?.category
  )
  if (matches_some_assessment_option) return true
  return rule.ages.every((age) => {
    const signs = [
      ...WARNING_SIGNS[age],
      ...COMMON_SYMPTOMS,
    ]
    return signs.some((sign) => {
      const node = parseWithSchema(sign.clinical_finding_s_expression, insertable_finding_base)
      return node.specific_snomed_concept!.name === snomed_concept?.name &&
        node.specific_snomed_concept!.category === snomed_concept?.category
    })
  })
}

describe('s_expression', () => {
  afterAll(() => db.destroy())
  describe('TASKS_LISP', () => {
    it('has valid snomed concepts', async () => {
      const not_found = await filter(nodesAndConceptsTasks(), conceptDoesNotExist)
      assertArrayEmpty(not_found)
    })
    it('each finding we check_for is used as part of a due_to for at least one system_diagnosis_rule or system_priority_evaluation', async () => {
      const checked_for_but_never_used_as_evidence = await collect(checkedForButNeverUsedAsEvidence())

      if (checked_for_but_never_used_as_evidence.length) {
        const findings_by_file_path = groupBy(checked_for_but_never_used_as_evidence, (finding) => finding.file_path)
        const file_path_error_messages = Array.from(findings_by_file_path, ([file_path, findings_in_file]) => {
          const description_error_messages = Array.from(
            groupBy(findings_in_file, (finding) => finding.description),
            ([description, findings_with_description]) => [
              `\t${description}`,
              ...findings_with_description.map((finding) => `\t\t${finding.never_used_as_evidence}`),
            ],
          )
          return [file_path, ...description_error_messages.flat()].join('\n')
        })
        throw new Error(
          ['Findings we checked for that are not used as part of any system_diagnosis_rule or system_priority_evaluation', ...file_path_error_messages].join(
            '\n\n',
          ),
        )
      }

      async function* checkedForButNeverUsedAsEvidence() {
        const task_nodes: { file_path: string; task_node: Lang['task'] }[] = []
        for await (const file_path of walkDirectory()) {
          for (const task_node of await parseLispFile(file_path)) {
            if (task_node.atom !== 'task') continue
            task_nodes.push({ file_path, task_node })
          }
        }

        const rule_evidence = new Set([
          ...SYSTEM_DIAGNOSIS_RULES_LISP.map((s_expression) => parseWithSchema(s_expression, system_diagnosis_rule)),
          ...SYSTEM_PRIORITY_EVALUATIONS_LISP.map((s_expression) => parseWithSchema(s_expression, system_priority_evaluation)),
        ].flatMap((rule) => Array.from(allEvidenceToLookFor(rule.due_to), asCheckedFor)))

        // Which tasks each piece of evidence triggers, by index into task_nodes
        const tasks_triggered_by = new Map<string, Set<number>>()
        for (const [index, { task_node }] of task_nodes.entries()) {
          for (const evidence of allEvidenceToLookFor(task_node.due_to)) {
            const evidence_s_expression = asCheckedFor(evidence)
            const triggered = tasks_triggered_by.get(evidence_s_expression) ?? new Set()
            triggered.add(index)
            tasks_triggered_by.set(evidence_s_expression, triggered)
          }
        }

        const already_yielded = new Set<string>()

        for (const [index, { file_path, task_node }] of task_nodes.entries()) {
          if (!isCheckFor(task_node.to_be_done)) continue
          if (isApcPageNotYetReviewed(file_path)) continue
          for (const finding of task_node.to_be_done.value) {
            const finding_s_expression = inverseSExpression(finding)
            // A rule keying off of the finding's absence still relies on us having checked for it
            if (isUsedByAnythingElse(finding_s_expression, index)) continue
            if (isUsedByAnythingElse(`(no ${finding_s_expression})`, index)) continue
            if (isApcKnownIssue(file_path, finding_s_expression)) continue
            if (already_yielded.has(finding_s_expression)) continue
            already_yielded.add(finding_s_expression)
            yield {
              file_path,
              description: task_node.description,
              never_used_as_evidence: finding_s_expression,
            }
          }
        }

        // Triggering some other task counts as using the finding. Triggering only the very task
        // that checks for it does not; see the self-referentiality test below.
        function isUsedByAnythingElse(evidence_s_expression: string, checking_task_index: number): boolean {
          if (rule_evidence.has(evidence_s_expression)) return true
          const triggered = tasks_triggered_by.get(evidence_s_expression)
          if (!triggered) return false
          return [...triggered].some((index) => index !== checking_task_index)
        }
      }
    })
    it('no task checks for a finding that is already part of its own due_to', async () => {
      const tasks_checking_for_their_own_due_to = await collect(tasksCheckingForTheirOwnDueTo())
      assertArrayEmpty(tasks_checking_for_their_own_due_to)

      async function* tasksCheckingForTheirOwnDueTo() {
        for await (const file_path of walkDirectory()) {
          if (isApcPageNotYetReviewed(file_path)) continue
          for (const task_node of await parseLispFile(file_path)) {
            if (task_node.atom !== 'task') continue
            if (!isCheckFor(task_node.to_be_done)) continue
            const due_to = new Set(Array.from(allEvidenceToLookFor(task_node.due_to), (evidence) => inverseSExpression(evidence)))
            for (const finding of task_node.to_be_done.value) {
              const finding_s_expression = inverseSExpression(finding)
              if (due_to.has(finding_s_expression)) {
                yield {
                  file_path,
                  description: task_node.description,
                  already_known_from_due_to: finding_s_expression,
                }
              }
            }
          }
        }
      }
    })
  })
  describe('SYSTEM_PRIORITY_EVALUATIONS_LISP', () => {
    it('has valid snomed concepts', async () => {
      const not_found = await filter(nodesAndConceptsSystemPriorityEvaluations(), conceptDoesNotExist)
      assertArrayEmpty(not_found)
    })

    it('leverages findings we check for in TASKS_LISP or things that we can diagnose as probable based on the apc adult guidelines', async () => {
      const system_diagnosis_rules = SYSTEM_DIAGNOSIS_RULES_LISP.map((s_expression) => parseWithSchema(s_expression, system_diagnosis_rule))

      const all_probable_diagnoses = compactMap(system_diagnosis_rules, (system_diagnosis_rule) => {
        if (system_diagnosis_rule.diagnosis.certainty_qualifier !== 'probable') return
        return system_diagnosis_rule.diagnosis.snomed_concept
      })

      const rules_without_corresponding_check_for_system_diagnosis_rule = await collect(
        systemPriorityEvaluationsWithNoCheckForNorDiagnosisNorTakenAsWarningSignsNorVitals(),
      )

      if (rules_without_corresponding_check_for_system_diagnosis_rule.length) {
        const rules_by_file_path = groupBy(rules_without_corresponding_check_for_system_diagnosis_rule, (rule) => rule.file_path)
        const file_path_error_messages = Array.from(rules_by_file_path, ([file_path, rules_in_file]) => {
          const description_error_messages = Array.from(
            groupBy(rules_in_file, (rule) => rule.description),
            ([description, rules_with_description]) => [
              `\t${description}`,
              ...rules_with_description.map((rule) => `\t\t${rule.didnt_check_for}`),
            ],
          )
          return [file_path, ...description_error_messages.flat()].join('\n')
        })
        throw new Error(['Findings needed as evidence that we did not check_for', ...file_path_error_messages].join('\n\n'))
      }

      async function* systemPriorityEvaluationsWithNoCheckForNorDiagnosisNorTakenAsWarningSignsNorVitals() {
        for await (const { file_path, system_priority_evaluations, tasks } of correspondingAPCRules()) {
          const all_checking_for = new Set(tasks.flatMap((task_node) => {
            const due_to = allPositiveEvidenceToLookFor(task_node.due_to).map(asCheckedFor)
            return [...due_to, ...recordedByTask(task_node)]
          }))

          for (const rule of system_priority_evaluations) {
            for (const finding of allFindingsToLookFor(rule)) {
              const evidence_collected_during_warning_signs_or_vitals = evidenceCollectedDuringWarningSignsOrVitals(finding, rule)
              if (evidence_collected_during_warning_signs_or_vitals) continue
              const evaluating_a_diagnosed_condition = finding.atom === 'condition' &&
                all_probable_diagnoses.some((probable_diagnosis) =>
                  finding.snomed_concept.name === probable_diagnosis.name &&
                  finding.snomed_concept.category === probable_diagnosis.category
                )
              if (evaluating_a_diagnosed_condition) continue
              const as_finding_s_expression = asCheckedFor(finding)
              if (all_checking_for.has(as_finding_s_expression)) continue
              if (isApcKnownIssue(file_path, as_finding_s_expression)) continue

              yield {
                file_path,
                description: rule.description,
                didnt_check_for: as_finding_s_expression,
              }
            }
          }
        }
      }

      async function* correspondingAPCRules() {
        for await (const file_path of walkDirectory('s_expression/rules/apc-adult')) {
          if (isApcPageNotYetReviewed(file_path)) continue
          const rules = await parseLispFile(file_path)
          yield {
            file_path,
            tasks: rules.filter((rule) => rule.atom === 'task'),
            system_priority_evaluations: rules.filter((rule) => rule.atom === 'system_priority_evaluation'),
          }
        }
      }
    })
  })
  describe('SYSTEM_DIAGNOSIS_RULES_LISP', () => {
    it('has valid snomed concepts', async () => {
      const not_found = await filter(nodesAndConceptsSystemDiagnosisRules(), conceptDoesNotExist)
      assertArrayEmpty(not_found)
    })

    it('leverages findings we check for in TASKS_LISP based on the apc adult guidelines', async () => {
      const rules_without_corresponding_check_for = await collect(probableSystemDiagnosisRulesWithNoCheckFor())

      if (rules_without_corresponding_check_for.length) {
        const rules_by_file_path = groupBy(rules_without_corresponding_check_for, (rule) => rule.file_path)
        const file_path_error_messages = Array.from(rules_by_file_path, ([file_path, rules_in_file]) => {
          const description_error_messages = Array.from(
            groupBy(rules_in_file, (rule) => rule.description),
            ([description, rules_with_description]) => [
              `\t${description}`,
              ...rules_with_description.map((rule) => `\t\t${rule.didnt_check_for}`),
            ],
          )
          return [file_path, ...description_error_messages.flat()].join('\n')
        })
        throw new Error(['Findings needed as evidence that we did not check_for', ...file_path_error_messages].join('\n\n'))
      }

      async function* probableSystemDiagnosisRulesWithNoCheckFor() {
        for await (const { file_path, system_diagnosis_rules, tasks } of correspondingAPCRules()) {
          // A task whose trigger needs (no X) only runs once X has been answered, so it covers X,
          // as for priority evaluations above
          const all_checking_for = new Set(tasks.flatMap((task_node) => {
            const due_to = allPositiveEvidenceToLookFor(task_node.due_to).map(asCheckedFor)
            return [...due_to, ...recordedByTask(task_node)]
          }))

          for (const rule of system_diagnosis_rules) {
            if (rule.diagnosis.certainty_qualifier !== 'probable') continue
            for (const finding of allFindingsToLookFor(rule)) {
              const evidence_collected_during_warning_signs_or_vitals = evidenceCollectedDuringWarningSignsOrVitals(finding, rule)
              if (evidence_collected_during_warning_signs_or_vitals) continue

              const finding_s_expression = asCheckedFor(finding)
              if (isApcKnownIssue(file_path, finding_s_expression)) continue
              if (!all_checking_for.has(finding_s_expression)) {
                yield {
                  file_path,
                  description: rule.description,
                  didnt_check_for: finding_s_expression,
                }
              }
            }
          }
        }
      }

      async function* correspondingAPCRules() {
        for await (const file_path of walkDirectory('s_expression/rules/apc-adult')) {
          if (isApcPageNotYetReviewed(file_path)) continue
          const rules = await parseLispFile(file_path)
          yield {
            file_path,
            tasks: rules.filter((rule) => rule.atom === 'task'),
            system_diagnosis_rules: rules.filter((rule) => rule.atom === 'system_diagnosis_rule'),
          }
        }
      }
    })
  })

  describe('FINDING_SITE_FINDINGS_LISP', () => {
    it('is one parseable (finding_site_findings) declaration per lisp file', async () => {
      const filepaths = await collect(walkDirectory('s_expression/finding_site_findings'))
      assert(filepaths.length, 'No finding site findings lisp files found')
      for (const filepath of filepaths) {
        // parseFindingSiteFindingsLispFile parses with the schema and asserts the file holds one declaration
        await parseFindingSiteFindingsLispFile(filepath)
      }
    })

    it('is up to date with the lisp files it was compiled from', async () => {
      const filepaths = await collect(walkDirectory('s_expression/finding_site_findings'))
      const compiled = new Set(FINDING_SITE_FINDINGS_LISP)
      for (const filepath of filepaths) {
        const node = await parseFindingSiteFindingsLispFile(filepath)
        assert(
          compiled.has(inverseSExpression(node)),
          `${filepath} is not in s_expression/finding_site_findings.ts, rerun deno task compile:s_expressions`,
        )
      }
      assertEquals(FINDING_SITE_FINDINGS_LISP.length, filepaths.length)
    })

    it('has valid snomed concepts', async () => {
      const not_found = await filter(nodesAndConceptsFindingSiteFindings(), conceptDoesNotExist)
      assertArrayEmpty(not_found)
    })
  })

  describe('apc-adult', () => {
    it('has maximum one file per page number', async () => {
      const filepaths = await collect(walkDirectory('s_expression/rules/apc-adult'))
      assertUniquePageNumbers(filepaths)

      function assertUniquePageNumbers(filepaths: string[]) {
        const page_numbers = new Set<string>()
        for (const filepath of filepaths) {
          const page_number = filepath.match(/(\d+)/)![1]
          if (page_numbers.has(page_number)) {
            throw new Error(page_number + ' xx ' + filepath)
          }
          page_numbers.add(page_number)
        }
      }
    })
  })
})
