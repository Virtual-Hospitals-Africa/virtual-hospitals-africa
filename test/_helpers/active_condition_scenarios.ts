import { assert } from 'std/assert/assert.ts'
import db from '../../db/db.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { patient_evaluations } from '../../db/models/patient_evaluations.ts'
import { patient_record_satisfying_due_tos } from '../../db/models/patient_record_satisfying_due_tos.ts'
import { patient_encounters } from '../../db/models/patient_encounters.ts'
import { markAltered, markEnteredInError } from '../../db/models/patient_records_base.ts'
import { s_expression_evidence } from '../../db/models/s_expression_evidence.ts'
import { parseWithSchema } from '../../shared/s_expression.ts'
import { any_query_evidence, diagnosis as diagnosis_schema, insertable_finding_base } from '../../shared/s_expression_schemas.ts'
import { asConceptSExpression, SELF_REPORTED_QUALIFIER, STATUS_ATTRIBUTE } from '../../shared/snomed_concepts.ts'
import { buildExpression } from '../../db/models/s_expression.ts'
import { TrxOrDb } from '../../types.ts'
import { anySystemDiagnosisRuleId } from './system_diagnosis_rule.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest, insertReturningSeekingTreatmentWithEmployeeForTest } from './workflows.ts'

/*
  Scenarios for (active (condition X)), (no (active (condition X))) and (no (clinical_finding X)).

  A scenario is one patient, the s-expressions recorded in a first encounter (which is then closed),
  and the s-expressions recorded in a second, open encounter, "this encounter", in the order listed:

    Scenario.create([yes(DIABETES)], [no(DIABETES)])

  Each entry is one real insert, so created_at orders the records as they are listed. A `[]` second
  encounter is a new encounter with nothing recorded yet; NO_SECOND_ENCOUNTER means there is no new
  encounter, so the first one stays open and is "this encounter".
*/

export const NO_SECOND_ENCOUNTER = Symbol('NO_SECOND_ENCOUNTER')

const concept = (name: string, category: 'disorder' | 'finding') => `(snomed_concept "${name}" "${category}")`

export const DIABETES = concept('Diabetes mellitus', 'disorder')
// narrower than DIABETES
export const TYPE_2_DIABETES = concept('Diabetes mellitus type 2', 'disorder')
// narrower still, under TYPE_2_DIABETES
export const BRITTLE_TYPE_2_DIABETES = concept('Brittle type 2 diabetes mellitus', 'disorder')
// broader than DIABETES
export const GLUCOSE_METABOLISM_DISORDER = concept('Disorder of glucose metabolism', 'disorder')
// under GLUCOSE_METABOLISM_DISORDER but not related to DIABETES (a sibling)
export const ACUTE_HYPERGLYCEMIA = concept('Acute hyperglycemia', 'disorder')
export const HEADACHE = concept('Headache', 'finding')
export const FEVER = concept('Fever', 'finding')

// The relations above are what the rows assume, so a SNOMED release that changes them fails loudly
export async function assertConceptHierarchy() {
  const names = (s_expression: string) => s_expression.match(/"([^"]+)" "([^"]+)"/)!.slice(1) as [string, 'disorder' | 'finding']
  async function isUnder(descendant: string, ancestor: string) {
    const [descendant_name, descendant_category] = names(descendant)
    const [ancestor_name, ancestor_category] = names(ancestor)
    const row = await db.selectFrom('snomed_concept_active_descendants_realized as d')
      .innerJoin('snomed_inferred_canonical_name_and_category as a', 'a.id', 'd.ancestor_id')
      .innerJoin('snomed_inferred_canonical_name_and_category as c', 'c.id', 'd.descendant_id')
      .where('a.name', '=', ancestor_name)
      .where('a.category', '=', ancestor_category)
      .where('c.name', '=', descendant_name)
      .where('c.category', '=', descendant_category)
      .select('d.descendant_id')
      .executeTakeFirst()
    return !!row
  }
  assert(await isUnder(DIABETES, GLUCOSE_METABOLISM_DISORDER), 'Diabetes mellitus is under Disorder of glucose metabolism')
  assert(await isUnder(TYPE_2_DIABETES, DIABETES), 'Diabetes mellitus type 2 is under Diabetes mellitus')
  assert(await isUnder(BRITTLE_TYPE_2_DIABETES, TYPE_2_DIABETES), 'Brittle type 2 diabetes mellitus is under type 2')
  assert(await isUnder(ACUTE_HYPERGLYCEMIA, GLUCOSE_METABOLISM_DISORDER), 'Acute hyperglycemia is under Disorder of glucose metabolism')
  assert(!(await isUnder(ACUTE_HYPERGLYCEMIA, DIABETES)), 'Acute hyperglycemia is not under Diabetes mellitus')
  assert(!(await isUnder(DIABETES, ACUTE_HYPERGLYCEMIA)), 'Diabetes mellitus is not under Acute hyperglycemia')
}

/*
  What can be recorded. Most entries are the s-expression itself; the helpers below build them and
  remember a short label, which names the tests.
*/
export type Entry = string | Invalidated | Together | Resolving

// Recorded, then at once marked altered / entered in error (the evaluation sees only the final state)
type Invalidated = { entry: string; how: 'altered' | 'error' }
// Recorded in one transaction, so every record has the same created_at
type Together = { together: string[] }
// A No given as the answer that earlier Yeses are no longer present, as the resolve route and brief history record one
type Resolving = { resolving: string }

const labels = new Map<string, string>()
const nameOf = (concept_s_expression: string) => concept_s_expression.match(/"([^"]+)"/)![1]
const labelled = (s_expression: string, label: string) => {
  labels.set(s_expression, label)
  return s_expression
}

// A Yes finding
export const yes = (c: string) => labelled(`(clinical_finding ${c})`, `Yes ${nameOf(c)}`)
// A Yes finding recorded with the date it resolved (a week ago), as the finding modal records one
export const yesResolved = (c: string) =>
  labelled(
    `(clinical_finding ${c} (event (snomed_concept "Resolved" "qualifier value") "${new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()}"))`,
    `Yes ${nameOf(c)} resolved last week`,
  )
// A No finding
export const no = (c: string) => labelled(`(no (clinical_finding ${c}))`, `No ${nameOf(c)}`)

// How the brief-history page records an answer: a status attribute finding, Self-reported
const status = (existence: 'Yes' | 'No', c: string) =>
  labelled(
    `(finding ${STATUS_ATTRIBUTE.s_expression} ${c} ${
      patient_findings.QUALIFIERS_BY_EXISTENCE[existence].s_expression
    } (qualifier ${SELF_REPORTED_QUALIFIER.s_expression}))`,
    `${existence} ${nameOf(c)} (brief history)`,
  )
export const statusYes = (c: string) => status('Yes', c)
export const statusNo = (c: string) => status('No', c)

type Certainty = 'probable' | 'definite' | 'possible' | 'equivocal' | 'improbable'
// A diagnosis (an evaluation). It evaluates a record, so an unrelated Yes (Headache) is recorded just before it.
export const diagnosis = (c: string, certainty: Certainty) => labelled(`(diagnosis ${c} ${certainty})`, `${certainty} diagnosis of ${nameOf(c)}`)

export function altered(entry: string): Invalidated {
  return { entry, how: 'altered' }
}
export function inError(entry: string): Invalidated {
  return { entry, how: 'error' }
}
export const together = (...entries: string[]): Together => ({ together: entries })
// A No that resolves the earlier Yeses it contradicts (RESOLVED). Any other No resolves nothing.
export const resolving = (no_entry: string): Resolving => ({ resolving: no_entry })

const plain = (s_expression: string) => s_expression.replace(/\(snomed_concept "([^"]+)" "[^"]+"\)/g, '$1')
const label = (s_expression: string) => labels.get(s_expression) ?? plain(s_expression)

export function describeEntry(entry: Entry): string {
  if (typeof entry === 'string') return label(entry)
  if ('together' in entry) return `together(${entry.together.map(label).join(', ')})`
  if ('resolving' in entry) return `resolving(${label(entry.resolving)})`
  return `${entry.how === 'error' ? 'in-error' : 'altered'}(${label(entry.entry)})`
}

export function describeEntries(entries: Entry[] | typeof NO_SECOND_ENCOUNTER): string {
  if (entries === NO_SECOND_ENCOUNTER) return 'no second encounter'
  return `[${entries.map(describeEntry).join(', ')}]`
}

/*
  What is checked: an s-expression evaluated as evidence in the current encounter, i.e. which records
  surface as positive or negative evidence.
*/
export const noActive = (c: string) => `(no (active (condition ${c})))`
export const active = (c: string) => `(active (condition ${c}))`
export const activePossible = (c: string) => `(active (condition ${c} possible))`
export const historyFinding = (c: string) => `(history (clinical_finding ${c}))`
export const noHistoryFinding = (c: string) => `(no (history (clinical_finding ${c})))`
export const finding = (c: string) => `(clinical_finding ${c})`

export function describeCheck(s_expression: string) {
  return plain(s_expression)
}

export type PatientIdentifiers = {
  patient_id: string
  first_encounter_id: string
  second_encounter_id: string | null
}

type Encounter = Awaited<ReturnType<typeof insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest>>
type EncounterName = 'first' | 'second'

type RecordedStep = {
  id: string
  procedure_id: string
  encounter: EncounterName
}

export class Scenario {
  // What each record was recorded as, by record id
  private recorded_as = new Map<string, string>()
  private second: Encounter | null = null

  private constructor(readonly patient_id: string, private readonly first: Encounter) {}

  static async create(first: Entry[], second: Entry[] | typeof NO_SECOND_ENCOUNTER): Promise<Scenario> {
    const first_encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const scenario = new Scenario(first_encounter.patient_id, first_encounter)
    for (const entry of first) await scenario.record('first', entry)
    if (second === NO_SECOND_ENCOUNTER) return scenario

    await patient_encounters.close(db, { patient_encounter_id: first_encounter.patient_encounter_id })
    const second_encounter = await insertReturningSeekingTreatmentWithEmployeeForTest(db, first_encounter.organization.id, {
      patient_id: first_encounter.patient_id,
      employment_id: first_encounter.employee.employee_id,
    })
    scenario.second = { ...second_encounter, patient_id: first_encounter.patient_id } as Encounter
    for (const entry of second) await scenario.record('second', entry)
    return scenario
  }

  // "This encounter": the second encounter, or the first when there is no second
  get current() {
    return this.second ?? this.first
  }

  // The id of the one record recorded as `s_expression`
  idOf(s_expression: string): string {
    const ids = [...this.recorded_as].filter(([, recorded_as]) => recorded_as === s_expression).map(([id]) => id)
    assert(ids.length === 1, `Expected one record of ${s_expression}, got ${ids.length}`)
    return ids[0]
  }

  get identifiers(): PatientIdentifiers {
    return {
      patient_id: this.patient_id,
      first_encounter_id: this.first.patient_encounter_id,
      second_encounter_id: this.second?.patient_encounter_id ?? null,
    }
  }

  private encounter(name: EncounterName) {
    if (name === 'first') return this.first
    assert(this.second)
    return this.second
  }

  private insertFindings(trx: TrxOrDb, name: EncounterName, findings: string[]) {
    const enc = this.encounter(name)
    return patient_findings.insertMany(trx, {
      patient_id: this.patient_id,
      patient_encounter_id: enc.patient_encounter_id,
      patient_encounter_employee_id: enc.employee.patient_encounter_employee_id,
      employment_id: enc.employee.employee_id,
      patient_age_determination: 'adult',
      procedure: {
        create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
      },
      findings,
    })
  }

  private async recordFindings(name: EncounterName, findings: string[], trx: TrxOrDb = db): Promise<RecordedStep[]> {
    const inserted = await this.insertFindings(trx, name, findings)
    return inserted.findings.map((record, i) => {
      this.recorded_as.set(record.id, findings[i])
      return { id: record.id, procedure_id: inserted.procedure_id, encounter: name }
    })
  }

  private async recordDiagnosis(name: EncounterName, evaluation: string): Promise<RecordedStep> {
    const [evidence] = await this.recordFindings(name, [yes(HEADACHE)])
    const rule_id = await anySystemDiagnosisRuleId(db)
    const inserted = await patient_evaluations.insertOneNested(db, {
      patient_id: this.patient_id,
      patient_encounter_id: this.encounter(name).patient_encounter_id,
      by_system: true,
      rule_id,
      evaluates_record_id: evidence.id,
      evaluation,
    }).executeTakeFirstOrThrow()
    assert(inserted.success)
    await patient_record_satisfying_due_tos.afterInsert(db, {
      patient_id: this.patient_id,
      patient_encounter_id: this.encounter(name).patient_encounter_id,
      patient_age_determination: 'adult',
      existence: 'Yes',
      author: { by_system: true, rule_id },
      record_ids: [inserted.evaluation_id],
    })
    this.recorded_as.set(inserted.evaluation_id, evaluation)
    return { id: inserted.evaluation_id, procedure_id: evidence.procedure_id, encounter: name }
  }

  /*
    The nurse answering No to something recorded Yes earlier, as the pages do it: each record keeping
    it active is resolved in turn through the resolve route, sent as it was recorded (a finding's
    resolution records that finding's No; a diagnosis is only marked), then the page's own No is
    recorded when it is submitted. Unqualified, what keeps it active is (active (condition X
    possible)), as brief history lists it; qualified, the finding itself recorded present.
  */
  private async recordResolving(name: EncounterName, no_entry: string): Promise<void> {
    const no = parseWithSchema(no_entry, insertable_finding_base)
    assert(no.existence === 'No', `resolving(...) takes a No, got ${no_entry}`)
    const enc = this.encounter(name)
    const qualifiers = no.qualifiers.filter((qualifier) => qualifier.specific_snomed_concept.name !== SELF_REPORTED_QUALIFIER.name)
    const keeping_it_active = qualifiers.length || no.attributes.length
      ? { ...no, qualifiers, existence: 'Yes' as const, value_snomed_concept: null, history: 'active' as const }
      : `(active (condition ${asConceptSExpression(no.specific_snomed_concept)} possible))`
    const keeping = await buildExpression(db, { patient_id: this.patient_id, patient_encounter_id: enc.patient_encounter_id }, keeping_it_active)
      .execute()

    for (const record_id of new Set(keeping.map((row) => row.id))) {
      const recorded_as = this.recorded_as.get(record_id)
      assert(recorded_as, `Record ${record_id} keeps ${no_entry} active but was not recorded by this scenario`)
      const result = await patient_findings.recordResolved(db, {
        patient_id: this.patient_id,
        patient_encounter_id: enc.patient_encounter_id,
        patient_encounter_employee_id: enc.employee.patient_encounter_employee_id,
        employment_id: enc.employee.employee_id,
        patient_age_determination: 'adult',
        procedure: {
          create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
        },
        s_expression: recorded_as.startsWith('(diagnosis ')
          ? parseWithSchema(recorded_as, diagnosis_schema)
          : parseWithSchema(recorded_as, insertable_finding_base),
        record_id,
      })
      for (const record of result.records) this.recorded_as.set(record.id, `resolving ${recorded_as}`)
    }
    await this.recordFindings(name, [no_entry])
  }

  private async recordOne(name: EncounterName, s_expression: string): Promise<RecordedStep> {
    if (s_expression.startsWith('(diagnosis ')) return this.recordDiagnosis(name, s_expression)
    const [record] = await this.recordFindings(name, [s_expression])
    return record
  }

  private async record(name: EncounterName, entry: Entry) {
    if (typeof entry === 'string') {
      await this.recordOne(name, entry)
    } else if ('together' in entry) {
      await db.transaction().execute((trx) => this.recordFindings(name, entry.together, trx))
    } else if ('resolving' in entry) {
      await this.recordResolving(name, entry.resolving)
    } else {
      await this.invalidate(await this.recordOne(name, entry.entry), entry.how)
    }
  }

  private async invalidate(record: RecordedStep, how: 'altered' | 'error') {
    const enc = this.encounter(record.encounter)
    const opts = {
      patient_id: this.patient_id,
      patient_encounter_id: enc.patient_encounter_id,
      employment_id: enc.employee.employee_id,
      procedure_id: record.procedure_id,
      altered_record_ids: [record.id],
    }
    if (how === 'altered') await markAltered(db, opts)
    else await markEnteredInError(db, opts)
  }

  /*
    Whether an s-expression (parsed as evidence) is satisfied for the patient in the current
    encounter, and what the records that satisfied it were recorded as (distinct, in no order).
  */
  async satisfies(s_expression: string): Promise<{ satisfied: boolean; found: string[] }> {
    const node = parseWithSchema(s_expression, any_query_evidence)
    const result = await s_expression_evidence.evaluate(db, {
      patient_id: this.patient_id,
      patient_encounter_id: this.current.patient_encounter_id,
    }, node)
    if (!result.satisfies) return { satisfied: false, found: [] }
    return {
      satisfied: true,
      found: [...new Set(result.contributing_records.map((id) => this.recorded_as.get(id) ?? `(unknown record ${id})`))],
    }
  }
}
