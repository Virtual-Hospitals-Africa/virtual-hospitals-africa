import { afterAll } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { DIABETES, type Entry, inError, no, NO_SECOND_ENCOUNTER, resolving, Scenario, yes } from 'test/_helpers/active_condition_scenarios.ts'
import { still_present_findings } from '../../db/models/still_present_findings.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { patient_encounters } from '../../db/models/patient_encounters.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import {
  insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest,
  insertReturningSeekingTreatmentWithEmployeeForTest,
} from 'test/_helpers/workflows.ts'

const COUGH = '(snomed_concept "Cough" "finding")'
const HEADACHE = '(snomed_concept "Headache" "finding")'
const COUGH_RESOLVED_LAST_WEEK = `(clinical_finding ${COUGH} (event (snomed_concept "Resolved" "qualifier value") "${
  new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
}"))`

/*
  What the "Since the last visit" panel of the second encounter asks about, given what was recorded
  in the first and in the second. A finding resolved by an answer in the second encounter is still
  listed, so the panel can show it answered.
*/
async function listed(first: Entry[], second: Entry[] | typeof NO_SECOND_ENCOUNTER) {
  const scenario = await Scenario.create(first, second)
  const findings = await still_present_findings.forEncounter(db, {
    patient_id: scenario.patient_id,
    patient_encounter_id: scenario.current.patient_encounter_id,
  })
  return findings.map(({ finding, resolved_in_this_encounter }) =>
    `${finding.specific_snomed_concept_name}${resolved_in_this_encounter ? ', resolved in this encounter' : ''}`
  )
}

describeParallel('db/models/still_present_findings.ts', () => {
  afterAll(() => db.destroy())

  itParallel('lists a symptom-like finding recorded Yes in an earlier encounter', async () => {
    assertEquals(await listed([yes(COUGH), yes(HEADACHE)], []), ['Cough', 'Headache'])
  })

  itParallel('lists a finding recorded Yes in more than one earlier encounter once', async () => {
    assertEquals(await listed([yes(COUGH), yes(COUGH)], []), ['Cough'])
  })

  itParallel('does not list a disorder', async () => {
    assertEquals(await listed([yes(DIABETES)], []), [])
  })

  itParallel("does not list this encounter's findings", async () => {
    assertEquals(await listed([yes(COUGH)], NO_SECOND_ENCOUNTER), [])
  })

  itParallel('does not list a No', async () => {
    assertEquals(await listed([no(COUGH)], []), [])
  })

  itParallel('does not list a finding entered in error', async () => {
    assertEquals(await listed([inError(yes(COUGH))], []), [])
  })

  itParallel('does not list a finding resolved before this encounter', async () => {
    assertEquals(await listed([yes(COUGH), resolving(no(COUGH))], []), [])
  })

  // Only the resolve route (or brief history) resolves: a No recorded elsewhere leaves the Yes to be asked about
  itParallel('still lists a finding answered No without resolving it', async () => {
    assertEquals(await listed([yes(COUGH), no(COUGH)], []), ['Cough'])
  })

  itParallel('does not list a finding recorded with the date it resolved', async () => {
    assertEquals(await listed([COUGH_RESOLVED_LAST_WEEK], []), [])
  })

  itParallel('lists a finding resolved in this encounter as such', async () => {
    assertEquals(await listed([yes(COUGH)], [resolving(no(COUGH))]), ['Cough, resolved in this encounter'])
  })

  // Only what the patient reported as symptoms, not what was observed or measured (AVPU, auscultation, dipstick)
  itParallel('does not list a finding recorded at a step other than warning signs', async () => {
    const first = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const recordAt = (step: 'warning_signs' | 'measure_vitals', concept: string) =>
      patient_findings.insertMany(db, {
        patient_id: first.patient_id,
        patient_encounter_id: first.patient_encounter_id,
        patient_encounter_employee_id: first.employee.patient_encounter_employee_id,
        employment_id: first.employee.employee_id,
        patient_age_determination: 'adult',
        procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage![step].snomed_concept_id },
        findings: [`(clinical_finding ${concept})`],
      })
    await recordAt('measure_vitals', COUGH)
    await recordAt('warning_signs', HEADACHE)
    await patient_encounters.close(db, { patient_encounter_id: first.patient_encounter_id })
    const second = await insertReturningSeekingTreatmentWithEmployeeForTest(db, first.organization.id, {
      patient_id: first.patient_id,
      employment_id: first.employee.employee_id,
    })

    const findings = await still_present_findings.forEncounter(db, {
      patient_id: first.patient_id,
      patient_encounter_id: second.patient_encounter_id,
    })
    assertEquals(findings.map(({ finding }) => finding.specific_snomed_concept_name), ['Headache'])
  })

  /*
    Only the last visit is asked about (decided 2026-12-12). This assumes the panel is answered at
    every encounter: a symptom still present at the last visit was asked about there and, if it
    persisted, recorded again, so nothing older needs asking about.
  */
  itParallel('does not list a finding recorded only at a visit before the last', async () => {
    const first = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    await patient_findings.insertMany(db, {
      patient_id: first.patient_id,
      patient_encounter_id: first.patient_encounter_id,
      patient_encounter_employee_id: first.employee.patient_encounter_employee_id,
      employment_id: first.employee.employee_id,
      patient_age_determination: 'adult',
      procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id },
      findings: [`(clinical_finding ${COUGH})`],
    })
    await patient_encounters.close(db, { patient_encounter_id: first.patient_encounter_id })
    const returning = { patient_id: first.patient_id, employment_id: first.employee.employee_id }
    const second = await insertReturningSeekingTreatmentWithEmployeeForTest(db, first.organization.id, returning)
    await patient_encounters.close(db, { patient_encounter_id: second.patient_encounter_id })
    const third = await insertReturningSeekingTreatmentWithEmployeeForTest(db, first.organization.id, returning)

    const findings = await still_present_findings.forEncounter(db, {
      patient_id: first.patient_id,
      patient_encounter_id: third.patient_encounter_id,
    })
    assertEquals(findings, [])
  })
})
