import { afterAll } from 'std/testing/bdd.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { system_priority_evaluations } from '../../db/models/system_priority_evaluations.ts'
import { InsertedRecord, patient_findings } from '../../db/models/patient_findings.ts'
import { RuleRunnerInput, TrxOrDb } from '../../types.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { assertArrayEmpty } from '../../util/arraySize.ts'
import assertLength from '../../util/assertLength.ts'

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

/*
  The records were tagged with the due_tos they satisfy as they were inserted, so the rule
  runners need only be told which records are new.
*/
function asRuleRunnerInput(
  { patient_id, patient_encounter_id, procedure_id, records }: {
    patient_id: string
    patient_encounter_id: string
    procedure_id?: string
    records: InsertedRecord[]
  },
): RuleRunnerInput & { procedure_id?: string } {
  return { listener_id: 'test', listener_name: 'test', patient_id, patient_encounter_id, patient_age_determination: 'adult', procedure_id, records }
}

/*
  Inserts the given findings in the triage warning signs step for a fresh adult
  patient, then runs the system_priority_evaluation rules against them.
*/
async function insertFindingsAndEvaluatePriority(
  trx: TrxOrDb,
  findings: string[],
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
      findings,
    },
  )
  assertLength(inserted_findings.findings, findings.length)

  const result = await system_priority_evaluations.insertSystemPriorityEvaluationsIfNotAlreadyIdentified(
    trx,
    asRuleRunnerInput({
      patient_id,
      patient_encounter_id,
      procedure_id: inserted_findings.procedure_id,
      records: inserted_findings.findings,
    }),
  )

  const triage_levels = await trx.selectFrom('patient_triage_level')
    .innerJoin('patient_records', 'patient_records.id', 'patient_triage_level.id')
    .innerJoin('patient_evaluations', 'patient_evaluations.id', 'patient_triage_level.id')
    .innerJoin(
      'snomed_inferred_canonical_name_and_category',
      'snomed_inferred_canonical_name_and_category.id',
      'patient_records.value_snomed_concept_id',
    )
    .where('patient_records.patient_encounter_id', '=', patient_encounter_id)
    .select([
      'patient_evaluations.rule_id',
      'snomed_inferred_canonical_name_and_category.name as priority',
    ])
    .execute()

  return { result, triage_levels }
}

/*
  Page 60's red box: no stools or flatus in the past 24 hours, with abdominal pain or distension. The rule
  reads that as Obstipation and Unable to break wind, each with an onset at least 24 hours ago.
*/
function constipationWithOnset(hours_ago: number): string[] {
  const onset = `(event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(hours_ago)}")`
  return [
    `(clinical_finding (snomed_concept "Constipation" "finding"))`,
    `(clinical_finding (snomed_concept "Obstipation" "disorder") ${onset})`,
    `(clinical_finding (snomed_concept "Unable to break wind" "finding") ${onset})`,
  ]
}

const DISTENSION_OF_ABDOMEN = `(clinical_finding (snomed_concept "Distension of abdomen" "finding"))`

describeParallel('db/models/system_priority_evaluations.ts', () => {
  afterAll(() => db.destroy())

  itParallel(
    "is not urgent if constipation onset was only 20 hours ago even if there's also Distension of abdomen",
    async () => {
      const { result, triage_levels } = await insertFindingsAndEvaluatePriority(db, [
        ...constipationWithOnset(20),
        DISTENSION_OF_ABDOMEN,
      ])

      assert(!result.startsWith('Inserted'), `Expected no priority evaluation to be inserted, but got: ${result}`)
      assertArrayEmpty(triage_levels)
    },
  )

  itParallel(
    "is urgent if constipation onset was >24 hours ago if there's also Distension of abdomen",
    async () => {
      const { result, triage_levels } = await insertFindingsAndEvaluatePriority(db, [
        ...constipationWithOnset(48),
        DISTENSION_OF_ABDOMEN,
      ])

      assertEquals(result, 'Inserted 1 priority evaluation(s)')
      assertLength(triage_levels, 1)
      const [triage_level] = triage_levels
      assert(triage_level)
      assertEquals(triage_level.priority, 'Urgent')
      assert(triage_level.rule_id, 'Triage level should be attributed to the system_priority_evaluation rule')
    },
  )
})
