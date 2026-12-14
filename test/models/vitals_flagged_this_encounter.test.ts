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
import { EVALUATION_ACTION, TRAUMA_SCORE, TRIAGE_INDEX } from '../../shared/snomed_concepts.ts'
import { rule_reconciliation } from '../../db/models/rule_reconciliation.ts'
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

function scoreTrauma(scenario: Scenario, record_id: string, score = 1) {
  return patient_evaluation_scores.insertOneNested(db, {
    score,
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
      assertEquals(total_score, 0)
    })
  })

  /*
    The TEWS total and the triage level it gives are stored when vitals are submitted. Retracting a
    record that carries a score afterwards recomputes them, replacing the stored ones (ALTERED by
    the system), so a lower total can lower the level.
  */
  describeParallel('recomputing the TEWS total on retraction', () => {
    async function stillValidTEWS(scenario: Scenario) {
      const patient = { patient_id: scenario.patient_id, patient_encounter_id: scenario.current.patient_encounter_id }
      const [totals, levels] = await Promise.all([
        patient_evaluation_scores.findAll(db, {
          ...patient,
          s_expression: `(evaluation ${EVALUATION_ACTION.s_expression} ${TRIAGE_INDEX.s_expression})`,
        }),
        db.selectFrom('patient_triage_level')
          .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_triage_level.id')
          .innerJoin('patient_evaluations', 'patient_evaluations.id', 'patient_triage_level.id')
          .innerJoin('patient_records', 'patient_records.id', 'patient_triage_level.id')
          .where('patient_records.patient_encounter_id', '=', patient.patient_encounter_id)
          .where('patient_evaluations.rule_id', '=', SATS_2023_RULE_NAME)
          .select('patient_triage_level.id')
          .execute(),
      ])
      return { scores: totals.map((total) => total.score), level_count: levels.length }
    }

    itParallel('replaces the stored total and level when a scored record is entered in error', async () => {
      const scenario = await Scenario.create([yes(BITE)], NO_SECOND_ENCOUNTER)
      const bite_id = scenario.idOf(yes(BITE))
      const procedure_id = await procedureIdOf(bite_id)
      await scoreTrauma(scenario, bite_id, 3)
      const patient = { patient_id: scenario.patient_id, patient_encounter_id: scenario.current.patient_encounter_id }
      await patient_evaluation_scores.insertTEWSTotal(db, { ...patient, patient_age_determination: 'adult', procedure_id })
      assertEquals(await stillValidTEWS(scenario), { scores: [3], level_count: 1 })

      await rule_reconciliation.enterInError(db, {
        ...patient,
        patient_age_determination: 'adult',
        employment_id: scenario.current.employee.employee_id,
        procedure_id,
        altered_record_ids: [bite_id],
      })

      assertEquals(await stillValidTEWS(scenario), { scores: [0], level_count: 1 })
    })

    itParallel('leaves the stored total alone when the retracted record carries no score', async () => {
      const scenario = await Scenario.create([yes(BITE), yes(BURN)], NO_SECOND_ENCOUNTER)
      const bite_id = scenario.idOf(yes(BITE))
      const procedure_id = await procedureIdOf(bite_id)
      await scoreTrauma(scenario, bite_id, 3)
      const patient = { patient_id: scenario.patient_id, patient_encounter_id: scenario.current.patient_encounter_id }
      const { evaluation_id } = await patient_evaluation_scores.insertTEWSTotal(db, { ...patient, patient_age_determination: 'adult', procedure_id })

      await rule_reconciliation.enterInError(db, {
        ...patient,
        patient_age_determination: 'adult',
        employment_id: scenario.current.employee.employee_id,
        procedure_id: await procedureIdOf(scenario.idOf(yes(BURN))),
        altered_record_ids: [scenario.idOf(yes(BURN))],
      })

      const [total] = await patient_evaluation_scores.findAll(db, {
        ...patient,
        s_expression: `(evaluation ${EVALUATION_ACTION.s_expression} ${TRIAGE_INDEX.s_expression})`,
      })
      assertEquals(total?.id, evaluation_id)
    })
  })
})
