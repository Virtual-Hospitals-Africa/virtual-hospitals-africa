import { afterAll } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assert } from 'std/assert/assert.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from '../_helpers/testParallel.ts'
import { inError, no, NO_SECOND_ENCOUNTER, Scenario, yes } from '../_helpers/active_condition_scenarios.ts'
import { FlaggedAssessment, patient_vitals, presetAssessments } from '../../db/models/patient_vitals.ts'
import { patient_evaluation_scores } from '../../db/models/patient_evaluation_scores.ts'
import { markEnteredInError } from '../../db/models/patient_records_base.ts'
import { assessmentOptionSExpression } from '../../shared/vitals.ts'
import { EVALUATION_ACTION, TRAUMA_SCORE } from '../../shared/snomed_concepts.ts'
import { SATS_2023_RULE_NAME } from '../../shared/sats.ts'
import { normalForm } from '../../shared/s_expression.ts'

/*
  What the vitals page presets each SATS assessment to: the option this encounter already answered,
  through a still-valid Yes on the option's concept or a narrower one (a bite answers "Trauma: Yes").
*/

const BITE = '(snomed_concept "Bite - wound" "disorder")'
const BURN = '(snomed_concept "Burn" "disorder")'
const RESPONDS_TO_PAIN = '(snomed_concept "Responds to pain" "finding")'
const UNRESPONSIVE = '(snomed_concept "Unresponsive" "finding")'
const ACUTE_CONFUSION = '(snomed_concept "Acute confusion" "finding")'

function flagged(scenario: Scenario) {
  return patient_vitals.flaggedThisEncounter(db, {
    patient_id: scenario.patient_id,
    patient_encounter_id: scenario.current.patient_encounter_id,
    health_worker_id: scenario.current.health_worker.id,
    age_determination: 'adult',
  })
}

function summarize(flags: FlaggedAssessment[]) {
  return flags.map(({ vital, option_s_expression, score, s_expression, scored }) => ({ vital, option_s_expression, score, s_expression, scored }))
}

async function procedureIdOf(record_id: string) {
  const { procedure_id } = await db.selectFrom('patient_findings').where('id', '=', record_id).select('procedure_id').executeTakeFirstOrThrow()
  assert(procedure_id)
  return procedure_id
}

function scoreTrauma(scenario: Scenario, record_id: string) {
  return patient_evaluation_scores.insertOneNested(db, {
    score: 1,
    patient_id: scenario.patient_id,
    patient_encounter_id: scenario.current.patient_encounter_id,
    by_system: true,
    rule_id: SATS_2023_RULE_NAME,
    evaluates_record_id: record_id,
    evaluation: `(evaluation ${EVALUATION_ACTION.s_expression} ${TRAUMA_SCORE.s_expression})`,
  })
}

describeParallel('vitals assessments answered this encounter', () => {
  afterAll(() => db.destroy())

  describeParallel('patient_vitals.flaggedThisEncounter', () => {
    itParallel('a narrower Yes this encounter flags the option it falls under', async () => {
      const scenario = await Scenario.create([yes(BITE)], NO_SECOND_ENCOUNTER)
      assertEquals(summarize(await flagged(scenario)), [{
        vital: 'trauma_presence',
        option_s_expression: assessmentOptionSExpression('trauma_presence', 'Yes'),
        score: 1,
        s_expression: normalForm(yes(BITE)),
        scored: false,
      }])
    })

    itParallel('a Yes from an earlier encounter flags nothing', async () => {
      const scenario = await Scenario.create([yes(BITE)], [])
      assertEquals(await flagged(scenario), [])
    })

    itParallel('a Yes entered in error flags nothing', async () => {
      const scenario = await Scenario.create([inError(yes(BITE))], NO_SECOND_ENCOUNTER)
      assertEquals(await flagged(scenario), [])
    })

    itParallel('a No flags nothing', async () => {
      const scenario = await Scenario.create([no(BITE)], NO_SECOND_ENCOUNTER)
      assertEquals(await flagged(scenario), [])
    })

    itParallel('a narrower finding than "Confused" flags it', async () => {
      const scenario = await Scenario.create([yes(ACUTE_CONFUSION)], NO_SECOND_ENCOUNTER)
      assertEquals(summarize(await flagged(scenario)).map(({ vital, option_s_expression }) => ({ vital, option_s_expression })), [{
        vital: 'consciousness',
        option_s_expression: assessmentOptionSExpression('consciousness', 'Confused'),
      }])
    })

    itParallel('notes whether the record already carries the score for its assessment', async () => {
      const scenario = await Scenario.create([yes(BITE)], NO_SECOND_ENCOUNTER)
      await scoreTrauma(scenario, scenario.idOf(yes(BITE)))
      assertEquals(summarize(await flagged(scenario)).map(({ scored }) => scored), [true])
    })

    describeParallel('presetAssessments', () => {
      itParallel('presets the most severe option flagged', async () => {
        const scenario = await Scenario.create([yes(UNRESPONSIVE), yes(RESPONDS_TO_PAIN)], NO_SECOND_ENCOUNTER)
        const presets = presetAssessments(await flagged(scenario))
        assertEquals(presets.consciousness?.option_s_expression, assessmentOptionSExpression('consciousness', 'Unresponsive'))
        assertEquals(presets.consciousness?.record.id, scenario.idOf(yes(UNRESPONSIVE)))
      })

      itParallel('among records for the same option, presets the most recent', async () => {
        const scenario = await Scenario.create([yes(BURN), yes(BITE)], NO_SECOND_ENCOUNTER)
        const presets = presetAssessments(await flagged(scenario))
        assertEquals(presets.trauma_presence?.record.id, scenario.idOf(yes(BITE)))
        assertEquals(presets.trauma_presence?.s_expression, normalForm(yes(BITE)))
      })
    })
  })

  describeParallel('patient_evaluation_scores.totalTEWSEncounterScore', () => {
    itParallel('counts one trauma score though two records carry one', async () => {
      const scenario = await Scenario.create([yes(BURN), yes(BITE)], NO_SECOND_ENCOUNTER)
      await scoreTrauma(scenario, scenario.idOf(yes(BURN)))
      await scoreTrauma(scenario, scenario.idOf(yes(BITE)))
      const { total_score } = await patient_evaluation_scores.totalTEWSEncounterScore(db, {
        patient_id: scenario.patient_id,
        patient_encounter_id: scenario.current.patient_encounter_id,
      })
      assertEquals(total_score, 1)
    })

    itParallel('does not count the score of a record entered in error', async () => {
      const scenario = await Scenario.create([yes(BITE)], NO_SECOND_ENCOUNTER)
      const bite_id = scenario.idOf(yes(BITE))
      await scoreTrauma(scenario, bite_id)
      await markEnteredInError(db, {
        patient_id: scenario.patient_id,
        patient_encounter_id: scenario.current.patient_encounter_id,
        employment_id: scenario.current.employee.employee_id,
        procedure_id: await procedureIdOf(bite_id),
        altered_record_ids: [bite_id],
      })
      const { total_score } = await patient_evaluation_scores.totalTEWSEncounterScore(db, {
        patient_id: scenario.patient_id,
        patient_encounter_id: scenario.current.patient_encounter_id,
      })
      assertEquals(total_score ?? 0, 0)
    })
  })
})
