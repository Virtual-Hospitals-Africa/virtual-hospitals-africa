import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { DIABETES, GLUCOSE_METABOLISM_DISORDER, TYPE_2_DIABETES } from 'test/_helpers/active_condition_scenarios.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { NO_QUALIFIER, SELF_REPORTED_QUALIFIER, STATUS_ATTRIBUTE } from '../../shared/snomed_concepts.ts'

/*
  T rows of docs/superpowers/plans/2026-11-30-due-to-no-findings.md: insertManyNegative tags the No
  records it inserts with the (no X) due_tos they satisfy. The due_tos used are the seeded ones:
  (no (clinical_finding Diabetes mellitus)) and its qualified twin with Known present (APC pages 69
  and 19), and (no (clinical_finding Pregnancy)).

  T1 and T7b need the due_tos of a (no (active (condition X))) clause, which exist after plan Task 5.
*/

const KNOWN_PRESENT = '(qualifier (snomed_concept "Known present" "qualifier value"))'
const RECENT = '(qualifier (snomed_concept "Recent" "qualifier value"))'

async function recordNo(finding_s_expression: string) {
  const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
  const inserted = await patient_findings.insertMany(db, {
    patient_id,
    patient_encounter_id,
    patient_encounter_employee_id: employee.patient_encounter_employee_id,
    employment_id: employee.employee_id,
    patient_age_determination: 'adult',
    procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id },
    findings: [finding_s_expression],
  })
  const [record] = inserted.findings
  assert(record)
  const tagged = await db.selectFrom('patient_record_satisfying_due_tos')
    .innerJoin('due_to', 'due_to.id', 'patient_record_satisfying_due_tos.due_to_id')
    .where('patient_record_satisfying_due_tos.patient_record_id', '=', record.id)
    .select('due_to.s_expression')
    .execute()
  return new Set(tagged.map((row) => row.s_expression))
}

// The seeded (no …) due_to of a concept, with or without the Known present qualifier
async function noDueTo(concept_name: string, category: string, qualified: boolean): Promise<string> {
  const rows = await db.selectFrom('due_to')
    .where('s_expression', 'like', `(no %"${concept_name}" "${category}")%`)
    .select('s_expression')
    .execute()
  const matching = rows.filter(({ s_expression }) => s_expression.includes('Known present') === qualified)
  assertEquals(matching.length, 1, `expected one seeded ${qualified ? 'qualified' : 'bare'} (no ${concept_name}) due_to, got ${rows.length}`)
  return matching[0].s_expression
}

describeParallel('no_finding tagging by insertManyNegative', () => {
  afterAll(() => db.destroy())

  itParallel('T0: a No Pregnancy is tagged to the (no (clinical_finding Pregnancy)) due_to', async () => {
    const due_to = await noDueTo('Pregnancy', 'finding', false)
    const tagged = await recordNo('(no (clinical_finding (snomed_concept "Pregnancy" "finding")))')
    assert(tagged.has(due_to), `expected ${due_to} among ${[...tagged].join(', ')}`)
  })

  itParallel('T2: a No on a narrower concept (N) is not tagged to the due_to of X', async () => {
    const due_to = await noDueTo('Diabetes mellitus', 'disorder', false)
    const tagged = await recordNo(`(no (clinical_finding ${TYPE_2_DIABETES}))`)
    assert(!tagged.has(due_to), `a No on ${TYPE_2_DIABETES} must not satisfy ${due_to}`)
  })

  itParallel('T2b: a No on a broader concept (B) is tagged to the due_to of X', async () => {
    const due_to = await noDueTo('Diabetes mellitus', 'disorder', false)
    const tagged = await recordNo(`(no (clinical_finding ${GLUCOSE_METABOLISM_DISORDER}))`)
    assert(tagged.has(due_to), `a No on ${GLUCOSE_METABOLISM_DISORDER} covers Diabetes mellitus, expected ${due_to} among ${[...tagged].join(', ')}`)
  })

  itParallel('T3: a Yes on X is tagged to no No due_to', async () => {
    const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const inserted = await patient_findings.insertMany(db, {
      patient_id,
      patient_encounter_id,
      patient_encounter_employee_id: employee.patient_encounter_employee_id,
      employment_id: employee.employee_id,
      patient_age_determination: 'adult',
      procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id },
      findings: [`(clinical_finding ${DIABETES})`],
    })
    const tagged = await db.selectFrom('patient_record_satisfying_due_tos')
      .innerJoin('due_to', 'due_to.id', 'patient_record_satisfying_due_tos.due_to_id')
      .where('patient_record_satisfying_due_tos.patient_record_id', '=', inserted.findings[0].id)
      .select('due_to.s_expression')
      .execute()
    assertEquals(tagged.filter((row) => row.s_expression.startsWith('(no ')), [])
  })

  /*
    Qualifiers run the opposite way from the Yes side: the No record's qualifiers must all be among
    the clause's. Against the clause (no X (qualifier Known present)):
  */
  itParallel('T4: qualified clause: a bare No and a No with the same qualifier are tagged; a No with an extra or a different qualifier is not', async () => {
    const due_to = await noDueTo('Diabetes mellitus', 'disorder', true)
    const tagged = {
      bare: await recordNo(`(no (clinical_finding ${DIABETES}))`),
      same: await recordNo(`(no (clinical_finding ${DIABETES} ${KNOWN_PRESENT}))`),
      extra: await recordNo(`(no (clinical_finding ${DIABETES} ${KNOWN_PRESENT} ${RECENT}))`),
      other: await recordNo(`(no (clinical_finding ${DIABETES} ${RECENT}))`),
    }
    assertEquals(
      { bare: tagged.bare.has(due_to), same: tagged.same.has(due_to), extra: tagged.extra.has(due_to), other: tagged.other.has(due_to) },
      { bare: true, same: true, extra: false, other: false },
    )
  })

  itParallel('T5: bare clause: only a bare No is tagged; a No with a qualifier ("no X with Q" leaves X without Q open) is not', async () => {
    const due_to = await noDueTo('Diabetes mellitus', 'disorder', false)
    const bare = await recordNo(`(no (clinical_finding ${DIABETES}))`)
    const qualified = await recordNo(`(no (clinical_finding ${DIABETES} ${KNOWN_PRESENT}))`)
    assertEquals({ bare: bare.has(due_to), qualified: qualified.has(due_to) }, { bare: true, qualified: false })
  })

  itParallel('T7a: the brief-history No (status attribute, Self-reported) is not tagged to (no (clinical_finding X))', async () => {
    const due_to = await noDueTo('Diabetes mellitus', 'disorder', false)
    const tagged = await recordNo(
      `(finding ${STATUS_ATTRIBUTE.s_expression} ${DIABETES} ${NO_QUALIFIER.s_expression} (qualifier ${SELF_REPORTED_QUALIFIER.s_expression}))`,
    )
    assert(!tagged.has(due_to), 'a status-attribute No is not a clinical_finding')
  })
})
