import { afterAll } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import {
  DIABETES,
  diagnosis,
  type Entry,
  inError,
  no,
  NO_SECOND_ENCOUNTER,
  resolving,
  Scenario,
  statusNo,
  statusYes,
  TYPE_2_DIABETES,
  yes,
} from 'test/_helpers/active_condition_scenarios.ts'
import { brief_history } from '../../db/models/brief_history.ts'
import { COMMON_CONDITIONS } from '../../shared/brief_history.ts'

/*
  What brief history shows as keeping each condition active: every record satisfying
  (active (condition X possible)), most recent first, as "<type> <concept>". These are what a No
  in a later encounter would resolve, so the page lists them before it does.
*/
async function activeDiabetes(first: Entry[], second: Entry[] | typeof NO_SECOND_ENCOUNTER) {
  const scenario = await Scenario.create(first, second)
  const active = await brief_history.activeRecords(db, {
    patient_id: scenario.patient_id,
    patient_encounter_id: scenario.current.patient_encounter_id,
    health_worker_id: scenario.current.health_worker.id,
    conditions: COMMON_CONDITIONS,
  })
  return active.diabetes.map((record) => `${record.type} ${record.specific_snomed_concept_name}`)
}

describeParallel('brief_history.activeRecords', () => {
  afterAll(() => db.destroy())

  itParallel('lists every record keeping the condition active: findings, statuses and diagnoses, narrower ones too', async () => {
    assertEquals(
      await activeDiabetes([statusYes(DIABETES), yes(TYPE_2_DIABETES), diagnosis(DIABETES, 'possible')], []),
      ['evaluation Diabetes mellitus', 'finding Diabetes mellitus type 2', 'finding Diabetes mellitus'],
    )
  })

  itParallel('lists this encounter’s records too', async () => {
    assertEquals(await activeDiabetes([statusYes(DIABETES)], NO_SECOND_ENCOUNTER), ['finding Diabetes mellitus'])
  })

  itParallel('lists nothing for a No', async () => {
    assertEquals(await activeDiabetes([statusNo(DIABETES), no(TYPE_2_DIABETES)], []), [])
  })

  itParallel('lists nothing once resolved', async () => {
    assertEquals(await activeDiabetes([statusYes(DIABETES), yes(TYPE_2_DIABETES)], [resolving(no(DIABETES))]), [])
  })

  itParallel('lists nothing entered in error', async () => {
    assertEquals(await activeDiabetes([inError(statusYes(DIABETES))], []), [])
  })

  itParallel('lists nothing for a condition with no records', async () => {
    const scenario = await Scenario.create([statusYes(DIABETES)], [])
    const active = await brief_history.activeRecords(db, {
      patient_id: scenario.patient_id,
      patient_encounter_id: scenario.current.patient_encounter_id,
      health_worker_id: scenario.current.health_worker.id,
      conditions: COMMON_CONDITIONS,
    })
    assertEquals(active.hiv, [])
  })
})
