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

const COUGH = '(snomed_concept "Cough" "finding")'
const PERSISTENT_COUGH = '(snomed_concept "Persistent cough" "finding")'
const RESPIRATORY_FUNCTION_FINDING = '(snomed_concept "Finding of respiratory function" "finding")'

/*
  T rows of docs/superpowers/plans/2026-11-30-due-to-no-findings.md: insertManyNegative tags the No
  records it inserts with the (no X) due_tos they satisfy. The due_tos used are the seeded ones:
  (no (clinical_finding Cough)) (APC page 78), (no (active (condition Diabetes mellitus))) (page 19)
  and (no (clinical_finding Pregnancy)). Since page 69's carry-over Nos became condition clauses, no
  concept has both a (no (clinical_finding X)) and a (no (active (condition X))) seeded, so T1 checks
  the condition half on Diabetes and T0b the clinical_finding half on Cough.

  The plan's T4 and T5 (a qualified No against a Known present clause) are gone: the rules no longer
  say "Known present X", they say (active (condition X)) and (no (active (condition X))).

  Decision (2026-12-12): a No is tagged to a (no X) due_to only if live evaluation (buildExpression in
  s_expression.ts) says it satisfies it, so a tag always means what evaluating the clause live means.
  Live evaluation matches a No on the exact concept, so a No on a broader concept B is NOT tagged to
  the due_to of X (T2b), although "no Disorder of glucose metabolism" does imply "no Diabetes mellitus".
  We may want to revisit this: covering X by a No on B means changing live evaluation in s_expression.ts
  and tagging together, so the two keep agreeing.
*/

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

// A seeded due_to, by its s_expression
async function seededDueTo(s_expression: string): Promise<string> {
  const row = await db.selectFrom('due_to').where('s_expression', '=', s_expression).select('s_expression').executeTakeFirst()
  assert(row, `expected a seeded due_to ${s_expression}`)
  return row.s_expression
}

// The seeded (no (clinical_finding X)) due_to
function noDueTo(concept_name: string, category: string) {
  return seededDueTo(`(no (finding (snomed_concept "Clinical finding" "finding") (snomed_concept "${concept_name}" "${category}")))`)
}

// The seeded (no (active (condition X))) due_to
function noActiveConditionDueTo(concept_name: string, category: string) {
  return seededDueTo(`(no (active (condition (snomed_concept "${concept_name}" "${category}"))))`)
}

describeParallel('no_finding tagging by insertManyNegative', () => {
  afterAll(() => db.destroy())

  itParallel('T0: a No Pregnancy is tagged to the (no (clinical_finding Pregnancy)) due_to', async () => {
    const due_to = await noDueTo('Pregnancy', 'finding')
    const tagged = await recordNo('(no (clinical_finding (snomed_concept "Pregnancy" "finding")))')
    assert(tagged.has(due_to), `expected ${due_to} among ${[...tagged].join(', ')}`)
  })

  itParallel('T2: a No on a narrower concept (N) is not tagged to the due_to of X', async () => {
    const due_to = await noDueTo('Cough', 'finding')
    const tagged = await recordNo(`(no (clinical_finding ${PERSISTENT_COUGH}))`)
    assert(!tagged.has(due_to), `a No on ${PERSISTENT_COUGH} must not satisfy ${due_to}`)
  })

  // See the decision at the top of this file: the match is exact, as live evaluation's is
  itParallel('T2b: a No on a broader concept (B) is not tagged to the due_to of X', async () => {
    const due_to = await noDueTo('Cough', 'finding')
    const tagged = await recordNo(`(no (clinical_finding ${RESPIRATORY_FUNCTION_FINDING}))`)
    assert(!tagged.has(due_to), `a No on ${RESPIRATORY_FUNCTION_FINDING} must not satisfy ${due_to}`)
  })

  itParallel('T0b: a No on X is tagged to the due_to of X', async () => {
    const due_to = await noDueTo('Cough', 'finding')
    const tagged = await recordNo(`(no (clinical_finding ${COUGH}))`)
    assert(tagged.has(due_to), `expected ${due_to} among ${[...tagged].join(', ')}`)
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

  itParallel('T1: a No on X is tagged to (no (active (condition X)))', async () => {
    const due_to = await noActiveConditionDueTo('Diabetes mellitus', 'disorder')
    const tagged = await recordNo(`(no (clinical_finding ${DIABETES}))`)
    assert(tagged.has(due_to), `expected ${due_to} among ${[...tagged].join(', ')}`)
  })

  itParallel('T2c: a No on a narrower or a broader concept is not tagged to (no (active (condition X)))', async () => {
    const due_to = await noActiveConditionDueTo('Diabetes mellitus', 'disorder')
    const narrower = await recordNo(`(no (clinical_finding ${TYPE_2_DIABETES}))`)
    const broader = await recordNo(`(no (clinical_finding ${GLUCOSE_METABOLISM_DISORDER}))`)
    assertEquals({ narrower: narrower.has(due_to), broader: broader.has(due_to) }, { narrower: false, broader: false })
  })

  itParallel('T7b: the brief-history No (status attribute, Self-reported) is tagged to (no (active (condition X)))', async () => {
    const due_to = await noActiveConditionDueTo('Diabetes mellitus', 'disorder')
    const tagged = await recordNo(
      `(finding ${STATUS_ATTRIBUTE.s_expression} ${DIABETES} ${NO_QUALIFIER.s_expression} (qualifier ${SELF_REPORTED_QUALIFIER.s_expression}))`,
    )
    assert(tagged.has(due_to), `expected ${due_to} among ${[...tagged].join(', ')}`)
  })

  itParallel('T7a: the brief-history No (status attribute, Self-reported) is not tagged to (no (clinical_finding X))', async () => {
    const due_to = await noDueTo('Cough', 'finding')
    const tagged = await recordNo(
      `(finding ${STATUS_ATTRIBUTE.s_expression} ${COUGH} ${NO_QUALIFIER.s_expression} (qualifier ${SELF_REPORTED_QUALIFIER.s_expression}))`,
    )
    assert(!tagged.has(due_to), 'a status-attribute No is not a clinical_finding')
  })

  /*
    Decision (2026-12-12): a No satisfies a (no X …) clause when every qualifier and attribute on the
    No is among the clause's. "No cough" denies every cough, so it satisfies "no recurrent cough";
    "no recurrent cough" leaves other cough open, so it does not satisfy "no cough". Self reported (how
    the answer was given) and events (when) are not what the No denies, so they are left out.
  */
  describeParallel("a No's qualifiers and attributes", () => {
    const RECURRENT = '(qualifier (snomed_concept "Recurrent" "qualifier value"))'
    const TENDERNESS = '(snomed_concept "Tenderness" "finding")'
    const site = (name: string) => `(attribute (snomed_concept "Finding site" "attribute") (snomed_concept "${name}" "body structure"))`
    const noRecurrentCough = () => seededDueTo(`(no (finding (snomed_concept "Clinical finding" "finding") ${COUGH} ${RECURRENT}))`)
    // Page 47 (headache): no tenderness over the forehead or cheeks
    const noTendernessOfForehead = () => seededDueTo(`(no (finding (snomed_concept "Clinical finding" "finding") ${TENDERNESS} ${site('Forehead structure')}))`)

    itParallel('T4: a bare No satisfies a qualified clause', async () => {
      const due_to = await noRecurrentCough()
      const tagged = await recordNo(`(no (clinical_finding ${COUGH}))`)
      assert(tagged.has(due_to), `expected ${due_to} among ${[...tagged].join(', ')}`)
    })

    itParallel("T4b: a No with the clause's qualifier satisfies it", async () => {
      const due_to = await noRecurrentCough()
      const tagged = await recordNo(`(no (clinical_finding ${COUGH} ${RECURRENT}))`)
      assert(tagged.has(due_to), `expected ${due_to} among ${[...tagged].join(', ')}`)
    })

    itParallel('T5: a qualified No does not satisfy a bare clause', async () => {
      const due_to = await noDueTo('Cough', 'finding')
      const tagged = await recordNo(`(no (clinical_finding ${COUGH} ${RECURRENT}))`)
      assert(!tagged.has(due_to), `"no recurrent cough" must not satisfy ${due_to}`)
    })

    itParallel('T5b: a bare No satisfies a clause with a finding site, a No at another site does not', async () => {
      const due_to = await noTendernessOfForehead()
      const bare = await recordNo(`(no (clinical_finding ${TENDERNESS}))`)
      const cheek = await recordNo(`(no (clinical_finding ${TENDERNESS} ${site('Cheek structure')}))`)
      assertEquals({ bare: bare.has(due_to), cheek: cheek.has(due_to) }, { bare: true, cheek: false })
    })

    itParallel('T5c: Self reported does not stop a No satisfying a clause', async () => {
      const [bare_clause, qualified_clause] = await Promise.all([noDueTo('Cough', 'finding'), noRecurrentCough()])
      const tagged = await recordNo(`(no (clinical_finding ${COUGH} (qualifier ${SELF_REPORTED_QUALIFIER.s_expression})))`)
      assertEquals({ bare: tagged.has(bare_clause), qualified: tagged.has(qualified_clause) }, { bare: true, qualified: true })
    })
  })
})
