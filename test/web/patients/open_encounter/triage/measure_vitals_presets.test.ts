import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assert } from 'std/assert/assert.ts'
import { afterAll, before } from 'std/testing/bdd.ts'
import db from '../../../../../db/db.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { getFormOptions, getFormValues } from '../../../../_helpers/form.ts'
import { asVitalMeasurementFormValues, asWarningSignsAdult, dateOfBirth, DEFAULT_MEASUREMENTS, heightOf, setupTriageNewPatient, weightOf } from './_setup.ts'
import { assessmentOptionSExpression } from '../../../../../shared/vitals.ts'
import { patient_findings } from '../../../../../db/models/patient_findings.ts'
import { patient_evaluation_scores } from '../../../../../db/models/patient_evaluation_scores.ts'
import { events } from '../../../../../db/models/events.ts'
import { normalForm } from '../../../../../shared/s_expression.ts'
import {
  ALERT_CONFUSION_VOICE_PAIN_UNRESPONSIVE_SCALE_SCORE,
  IMPAIRMENT_OF_MENTAL_ALERTNESS,
  MENTALLY_ALERT,
  NO_TRAUMATIC_INJURY,
  TRAUMA_SCORE,
  TRAUMATIC_INJURY,
} from '../../../../../shared/snomed_concepts.ts'

/*
  The vitals page presets each SATS assessment from what this encounter already recorded. A bite
  recorded at warning signs presets "Trauma presence: Yes", the option's value being the bite itself.
  Keeping it gives the bite the trauma point; changing it enters the bite in error.
*/

const BITE_FINDING = '(clinical_finding (snomed_concept "Bite - wound" "disorder"))'
const BITE = normalForm(BITE_FINDING)
const ALERT = assessmentOptionSExpression('consciousness', 'Alert')
const REACTS_TO_VOICE = assessmentOptionSExpression('consciousness', 'Reacts to voice')
const WALKING = assessmentOptionSExpression('mobility_assessment', 'Walking')
const TRAUMA_NO = assessmentOptionSExpression('trauma_presence', 'No')

function setupWithBite() {
  return setupTriageNewPatient({
    patient_demographics: { date_of_birth: dateOfBirth('adult') },
    warning_signs: asWarningSignsAdult([], { pregnant: false }, BITE_FINDING),
    brief_history: {
      common_conditions: {
        diabetes: { existence: 'No' },
        pregnancy: { existence: 'No' },
      },
    },
    height_and_weight: {
      measurements: {
        height: { value: heightOf('adult'), units: 'cm' },
        weight: { value: weightOf('adult'), units: 'kg' },
      },
    },
  })
}

function vitalsForm(assessments: { consciousness: string; mobility_assessment: string; trauma_presence: string }, { with_measurements = true } = {}) {
  return {
    measurements: with_measurements ? asVitalMeasurementFormValues(DEFAULT_MEASUREMENTS.adult) : {},
    assessments: {
      consciousness: { s_expression: assessments.consciousness },
      mobility_assessment: { s_expression: assessments.mobility_assessment },
      trauma_presence: { s_expression: assessments.trauma_presence },
    },
  }
}

type Ids = { patient_id: string; patient_encounter_id: string }

function findingsOf({ patient_id, patient_encounter_id }: Ids, specific_snomed_concept_id: string) {
  return patient_findings.findAll(db, { patient_id, patient_encounter_id, specific_snomed_concept_id })
}

async function biteIds({ patient_id, patient_encounter_id }: Ids) {
  const bites = await patient_findings.findAll(db, { patient_id, patient_encounter_id, s_expression: BITE_FINDING })
  return bites.map((bite) => bite.id)
}

// The scores of `kind` the record carries
async function scoresOn(record_id: string, kind: { id: string }) {
  const rows = await db.selectFrom('patient_evaluations')
    .innerJoin('patient_evaluation_scores', 'patient_evaluation_scores.id', 'patient_evaluations.id')
    .innerJoin('patient_records', 'patient_records.id', 'patient_evaluations.id')
    .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_evaluations.id')
    .where('patient_evaluations.evaluates_record_id', '=', record_id)
    .where('patient_records.specific_snomed_concept_id', '=', kind.id)
    .select('patient_evaluation_scores.score')
    .execute()
  return rows.map((row) => row.score)
}

function totalScore({ patient_id, patient_encounter_id }: Ids) {
  return patient_evaluation_scores.totalTEWSEncounterScore(db, { patient_id, patient_encounter_id }).then(({ total_score }) => total_score)
}

describeParallel('triage/measure_vitals presets', () => {
  before(waitUntilTestServerUp)
  before(async () => {
    await events.initializeAllProcessedPubSub()
  })
  afterAll(() => db.destroy())
  afterAll(() => events.closeAllProcessedPubSub({ graceful: false }))

  itParallel('presets trauma to the bite recorded at warning signs and shows the bite', async () => {
    const { $, patient_id, patient_encounter_id } = await setupWithBite()
    const [bite_id] = await biteIds({ patient_id, patient_encounter_id })
    assert(bite_id)

    assertEquals(
      (getFormValues($) as { assessments: Record<string, unknown> }).assessments.trauma_presence,
      { s_expression: BITE },
    )
    assertEquals(
      (getFormOptions($) as { assessments: Record<string, { s_expression: unknown }> }).assessments.trauma_presence.s_expression,
      [
        { label: 'Select...', value: '', selected: false },
        { label: 'No', value: TRAUMA_NO, selected: false },
        { label: 'Yes', value: BITE, selected: true },
      ],
    )
    assert(
      $(`#most-recent-finding-${bite_id}`).text().includes('Bite - wound'),
      `Expected the bite to be shown under trauma presence: ${$('.vital-input-row-assessments\\.trauma_presence').text()}`,
    )
  })

  itParallel('keeping the preset gives the bite the trauma point and records no Traumatic injury', async () => {
    const { postStep, patient_id, patient_encounter_id } = await setupWithBite()
    const [bite_id] = await biteIds({ patient_id, patient_encounter_id })

    await postStep({ measure_vitals: vitalsForm({ consciousness: ALERT, mobility_assessment: WALKING, trauma_presence: BITE }) })

    assertEquals(await findingsOf({ patient_id, patient_encounter_id }, TRAUMATIC_INJURY.id), [])
    assertEquals(await scoresOn(bite_id, TRAUMA_SCORE), [1])
    assertEquals(await totalScore({ patient_id, patient_encounter_id }), 1)
  })

  itParallel('changing trauma to No enters the bite in error and records No traumatic injury', async () => {
    const { postStep, patient_id, patient_encounter_id } = await setupWithBite()

    await postStep({ measure_vitals: vitalsForm({ consciousness: ALERT, mobility_assessment: WALKING, trauma_presence: TRAUMA_NO }) })

    assertEquals(await biteIds({ patient_id, patient_encounter_id }), [])
    const [no_trauma] = await findingsOf({ patient_id, patient_encounter_id }, NO_TRAUMATIC_INJURY.id)
    assert(no_trauma, 'Expected No traumatic injury to be recorded')
    assertEquals(await scoresOn(no_trauma.id, TRAUMA_SCORE), [0])
    assertEquals(await totalScore({ patient_id, patient_encounter_id }), 0)
  })

  itParallel('coming back and submitting the presets unchanged writes nothing new', async () => {
    const { postStep, getStep, patient_id, patient_encounter_id } = await setupWithBite()
    await postStep({ measure_vitals: vitalsForm({ consciousness: ALERT, mobility_assessment: WALKING, trauma_presence: BITE }) })
    const before = await patient_findings.findAll(db, { patient_id, patient_encounter_id })

    const $ = await getStep('measure_vitals')
    const { assessments } = getFormValues($) as { assessments: Record<string, { s_expression: string }> }
    assertEquals(assessments, {
      consciousness: { s_expression: ALERT },
      mobility_assessment: { s_expression: WALKING },
      trauma_presence: { s_expression: BITE },
    })
    await postStep({
      measure_vitals: vitalsForm({ consciousness: ALERT, mobility_assessment: WALKING, trauma_presence: BITE }, { with_measurements: false }),
    })

    const after = await patient_findings.findAll(db, { patient_id, patient_encounter_id })
    assertEquals(after.map((finding) => finding.id).toSorted(), before.map((finding) => finding.id).toSorted())
    const [bite_id] = await biteIds({ patient_id, patient_encounter_id })
    assertEquals(await scoresOn(bite_id, TRAUMA_SCORE), [1])
  })

  itParallel('coming back and changing only an assessment records it and enters the earlier answer in error', async () => {
    const { postStep, patient_id, patient_encounter_id } = await setupWithBite()
    await postStep({ measure_vitals: vitalsForm({ consciousness: ALERT, mobility_assessment: WALKING, trauma_presence: BITE }) })

    await postStep({
      measure_vitals: vitalsForm({ consciousness: REACTS_TO_VOICE, mobility_assessment: WALKING, trauma_presence: BITE }, { with_measurements: false }),
    })

    assertEquals(await findingsOf({ patient_id, patient_encounter_id }, MENTALLY_ALERT.id), [])
    const [reacts_to_voice] = await findingsOf({ patient_id, patient_encounter_id }, IMPAIRMENT_OF_MENTAL_ALERTNESS.id)
    assert(reacts_to_voice, 'Expected Reacts to voice to be recorded')
    assertEquals(await scoresOn(reacts_to_voice.id, ALERT_CONFUSION_VOICE_PAIN_UNRESPONSIVE_SCALE_SCORE), [1])
    assertEquals(await totalScore({ patient_id, patient_encounter_id }), 2)
  })
})
