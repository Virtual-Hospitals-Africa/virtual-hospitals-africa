import { afterAll } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assert } from 'std/assert/assert.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { additional_tasks } from '../../db/models/additional_tasks.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { patient_encounters } from '../../db/models/patient_encounters.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { exists } from '../../util/exists.ts'

const INSECT_BITE = '(clinical_finding (snomed_concept "Insect bite - wound" "disorder"))'
const SNAKE_BITE = '(clinical_finding (snomed_concept "Snake bite - wound" "disorder"))'
const SPIDER_BITE = '(clinical_finding (snomed_concept "Spider bite wound" "disorder"))'

/*
  The additional tasks page's check_for tasks, as the follow up groups the warning signs page
  shows: one per cause, each finding carrying the tasks that check for it and any record this
  encounter already made for it.
*/
async function biteFollowUps({ bite_s_expression = INSECT_BITE, also_recorded = [] }: { bite_s_expression?: string; also_recorded?: string[] } = {}) {
  const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
  const recorded = await patient_findings.insertMany(db, {
    patient_id,
    patient_encounter_id,
    patient_encounter_employee_id: employee.patient_encounter_employee_id,
    employment_id: employee.employee_id,
    patient_age_determination: 'adult',
    procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id },
    findings: [bite_s_expression, ...also_recorded],
  })
  const bite = exists(recorded.findings[0])
  await additional_tasks.insertTasksIfNotAlreadyIdentified(db, {
    patient_id,
    patient_encounter_id,
    patient_age_determination: 'adult',
    records: [{ id: bite.id, existence: 'Yes' }],
  })
  const encounter = await patient_encounters.getById(db, patient_encounter_id)
  return additional_tasks.followUpGroups(db, { health_worker_id: employee.health_worker_id, encounter })
}

describeParallel('additional_tasks.followUpGroups', () => {
  afterAll(() => db.destroy())

  itParallel('groups the check_for findings by the record their tasks are due to', async () => {
    const groups = await biteFollowUps()
    assertEquals(groups.map((group) => group.due_to.display), ['Insect bite - wound'])
    const [group] = groups
    const snake_bite = exists(group.findings_to_check_for.find((finding) => finding.name === 'Snake bite - wound'))
    assertEquals(
      { name: snake_bite.name, task_ids: snake_bite.task_ids, existing_record: snake_bite.existing_record },
      { name: 'Snake bite - wound', task_ids: ['Check for urgent bite/sting conditions'], existing_record: null },
    )
  })

  itParallel('carries the record this encounter already made for a finding', async () => {
    const groups = await biteFollowUps({ also_recorded: [`(no ${SNAKE_BITE})`] })
    const snake_bite = exists(groups[0].findings_to_check_for.find((finding) => finding.name === 'Snake bite - wound'))
    assertEquals(snake_bite.existing_record?.existence, 'No')
  })

  // A finding two tasks check for is listed once, carrying both, so "None of the above" answers both tasks.
  // A spider bite opens page 29's spider bite task and, as a wound, page 30's injured patient task:
  // both check for Restlessness
  itParallel('lists a finding checked for by more than one task once, with each task', async () => {
    const groups = await biteFollowUps({ bite_s_expression: SPIDER_BITE })
    const findings = groups.flatMap((group) => group.findings_to_check_for)
    const s_expressions = findings.map((finding) => finding.s_expression)
    assertEquals(s_expressions.length, new Set(s_expressions).size)
    const task_ids = new Set(findings.flatMap((finding) => finding.task_ids))
    assert(task_ids.has('Check spider bite for drooling, restlessness or muscle cramps'))
    assert(task_ids.has('Check for urgent injured patient conditions'))
    const restlessness = exists(findings.find((finding) => finding.name === 'Restlessness'))
    assertEquals(restlessness.task_ids, ['Check for urgent injured patient conditions', 'Check spider bite for drooling, restlessness or muscle cramps'])
  })
})
