import { afterAll } from 'std/testing/bdd.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { assert } from 'std/assert/assert.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { TrxOrDb } from '../../types.ts'
import { normalForm, parseWithSchema } from '../../shared/s_expression.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { nameAndCategorySnomedConceptBase } from '../../db/models/s_expression.ts'
import { insertable_finding_base, type InsertableFindingBase, type Lang } from '../../shared/s_expression_schemas.ts'
import { due_to } from '../../db/models/due_to.ts'
import type { AgeDetermination } from '../../db.d.ts'
import { ATTRIBUTE, CLINICAL_FINDING, FINDING_SITE } from '../../shared/snomed_concepts.ts'

// Seeded via the system_priority_evaluation "Urgent: constipation lasting over
// 24 hours with abdominal pain"
const CONSTIPATION_ONSET_S_EXPRESSION =
  `(>= (onset (finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Constipation" "finding"))) (time_ago 24 hours))`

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

describeParallel('db/models/due_to.ts', () => {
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
        `(clinical_finding (snomed_concept "Constipation" "finding") (event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(48)}"))`,
      )
      assert(
        satisfying.some((row) => row.s_expression === CONSTIPATION_ONSET_S_EXPRESSION),
        `Constipation with onset 48 hours ago should satisfy ${CONSTIPATION_ONSET_S_EXPRESSION}, but only satisfied:\n${
          satisfying.map((row) => row.s_expression).join('\n')
        }`,
      )
    })

    itParallel('does not tag a finding whose onset event falls outside the compared range', async () => {
      const satisfying = await insertFindingAndReadSatisfiedDueTos(
        db,
        `(clinical_finding (snomed_concept "Constipation" "finding") (event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(1)}"))`,
      )
      assert(
        satisfying.every((row) => row.s_expression !== CONSTIPATION_ONSET_S_EXPRESSION),
        `Constipation with onset 1 hour ago should not satisfy ${CONSTIPATION_ONSET_S_EXPRESSION}`,
      )
    })

    itParallel('does not tag a finding of an unrelated concept against an event_time_comparison due_to', async () => {
      const satisfying = await insertFindingAndReadSatisfiedDueTos(
        db,
        `(clinical_finding (snomed_concept "Common cold" "disorder") (event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(48)}"))`,
      )
      assert(
        satisfying.every((row) => row.s_expression !== CONSTIPATION_ONSET_S_EXPRESSION),
        `Common cold should not satisfy ${CONSTIPATION_ONSET_S_EXPRESSION}`,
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

  const NASAL = '(finding_site (snomed_concept "Nasal structure" "body structure"))'
  const ITCHING = '(snomed_concept "Itching" "finding")'
  const onset = (hours: number) => `(event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(hours)}")`
  const WEEK = 7 * 24

  const NAUSEA = normalForm('(clinical_finding (snomed_concept "Nausea" "finding"))')
  const NAUSEA_SUDDEN_ONSET = normalForm('(clinical_finding (snomed_concept "Nausea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))')
  const FEVER_CONDITION = normalForm('(active (condition (snomed_concept "Fever" "finding") possible))')
  const WOUND = normalForm('(clinical_finding (snomed_concept "Wound" "disorder"))')
  const ITCHING_NASAL = normalForm(`(clinical_finding ${ITCHING} ${NASAL})`)
  const NASAL_FINDING_SITE = normalForm(`(finding (snomed_concept "Clinical finding" "finding") ${NASAL})`)
  const COLD_HANDS = normalForm('(clinical_finding (snomed_concept "Cold hands" "finding"))')
  const BODY_FLUID_EXPOSURE = normalForm(
    '(finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Body fluid" "substance"))',
  )

  describeParallel('due_to.forHypotheticalPositiveFinding', () => {
    function matches(finding: string, patient_age_determination: AgeDetermination = 'adult') {
      return due_to.forHypotheticalPositiveFinding(db, {
        patient_age_determination,
        finding: parseWithSchema(finding, insertable_finding_base) as InsertableFindingBase & { existence: 'Yes' },
      })
    }
    async function matching(finding: string, patient_age_determination?: AgeDetermination) {
      return (await matches(finding, patient_age_determination)).map((match) => match.s_expression)
    }
    function assertIncludes(s_expressions: string[], expected: string) {
      assert(s_expressions.includes(expected), `Expected ${expected} among:\n${s_expressions.join('\n')}`)
    }
    function assertExcludes(s_expressions: string[], unexpected: string) {
      assert(!s_expressions.includes(unexpected), `Did not expect ${unexpected}`)
    }

    itParallel('matches a plain finding due_to', async () => {
      assertIncludes(await matching('(clinical_finding (snomed_concept "Nausea" "finding"))'), NAUSEA)
    })

    itParallel('matches a positive condition due_to', async () => {
      assertIncludes(await matching('(clinical_finding (snomed_concept "Fever" "finding"))'), FEVER_CONDITION)
    })

    itParallel('matches a due_to of an ancestor concept', async () => {
      assertIncludes(await matching('(clinical_finding (snomed_concept "Bite - wound" "disorder"))'), WOUND)
    })

    itParallel('does not match a due_to that excludes the finding', async () => {
      assertExcludes(await matching('(clinical_finding (snomed_concept "Bite - wound" "disorder"))'), WOUND_EXCLUDING_BITE)
    })

    itParallel('matches a due_to whose exclusion the finding does not meet', async () => {
      assertIncludes(await matching('(clinical_finding (snomed_concept "Wound" "disorder"))'), WOUND_EXCLUDING_BITE)
    })

    itParallel('does not match a due_to whose qualifier the finding lacks', async () => {
      assertExcludes(await matching('(clinical_finding (snomed_concept "Nausea" "finding"))'), NAUSEA_SUDDEN_ONSET)
    })

    itParallel('matches a due_to whose qualifier the finding carries', async () => {
      assertIncludes(
        await matching('(clinical_finding (snomed_concept "Nausea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))'),
        NAUSEA_SUDDEN_ONSET,
      )
    })

    itParallel('matches a due_to whose attribute the finding carries', async () => {
      assertIncludes(await matching(`(clinical_finding ${ITCHING} ${NASAL})`), ITCHING_NASAL)
    })

    itParallel('does not match a due_to whose attribute the finding lacks', async () => {
      assertExcludes(await matching(`(clinical_finding ${ITCHING})`), ITCHING_NASAL)
    })

    itParallel('matches a finding_site due_to by the Finding site SNOMED defines for the concept', async () => {
      assertIncludes(await matching('(clinical_finding (snomed_concept "Rhinitis" "disorder"))'), NASAL_FINDING_SITE)
    })

    itParallel('matches an event time comparison the onset meets', async () => {
      assertIncludes(await matching(`(clinical_finding ${ITCHING} ${NASAL} ${onset(5 * WEEK)})`), ITCHING_NASAL_ONSET_OVER_4_WEEKS)
    })

    itParallel('does not match an event time comparison the onset does not meet', async () => {
      assertExcludes(await matching(`(clinical_finding ${ITCHING} ${NASAL} ${onset(WEEK)})`), ITCHING_NASAL_ONSET_OVER_4_WEEKS)
    })

    itParallel('does not match an event time comparison when the subject lacks its attribute', async () => {
      assertExcludes(await matching(`(clinical_finding ${ITCHING} ${onset(5 * WEEK)})`), ITCHING_NASAL_ONSET_OVER_4_WEEKS)
    })

    itParallel('still matches plain due_tos when the finding carries an onset', async () => {
      assertIncludes(await matching(`(clinical_finding ${ITCHING} ${NASAL} ${onset(5 * WEEK)})`), ITCHING_NASAL)
    })

    itParallel("only matches due_tos for the patient's age determination", async () => {
      const finding = '(clinical_finding (snomed_concept "Cold hands" "finding"))'
      assertExcludes(await matching(finding, 'adult'), COLD_HANDS)
      assertIncludes(await matching(finding, 'older child'), COLD_HANDS)
    })

    itParallel('never matches a negative due_to', async () => {
      const s_expressions = await matching('(clinical_finding (snomed_concept "Wound" "disorder"))')
      assert(s_expressions.length)
      assert(s_expressions.every((s_expression) => !s_expression.startsWith('(no ')), s_expressions.join('\n'))
    })

    itParallel('returns each due_to once', async () => {
      const ids = (await matches(`(clinical_finding ${ITCHING} ${NASAL} ${onset(5 * WEEK)})`)).map((match) => match.due_to_id)
      assertEquals(new Set(ids).size, ids.length)
    })

    itParallel('matches a finding outside Clinical finding without matching conditions', async () => {
      const s_expressions = await matching(BODY_FLUID_EXPOSURE)
      assertIncludes(s_expressions, BODY_FLUID_EXPOSURE)
      assert(s_expressions.every((s_expression) => !s_expression.includes('(condition ')), s_expressions.join('\n'))
    })

    itParallel('matches nothing for a concept SNOMED does not know', async () => {
      assertEquals(await matches('(clinical_finding (snomed_concept "Not a real concept" "finding"))'), [])
    })

    itParallel('matches nothing for a concept SNOMED does not know, even at a known finding site', async () => {
      assertEquals(await matches(`(clinical_finding (snomed_concept "Not a real concept" "finding") ${NASAL})`), [])
    })

    itParallel('carries no history', async () => {
      const results = await matches('(clinical_finding (snomed_concept "Nausea" "finding"))')
      assert(results.length)
      for (const result of results) assertEquals(Object.keys(result).sort(), ['due_to_id', 's_expression'])
    })
  })
})
