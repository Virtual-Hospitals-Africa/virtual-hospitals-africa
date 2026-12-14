import { afterAll } from 'std/testing/bdd.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { assert } from 'std/assert/assert.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { TrxOrDb } from '../../types.ts'
import { normalForm } from '../../shared/s_expression.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { nameAndCategorySnomedConceptBase } from '../../db/models/s_expression.ts'
import type { Lang } from '../../shared/s_expression_schemas.ts'
import { ATTRIBUTE, CLINICAL_FINDING, FINDING_SITE } from '../../shared/snomed_concepts.ts'

// Seeded via the system_priority_evaluation "Urgent: constipation with no stools or flatus for
// 24 hours" (page 60) and the strangulated groin hernia rules (page 42)
const OBSTIPATION_ONSET_S_EXPRESSION =
  `(>= (onset (finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Obstipation" "disorder"))) (time_ago 24 hours))`

const BITE_WOUND_S_EXPRESSION = normalForm('(clinical_finding (snomed_concept "Bite - wound" "disorder"))')

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

/*
  insertMany (through insertOnePositive and insertMeasurements) tags the records it inserts with
  the due_tos they satisfy as part of the same statement, so the rows are expected to be there
  as soon as the insert returns.
*/
async function insertFindingAndReadSatisfiedDueTos(
  trx: TrxOrDb,
  finding: string,
) {
  const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(trx)
  const inserted_findings = await patient_findings.insertMany(
    trx,
    {
      patient_id,
      patient_encounter_id,
      patient_encounter_employee_id: employee.patient_encounter_employee_id,
      employment_id: employee.employee_id,
      patient_age_determination: 'adult',
      procedure: {
        create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
      },
      findings: [finding],
    },
  )

  const [inserted_finding] = inserted_findings.findings
  assert(inserted_finding)

  return trx.selectFrom('patient_record_satisfying_due_tos')
    .innerJoin('due_to', 'due_to.id', 'patient_record_satisfying_due_tos.due_to_id')
    .where('patient_record_satisfying_due_tos.patient_record_id', '=', inserted_finding.id)
    .select('due_to.s_expression')
    .execute()
}

describeParallel('due_to tagging and tables', () => {
  afterAll(() => db.destroy())

  describeParallel('tagging inserted records', () => {
    itParallel('tags an inserted finding with the due_tos it satisfies within the inserting statement', async () => {
      const satisfying = await insertFindingAndReadSatisfiedDueTos(db, BITE_WOUND_S_EXPRESSION)
      assert(
        satisfying.some((row) => row.s_expression === BITE_WOUND_S_EXPRESSION),
        `Bite - wound should satisfy ${BITE_WOUND_S_EXPRESSION}, but only satisfied:\n${satisfying.map((row) => row.s_expression).join('\n')}`,
      )
    })

    itParallel('does not tag a negative finding', async () => {
      const satisfying = await insertFindingAndReadSatisfiedDueTos(db, `(no ${BITE_WOUND_S_EXPRESSION})`)
      assert(satisfying.length === 0, `A negative finding should satisfy no due_to, but satisfied:\n${satisfying.map((row) => row.s_expression).join('\n')}`)
    })

    itParallel('tags a finding whose onset event satisfies an event_time_comparison due_to', async () => {
      const satisfying = await insertFindingAndReadSatisfiedDueTos(
        db,
        `(clinical_finding (snomed_concept "Obstipation" "disorder") (event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(48)}"))`,
      )
      assert(
        satisfying.some((row) => row.s_expression === OBSTIPATION_ONSET_S_EXPRESSION),
        `Obstipation with onset 48 hours ago should satisfy ${OBSTIPATION_ONSET_S_EXPRESSION}, but only satisfied:\n${
          satisfying.map((row) => row.s_expression).join('\n')
        }`,
      )
    })

    itParallel('does not tag a finding whose onset event falls outside the compared range', async () => {
      const satisfying = await insertFindingAndReadSatisfiedDueTos(
        db,
        `(clinical_finding (snomed_concept "Obstipation" "disorder") (event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(1)}"))`,
      )
      assert(
        satisfying.every((row) => row.s_expression !== OBSTIPATION_ONSET_S_EXPRESSION),
        `Obstipation with onset 1 hour ago should not satisfy ${OBSTIPATION_ONSET_S_EXPRESSION}`,
      )
    })

    itParallel('does not tag a finding of an unrelated concept against an event_time_comparison due_to', async () => {
      const satisfying = await insertFindingAndReadSatisfiedDueTos(
        db,
        `(clinical_finding (snomed_concept "Common cold" "disorder") (event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(48)}"))`,
      )
      assert(
        satisfying.every((row) => row.s_expression !== OBSTIPATION_ONSET_S_EXPRESSION),
        `Common cold should not satisfy ${OBSTIPATION_ONSET_S_EXPRESSION}`,
      )
    })
  })

  async function idOf(name: string, category: string): Promise<string> {
    const { id } = await nameAndCategorySnomedConceptBase(db, { name, category: category as Lang['snomed_concept']['category'] })
      .executeTakeFirstOrThrow()
    return id
  }

  const WOUND_EXCLUDING_BITE = normalForm(
    '(clinical_finding (snomed_concept "Wound" "disorder") (excluding (clinical_finding (snomed_concept "Bite - wound" "disorder"))))',
  )

  // From 28-anaphylaxis.lisp, as compiled. normalForm does not take a comparison.
  const ITCHING_NASAL_ONSET_OVER_4_WEEKS =
    '(>= (onset (finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Itching" "finding") (attribute (snomed_concept "Finding site" "attribute") (snomed_concept "Nasal structure" "body structure")))) (time_ago 4 weeks))'

  describeParallel('due_to tables', () => {
    itParallel('stores the exclusion of Wound excluding Bite - wound on due_to_findings', async () => {
      const row = await db.selectFrom('due_to')
        .innerJoin('due_to_findings', 'due_to_findings.id', 'due_to.id')
        .where('due_to.s_expression', '=', WOUND_EXCLUDING_BITE)
        .select(['excluding_root_snomed_concept_id', 'excluding_specific_snomed_concept_id', 'is_somehow_qualified'])
        .executeTakeFirstOrThrow()
      assertEquals(row, {
        excluding_root_snomed_concept_id: CLINICAL_FINDING.id,
        excluding_specific_snomed_concept_id: await idOf('Bite - wound', 'disorder'),
        is_somehow_qualified: true,
      })
    })

    itParallel('stores the Finding site of an onset subject as a due_to_qualifiers row', async () => {
      const rows = await db.selectFrom('due_to_qualifiers')
        .innerJoin('due_to', 'due_to.id', 'due_to_qualifiers.due_to_id')
        .where('due_to.s_expression', '=', ITCHING_NASAL_ONSET_OVER_4_WEEKS)
        .select(['due_to_qualifiers.root_snomed_concept_id', 'due_to_qualifiers.specific_snomed_concept_id', 'due_to_qualifiers.value_snomed_concept_id'])
        .execute()
      assertEquals(rows, [{
        root_snomed_concept_id: ATTRIBUTE.id,
        specific_snomed_concept_id: FINDING_SITE.id,
        value_snomed_concept_id: await idOf('Nasal structure', 'body structure'),
      }])
    })
  })
})
