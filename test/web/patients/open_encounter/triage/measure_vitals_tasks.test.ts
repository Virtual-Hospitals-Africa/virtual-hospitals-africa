import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { afterAll, before } from 'std/testing/bdd.ts'
import db from '../../../../../db/db.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { getFormValues } from '../../../../_helpers/form.ts'
import { asVitalAssessmentFormValues, asVitalMeasurementFormValues, asWarningSignsAdult, setupTriageNewPatient } from './_setup.ts'
import keys from '../../../../../util/keys.ts'

const WHEEZING = '(clinical_finding (snomed_concept "Wheezing" "finding"))'
const PEFR_S_EXPRESSION = '(measurement (snomed_concept "Recorded/predicted peak expiratory flow rate ratio" "observable entity") %)'
const PEFR_SNOMED_CONCEPT_ID = '134432000'

/*
  Page 22: "Measure PEFR in wheeze/tight chest". The measurement is taken with the vitals, so a
  measure task open when the vitals page is shown is asked for there, rather than on the additional
  tasks page that follows it.
*/
describeParallel('the measure tasks of triage/measure_vitals', () => {
  before(() => waitUntilTestServerUp())
  afterAll(() => db.destroy())

  itParallel('asks for a measure task open from warning signs, records it with the vitals, and leaves it off additional tasks', async () => {
    const { $, postStep, getStep, patient_id } = await setupTriageNewPatient({
      patient_demographics: { date_of_birth: '1990-01-01', sex: 'female' },
      warning_signs: asWarningSignsAdult([], { pregnant: false }, WHEEZING),
      brief_history: {
        common_conditions: {
          diabetes: { existence: 'No' },
          pregnancy: { existence: 'No' },
        },
      },
      height_and_weight: {
        measurements: {
          height: { value: 160, units: 'cm' },
          weight: { value: 60, units: 'kg' },
        },
      },
    })

    assert($.url.endsWith('/triage/measure_vitals'), `Expected the vitals page, got ${$.url}`)

    // deno-lint-ignore no-explicit-any
    const form_values: any = getFormValues($)
    const task_measurement_keys = keys(form_values.task_measurements ?? {})
    assertEquals(task_measurement_keys.length, 1, `Expected one task measurement, got ${JSON.stringify(form_values.task_measurements)}`)
    const [key] = task_measurement_keys
    assertEquals(form_values.task_measurements[key], { value: null, units: '%', s_expression: PEFR_S_EXPRESSION })
    assert(form_values.task_evaluation_ids, "Expected the measure tasks' evaluation ids")

    const $after = await postStep({
      measure_vitals: {
        measurements: asVitalMeasurementFormValues({
          respiratory_rate: 14,
          heart_rate: 70,
          blood_pressure_systolic: 120,
          blood_pressure_diastolic: 80,
          temperature: 36.8,
        }),
        assessments: asVitalAssessmentFormValues({
          mobility_assessment: 'Walking',
          consciousness: 'Alert',
          trauma_presence: 'No',
        }),
        // deno-lint-ignore no-explicit-any
        task_measurements: { [key]: { value: 80, units: '%', s_expression: PEFR_S_EXPRESSION } } as any,
        task_evaluation_ids: form_values.task_evaluation_ids,
      },
    })
    assert(!$after.url.endsWith('/triage/measure_vitals'), `Expected to move on from vitals, stayed on ${$after.url}`)

    const pefr = await db.selectFrom('patient_measurements')
      .innerJoin('patient_records', 'patient_records.id', 'patient_measurements.id')
      .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_measurements.id')
      .where('patient_records.patient_id', '=', patient_id)
      .where('patient_records.specific_snomed_concept_id', '=', PEFR_SNOMED_CONCEPT_ID)
      .select('patient_measurements.value')
      .execute()
    assertEquals(pefr.map(({ value }) => String(value)), ['80'])

    const $additional_tasks = await getStep('additional_tasks_and_investigations')
    // deno-lint-ignore no-explicit-any
    const additional_tasks_values: any = getFormValues($additional_tasks)
    const pefr_inputs = Object.keys(additional_tasks_values.measurements ?? {}).filter((name) => name.includes('peak-expiratory-flow'))
    assertEquals(pefr_inputs, [])
  })
})
