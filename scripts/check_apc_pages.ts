/*
  Checks APC adult rule pages straight from their .lisp files, so a page can be checked while other
  pages are mid-edit and before `deno task compile:s_expressions` has run. It mirrors the checks in
  test/shared/compiled_s_expressions.test.ts, reporting only on the pages asked for, and adds a
  report of how many findings each task asks the health worker to check for.

    deno task script check_apc_pages 82 88
    deno task script check_apc_pages --all
    deno task script check_apc_pages --noise          # every page's task sizes, no checks

  Exits non-zero when any requested page has an issue. A parse error in any file stops everything,
  because the checks need every page's rules: if it is not your file, another author is mid-edit.
*/
import { parseLispFile, walkDirectory } from '../s_expression/compile.ts'
import { normalForm, parseWithSchema } from '../shared/s_expression.ts'
import { inverseSExpression } from '../shared/s_expression_inverse.ts'
import { insertable_finding_base, type Lang } from '../shared/s_expression_schemas.ts'
import { allConceptsToLookFor } from '../shared/s_expression_concepts.ts'
import { allEvidenceToLookFor, allPositiveEvidenceToLookFor, type EvidenceNode } from '../db/models/s_expression_evidence.ts'
import { isCheckFor, isMeasurements } from '../db/models/additional_tasks.ts'
import { conceptDoesNotExist } from '../db/models/snomed_concept_exists.ts'
import { ALL_ASSESSMENT_OPTIONS_PARSED, VITALS_COMPUTED_SNOMED_CONCEPT_NAMES, VITALS_SHARED_SNOMED_CONCEPT_NAMES } from '../shared/vitals.ts'
import { WARNING_SIGNS } from '../shared/warning_signs.ts'
import { COMMON_SYMPTOMS } from '../shared/common_symptoms.ts'
import db from '../db/db.ts'

const APC_DIR = 's_expression/rules/apc-adult'
// A task that opens straight from a complaint (not from a possible diagnosis) with more findings
// than this is flagged: see docs/apc-adult-gating-briefing.md
const OPEN_TASK_ITEM_LIMIT = 8

// Straight to stdout/stderr: the app's console is patched to prefix every line with a timestamp
const encoder = new TextEncoder()
function writeAll(stream: typeof Deno.stdout, text: string) {
  const bytes = encoder.encode(text + '\n')
  let written = 0
  while (written < bytes.length) written += stream.writeSync(bytes.subarray(written))
}
const print = (text: string) => writeAll(Deno.stdout, text)
const printError = (text: string) => writeAll(Deno.stderr, text)

type Rule = Awaited<ReturnType<typeof parseLispFile>>[number]
type ParsedFile = { file_path: string; page: string; rules: Rule[] }
type Issue = { kind: string; description: string; s_expression: string }

function pageOf(file_path: string) {
  return file_path.split('/').pop()!.match(/^(\d+)/)?.[1] ?? ''
}

// A condition is answered by checking for the plain finding (see asCheckedFor in the test)
function asCheckedFor(evidence: EvidenceNode | Lang['measurement']): string {
  if (evidence.atom !== 'condition') return inverseSExpression(evidence)
  const { name, category } = evidence.snomed_concept
  return normalForm(`(clinical_finding (snomed_concept "${name}" "${category}"))`)
}

function recordedByTask(task_node: Lang['task']): string[] {
  const { to_be_done } = task_node
  if (isCheckFor(to_be_done)) return to_be_done.value.map(inverseSExpression)
  if (isMeasurements(to_be_done)) return to_be_done.value.map(inverseSExpression)
  return []
}

function* findingsOf(rule: Lang['system_priority_evaluation' | 'system_diagnosis_rule']) {
  for (const evidence of allPositiveEvidenceToLookFor(rule.due_to)) {
    switch (evidence.atom) {
      case '>':
      case '<':
      case '>=':
      case '<=':
      case '=':
        yield evidence.measurement
        break
      default:
        yield evidence
    }
  }
}

function specificConceptOf(finding: ReturnType<typeof findingsOf> extends Generator<infer T> ? T : never) {
  switch (finding.atom) {
    case 'condition':
    case 'diagnosis':
      return finding.snomed_concept
    case 'finding':
    case 'evaluation':
      return finding.specific_snomed_concept
    default:
      return null
  }
}

const CONDITIONS_DIAGNOSED_FROM_VITALS = new Set(['Fever', 'Low blood pressure'])

function collectedDuringWarningSignsOrVitals(
  finding: ReturnType<typeof findingsOf> extends Generator<infer T> ? T : never,
  rule: Lang['system_priority_evaluation' | 'system_diagnosis_rule'],
) {
  if (finding.atom === 'measurement') {
    return VITALS_SHARED_SNOMED_CONCEPT_NAMES.has(finding.snomed_concept.name) ||
      VITALS_COMPUTED_SNOMED_CONCEPT_NAMES.has(finding.snomed_concept.name)
  }
  if (finding.atom === 'condition' && CONDITIONS_DIAGNOSED_FROM_VITALS.has(finding.snomed_concept.name)) return true
  const concept = specificConceptOf(finding)
  if (!concept) return false
  const same = (other: Lang['snomed_concept'] | null | undefined) => other?.name === concept.name && other?.category === concept.category
  if (ALL_ASSESSMENT_OPTIONS_PARSED.some((option) => same(option.specific_snomed_concept))) return true
  return rule.ages.every((age) =>
    [...WARNING_SIGNS[age], ...COMMON_SYMPTOMS].some((sign) =>
      same(parseWithSchema(sign.clinical_finding_s_expression, insertable_finding_base).specific_snomed_concept)
    )
  )
}

async function parseAll(): Promise<ParsedFile[]> {
  const files: ParsedFile[] = []
  for await (const file_path of walkDirectory()) {
    try {
      files.push({ file_path, page: pageOf(file_path), rules: await parseLispFile(file_path) })
    } catch (error) {
      printError(`PARSE ERROR in ${file_path}:\n${error instanceof Error ? error.message : error}`)
      Deno.exit(2)
    }
  }
  return files
}

function noiseReport(files: ParsedFile[], pages: Set<string> | null) {
  const lines: string[] = []
  for (const { page, file_path, rules } of files.filter((f) => f.file_path.startsWith(APC_DIR)).sort((a, b) => +a.page - +b.page)) {
    if (pages && !pages.has(page)) continue
    for (const rule of rules) {
      if (rule.atom !== 'task' || !isCheckFor(rule.to_be_done)) continue
      const gated = rule.due_to.atom === 'diagnosis'
      const items = rule.to_be_done.value.length
      const flag = !gated && items > OPEN_TASK_ITEM_LIMIT ? '  <-- open task over limit' : ''
      lines.push(`${page.padStart(3)}  ${gated ? 'gated' : 'open '}  ${String(items).padStart(3)}  ${rule.description}${flag}`)
    }
    void file_path
  }
  return lines
}

async function check(files: ParsedFile[], pages: Set<string>) {
  const tasks = files.flatMap(({ file_path, rules }) =>
    rules.filter((rule): rule is Lang['task'] => rule.atom === 'task').map((task_node) => ({ file_path, task_node }))
  )
  const rule_evidence = new Set(
    files.flatMap(({ rules }) =>
      rules.filter((rule) => rule.atom === 'system_diagnosis_rule' || rule.atom === 'system_priority_evaluation')
        .flatMap((rule) => Array.from(allEvidenceToLookFor((rule as Lang['system_diagnosis_rule']).due_to), asCheckedFor))
    ),
  )
  const tasks_triggered_by = new Map<string, Set<number>>()
  for (const [index, { task_node }] of tasks.entries()) {
    for (const evidence of allEvidenceToLookFor(task_node.due_to)) {
      const key = asCheckedFor(evidence)
      tasks_triggered_by.set(key, (tasks_triggered_by.get(key) ?? new Set()).add(index))
    }
  }
  const usedElsewhere = (s_expression: string, index: number) =>
    rule_evidence.has(s_expression) || [...(tasks_triggered_by.get(s_expression) ?? [])].some((i) => i !== index)

  const issues_by_file = new Map<string, Issue[]>()
  const add = (file_path: string, issue: Issue) => issues_by_file.set(file_path, [...(issues_by_file.get(file_path) ?? []), issue])

  for (const { file_path, page, rules } of files) {
    if (!file_path.startsWith(APC_DIR) || !pages.has(page)) continue

    for (const rule of rules) {
      for (const concept of allConceptsToLookFor(rule)) {
        if (await conceptDoesNotExist({ concept })) {
          add(file_path, { kind: 'MISSING SNOMED CONCEPT', description: rule.description, s_expression: `"${concept.name}" "${concept.category}"` })
        }
      }
    }

    for (const [index, { file_path: task_file, task_node }] of tasks.entries()) {
      if (task_file !== file_path || !isCheckFor(task_node.to_be_done)) continue
      const own_due_to = new Set(Array.from(allEvidenceToLookFor(task_node.due_to), (evidence) => inverseSExpression(evidence)))
      for (const finding of task_node.to_be_done.value) {
        const s_expression = inverseSExpression(finding)
        if (own_due_to.has(s_expression)) add(file_path, { kind: 'SELF-REFERENTIAL check_for', description: task_node.description, s_expression })
        if (!usedElsewhere(s_expression, index) && !usedElsewhere(`(no ${s_expression})`, index)) {
          add(file_path, { kind: 'CHECKED FOR BUT NEVER USED AS EVIDENCE', description: task_node.description, s_expression })
        }
      }
    }

    const page_tasks = rules.filter((rule): rule is Lang['task'] => rule.atom === 'task')
    // A task whose trigger needs (no X) only runs once X has been answered, so it covers X
    const checking_for = new Set(page_tasks.flatMap((t) => [...allPositiveEvidenceToLookFor(t.due_to).map(asCheckedFor), ...recordedByTask(t)]))
    const all_probable = files.flatMap(({ rules }) =>
      rules.filter((rule): rule is Lang['system_diagnosis_rule'] => rule.atom === 'system_diagnosis_rule' && rule.diagnosis.certainty_qualifier === 'probable')
        .map((rule) => rule.diagnosis.snomed_concept)
    )

    for (const rule of rules) {
      if (rule.atom === 'system_priority_evaluation') {
        for (const finding of findingsOf(rule)) {
          if (collectedDuringWarningSignsOrVitals(finding, rule)) continue
          if (
            finding.atom === 'condition' &&
            all_probable.some((c) => c.name === finding.snomed_concept.name && c.category === finding.snomed_concept.category)
          ) continue
          const s_expression = asCheckedFor(finding)
          if (!checking_for.has(s_expression)) {
            add(file_path, { kind: 'PRIORITY EVALUATION EVIDENCE NOT CHECKED FOR', description: rule.description, s_expression })
          }
        }
      }
      if (rule.atom === 'system_diagnosis_rule' && rule.diagnosis.certainty_qualifier === 'probable') {
        for (const finding of findingsOf(rule)) {
          if (collectedDuringWarningSignsOrVitals(finding, rule)) continue
          const s_expression = asCheckedFor(finding)
          if (!checking_for.has(s_expression)) {
            add(file_path, { kind: 'PROBABLE DIAGNOSIS EVIDENCE NOT CHECKED FOR', description: rule.description, s_expression })
          }
        }
      }
    }
  }
  return issues_by_file
}

if (import.meta.main) {
  const args = Deno.args
  try {
    const files = await parseAll()
    const all_pages = new Set(files.filter((f) => f.file_path.startsWith(APC_DIR)).map((f) => f.page))

    if (args.includes('--noise')) {
      print(noiseReport(files, null).join('\n'))
      Deno.exit(0)
    }

    const pages = args.includes('--all') ? all_pages : new Set(args.filter((arg) => /^\d+$/.test(arg)))
    if (!pages.size) {
      printError('Usage: deno task script check_apc_pages <page> [<page> ...] | --all | --noise')
      Deno.exit(1)
    }
    for (const page of pages) if (!all_pages.has(page)) printError(`No .lisp file for page ${page} in ${APC_DIR}`)

    const issues_by_file = await check(files, pages)
    print('Task sizes (gated = opened by a possible diagnosis):')
    print(noiseReport(files, pages).join('\n'))
    print('')
    let count = 0
    for (const [file_path, issues] of issues_by_file) {
      print(file_path)
      for (const issue of issues) {
        count++
        print(`  ${issue.kind}  [${issue.description}]\n    ${issue.s_expression}`)
      }
    }
    print(count ? `\n${count} issue(s)` : 'No issues')
    Deno.exitCode = count ? 1 : 0
  } finally {
    await db.destroy()
  }
}
