import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { afterAll, before } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../../../../db/db.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import {
  asVitalAssessmentFormValues,
  asVitalMeasurementFormValues,
  asWarningSignsAdult,
  dateOfBirth,
  DEFAULT_ASSESSMENTS,
  DEFAULT_MEASUREMENTS,
  heightOf,
  setupTriageNewPatient,
  weightOf,
} from './_setup.ts'
import { route } from '../../../../_route.ts'
import { additional_tasks, isCheckFor } from '../../../../../db/models/additional_tasks.ts'
import { TASKS } from '../../../../../shared/tasks.ts'
import { inverseSExpression } from '../../../../../shared/s_expression_inverse.ts'
import type { Lang } from '../../../../../shared/s_expression_schemas.ts'
import uniq from '../../../../../util/uniq.ts'
import { assertMatches } from '../../../../../util/assertMatches.ts'
import { z } from 'zod'
import randomDemographics from '../../../../../mocks/randomDemographics.ts'
import { assert } from 'std/assert/assert.ts'
import { patient_evaluations } from '../../../../../db/models/patient_evaluations.ts'
import { BLOOD_GLUCOSE_STATUS, DIAGNOSIS } from '../../../../../shared/snomed_concepts.ts'
import { events } from '../../../../../db/models/events.ts'
import { getFormValues } from 'test/_helpers/form.ts'

describeParallel('triage/additional_tasks_and_investigations', () => {
  before(waitUntilTestServerUp)
  before(async () => {
    await events.initializeAllProcessedPubSub()
  })
  afterAll(() => db.destroy())
  afterAll(() => events.closeAllProcessedPubSub({ graceful: false }))

  itParallel('prompts for Nausea Vomiting Pallor Sweating in case of chest pain', async () => {
    const { $, clinic, encounter, nurse } = await setupTriageNewPatient({
      patient_demographics: { date_of_birth: '2001-01-01' },
      brief_history: {
        common_conditions: {
          diabetes: { existence: 'No' },
          pregnancy: { existence: 'No' },
        },
      },
      warning_signs: asWarningSignsAdult(['Chest pain'], { pregnant: false }),
      height_and_weight: {
        measurements: {
          height: {
            value: 160,
            units: 'cm',
          },
          weight: {
            value: 80,
            units: 'kg',
          },
        },
      },
      measure_vitals: {
        measurements: asVitalMeasurementFormValues({
          respiratory_rate: 12, // 9-14 -> score 0
          heart_rate: 60, // 51-100 -> score 0
          blood_pressure_systolic: 120, // 101-199 -> score 0
          blood_pressure_diastolic: 80,
          temperature: 36.6, // 35-38.4 -> score 0
        }),
        assessments: asVitalAssessmentFormValues({
          mobility_assessment: 'Walking', // score 0
          consciousness: 'Alert', // score 0
          trauma_presence: 'No', // score 0
        }),
      },
    })

    assertEquals(
      $.url,
      `${route}/app/organizations/${clinic.id}/patients/${encounter.patient.id}/open_encounter/triage/additional_tasks_and_investigations`,
    )

    const { task_groups } = await additional_tasks.getTasksGroups(db, {
      encounter,
      health_worker_id: nurse.health_worker.id,
    })

    assertEquals(task_groups.length, 1)
    const [task_group] = task_groups
    assertMatches(task_group.due_to, [{ 'displays': { 'full': 'Chest pain' } }])

    // Every finding the tasks due to chest pain check for, as the task definitions list them
    const task_ids = await db.selectFrom('patient_evaluations')
      .innerJoin('patient_records', 'patient_records.id', 'patient_evaluations.id')
      .where('patient_records.patient_id', '=', encounter.patient.id)
      .where('patient_evaluations.rule_id', 'is not', null)
      .select('patient_evaluations.rule_id')
      .execute()
    const check_fors: Lang['finding'][][] = uniq(task_ids.map(({ rule_id }) => rule_id!))
      .flatMap((rule_id) => {
        const to_be_done = TASKS.find((task) => task.description === rule_id)?.to_be_done
        return to_be_done && isCheckFor(to_be_done) ? [to_be_done.value] : []
      })
    assert(check_fors.length, 'Expected a check_for task due to chest pain')
    const expected_check_fors = uniq(check_fors.flat().map((finding) => inverseSExpression(finding))).toSorted()

    const checked_for = uniq(
      task_group.tasks.flatMap((task) => task.atom === 'finding' ? [task.s_expression] : []),
    ).toSorted()
    assertEquals(checked_for, expected_check_fors)

    for (const prompted of ['Nausea', 'Finding of vomiting', 'Pallor of skin of face', 'Sweating']) {
      assert(
        checked_for.includes(`(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "${prompted}" "finding"))`),
        `Expected chest pain to prompt for ${prompted}`,
      )
    }
    assert(task_group.tasks.some((task) => task.atom === 'link'), 'Expected the chest pain guidance link')
  })

  itParallel(
    'does not give a probable diagnosis for anaphylaxis if exposed to fish without an allergy',
    async () => {
      const exposure_to_fish_s_expr = '(finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Fish" "substance"))'

      const { patient_id, patient_encounter_id } = await setupTriageNewPatient({
        patient_demographics: randomDemographics('ZA', 'female', 'adult'),
        warning_signs: asWarningSignsAdult([], { pregnant: false }, exposure_to_fish_s_expr),
        brief_history: {
          common_conditions: {
            diabetes: { existence: 'No' },
            pregnancy: { existence: 'No' },
          },
        },
      })

      await events.allProcessedForEncounter(db, { patient_encounter_id })

      const anaphylaxis_diagnosis = await patient_evaluations.findOneOptional(
        db,
        {
          patient_id,
          patient_encounter_id,
          root_snomed_concept_id: DIAGNOSIS.id,
        },
      )

      assert(!anaphylaxis_diagnosis)
    },
  )

  itParallel(
    'does give a probable diagnosis for anaphylaxis if exposed to fish with an allergy',
    async () => {
      const exposure_to_fish_s_expr = '(finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Fish" "substance"))'
      const allergy_to_fish_s_expr = '(allergy (snomed_concept "Fish" "substance"))'

      const { patient_id, patient_encounter_id } = await setupTriageNewPatient({
        patient_demographics: randomDemographics('ZA', 'female', 'adult'),
        warning_signs: asWarningSignsAdult([], { pregnant: false }, exposure_to_fish_s_expr, allergy_to_fish_s_expr),
        brief_history: {
          common_conditions: {
            diabetes: { existence: 'No' },
            pregnancy: { existence: 'No' },
          },
        },
      })

      await events.allProcessedForEncounter(db, { patient_encounter_id })

      const anaphylaxis_diagnosis = await patient_evaluations.findOne(
        db,
        {
          patient_id,
          patient_encounter_id,
          root_snomed_concept_id: DIAGNOSIS.id,
        },
      )

      assertMatches(anaphylaxis_diagnosis, {
        displays: {
          full: 'Anaphylaxis Diagnosis: Probable diagnosis',
        },
      })
    },
  )

  itParallel(
    // A possible anaphylaxis is not yet Urgent: only a probable one is (`(active (condition Anaphylaxis))`)
    'gives a possible diagnosis for anaphylaxis, but not yet an Urgent priority, given an insect bite with low blood pressure',
    async () => {
      const insect_bite_s_expr = '(clinical_finding (snomed_concept "Insect bite - wound" "disorder"))'
      const { $, patient_id: _patient_id, patient_encounter_id: _patient_encounter_id } = await setupTriageNewPatient({
        patient_demographics: randomDemographics('ZA', 'female', 'adult'),
        warning_signs: asWarningSignsAdult([], { pregnant: false }, insect_bite_s_expr),
        brief_history: {
          common_conditions: {
            diabetes: { existence: 'No' },
            pregnancy: { existence: 'No' },
          },
        },
        height_and_weight: {
          measurements: {
            height: {
              value: 160,
              units: 'cm',
            },
            weight: {
              value: 80,
              units: 'kg',
            },
          },
        },
        measure_vitals: {
          measurements: asVitalMeasurementFormValues({
            respiratory_rate: 12,
            heart_rate: 60,
            blood_pressure_systolic: 85,
            blood_pressure_diastolic: 55,
            temperature: 36.6,
          }),
          assessments: asVitalAssessmentFormValues({
            mobility_assessment: 'Walking',
            consciousness: 'Alert',
            // Keeps the trauma preset the bite gives. "No" would enter the bite in error.
            trauma_presence: 'Yes',
          }),
        },
      })

      assertEquals(
        $('#patient-drawer-priority').text(),
        'Non-urgent',
      )

      const form_values = getFormValues($)

      assertMatches(form_values, {
        evaluation_ids: z.string().uuid().array(),
        check_for: {
          'finding-sudden-onset-itching': {
            s_expression:
              '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Itching" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))',
          },
          'finding-sudden-onset-eruption': {
            s_expression:
              '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Eruption" "morphologic abnormality") (qualifier (snomed_concept "Sudden onset" "qualifier value")))',
          },
          'finding-insect-bite-wound': {
            s_expression: '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Insect bite - wound" "disorder"))',
            existing_record: {
              id: z.string().uuid(),
              existence: 'Yes',
            },
            existence: 'Yes',
          },
          'finding-sudden-onset-swelling-face-structure': {
            s_expression:
              '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Swelling" "finding") (attribute (snomed_concept "Finding site" "attribute") (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))',
          },
          'finding-sudden-onset-swelling-tongue-structure': {
            s_expression:
              '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Swelling" "finding") (attribute (snomed_concept "Finding site" "attribute") (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))',
          },
          'finding-dizziness': {
            s_expression: '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Dizziness" "finding"))',
          },
          'finding-collapse': {
            s_expression: '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Collapse" "finding"))',
          },
          'finding-difficulty-breathing': {
            s_expression: '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Difficulty breathing" "finding"))',
          },
          'finding-exposure-to-peanut': {
            s_expression: '(finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Peanut" "substance"))',
          },
          'finding-exposure-to-tree-nut': {
            s_expression: '(finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Tree nut" "substance"))',
          },
          'finding-exposure-to-eggs-edible': {
            s_expression: '(finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Eggs (edible)" "substance"))',
          },
          'finding-exposure-to-milk': {
            s_expression: '(finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Milk" "substance"))',
          },
          'finding-exposure-to-fish': {
            s_expression: '(finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Fish" "substance"))',
          },
        },
      }, { strict: true })
    },
  )

  /*
    check_for tasks are no longer answered from this page. The anaphylaxis scenarios that were
    here, ruling the possible diagnosis in or out from the check_for answers, live in
    test/web/patients/open_encounter/none_of_the_above_findings.test.ts
  */
  itParallel(
    /*
      Page 18: "Check glucose, temperature and pupils". This test used to go on to a diabetes risk
      factors follow up (sedentary lifestyle) for a glucose of 3-6 with a high BMI, but no rule in the
      current APC rules asks for that, so it now stops at recording the glucose.
    */
    'prompts for blood glucose status if consciousness is not alert, and records it',
    async () => {
      const { $, postStep, patient_id } = await setupTriageNewPatient({
        patient_demographics: randomDemographics('ZA', 'female', 'adult'),
        warning_signs: asWarningSignsAdult([], { pregnant: false }),
        brief_history: {
          common_conditions: {
            diabetes: { existence: 'No' },
            pregnancy: { existence: 'No' },
          },
        },
        // High BMI
        height_and_weight: {
          measurements: {
            height: {
              value: 140,
              units: 'cm',
            },
            weight: {
              value: 130,
              units: 'kg',
            },
          },
        },
        measure_vitals: {
          measurements: asVitalMeasurementFormValues({
            respiratory_rate: 12,
            heart_rate: 60,
            blood_pressure_systolic: 120,
            blood_pressure_diastolic: 80,
            temperature: 36.6,
          }),
          assessments: asVitalAssessmentFormValues({
            mobility_assessment: 'Walking',
            consciousness: 'Reacts to voice',
            trauma_presence: 'No',
          }),
        },
      })

      // deno-lint-ignore no-explicit-any
      const form_values: any = getFormValues($)

      assertMatches(form_values, {
        measurements: {
          'measurement-blood-glucose-status': {
            value: null,
            units: 'mmol/L',
            s_expression: '(measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L)',
          },
        },
      })

      const post_data = structuredClone(form_values)
      // deno-lint-ignore no-explicit-any
      post_data.measurements['measurement-blood-glucose-status'].value = '5.1' as any

      const $after_post = await postStep({
        additional_tasks_and_investigations: post_data,
      })

      const [glucose] = await db.selectFrom('patient_measurements')
        .innerJoin('patient_records', 'patient_records.id', 'patient_measurements.id')
        .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_measurements.id')
        .where('patient_records.patient_id', '=', patient_id)
        .where('patient_records.specific_snomed_concept_id', '=', BLOOD_GLUCOSE_STATUS.id)
        .select('patient_measurements.value')
        .execute()
      assertEquals(String(glucose?.value), '5.1', `Expected the glucose recorded, the page is now ${$after_post.url}`)
    },
  )

  itParallel.skip('creates an additional task if oxygen saturation is below 92%', async () => {
    const age_determination = 'adult' as const
    /*const { nurse, encounter, patient_encounter_id } =*/ await setupTriageNewPatient({
      patient_demographics: {
        date_of_birth: dateOfBirth(age_determination),
      },
      warning_signs: asWarningSignsAdult([], { pregnant: false }),
      brief_history: {
        common_conditions: {
          diabetes: { existence: 'No' },
          pregnancy: { existence: 'No' },
        },
      },
      height_and_weight: {
        measurements: {
          height: {
            value: heightOf(age_determination),
            units: 'cm',
          },
          weight: {
            value: weightOf(age_determination),
            units: 'kg',
          },
        },
      },
      measure_vitals: {
        measurements: asVitalMeasurementFormValues({
          ...DEFAULT_MEASUREMENTS['adult'],
          respiratory_rate: 8,
        }),
        assessments: asVitalAssessmentFormValues(DEFAULT_ASSESSMENTS['adult']),
      },
    })

    // const measurements = await patient_measurements.findAll(
    //   db,
    //   {
    //     patient_id: encounter.patient.id,
    //     s_expression: `
    //       (and (not (measurement ${VITAL_MEASUREMENTS_SNOMED_CONCEPT_IDS.height}))
    //            (not (measurement ${VITAL_MEASUREMENTS_SNOMED_CONCEPT_IDS.weight})))
    //     `,
    //   },
    // )

    // assertMatches(measurements, [
    //   {
    //     'type': 'finding',
    //     'id': z.string().uuid(),
    //     'created_at': z.date(),
    //     'snomed_concept_id': '118245000',
    //     'patient_encounter_id': z.string().uuid(),
    //     'patient_encounter_employee_id': z.string().uuid(),
    //     'name': 'Measurement finding',
    //     'category': 'finding',
    //     'destination_relations': [],
    //     'value_snomed_concept_id': null,

    //     'specific_snomed_concept_id': '103228002',
    //     'finding_name': 'Hemoglobin saturation with oxygen',
    //     'value_display': '91%',
    //     'source_relations': [
    //       {
    //         'source_id': z.string().uuid(),
    //         'snomed_concept_id': '42752001',
    //       },
    //     ],
    //     'as_part_of_procedure': {
    //       'id': z.string().uuid(),
    //       'snomed_concept_id': '410188000',
    //       'name': 'Taking patient vital signs assessment',
    //     },
    //     'priority': null,
    //     'qualifiers': [],
    //     'value': '91',
    //     'units': '%',
    //     'full_display': 'Hemoglobin saturation with oxygen: 91%',
    //   },
    // ], { strict: true })

    // const evaluations = await patient_evaluations.findAll(
    //   db,
    //   {
    //     patient_id: encounter.patient.id,
    //   },
    // )

    // const action_status = findMatching(evaluations, {
    //   name: 'Action status',
    // })

    // assertMatches(action_status, {
    //   'type': 'evaluation',
    //   'id': z.string().uuid(),
    //   'created_at': z.date(),
    //   'snomed_concept_id': '385641008',
    //   'patient_encounter_id': z.string().uuid(),
    //   'evaluates_record_id': z.string().uuid(),
    //   'employment_id': null,
    //   'by_system': true,
    //   'name': 'Action status',
    //   'category': 'attribute',
    //   'value_snomed_concept_id': '385643006',
    //   'value_name': 'To be done',
    //   'qualifiers': [],
    //   'source_relations': [],
    //   'destination_relations': [{
    //     'destination_id': z.string().uuid(),
    //     'snomed_concept_id': '42752001',
    //   }],
    // }, { strict: true })

    // const planned_procedure = await patient_procedures.getById(
    //   db,
    //   action_status.evaluates_record_id,
    // )

    // assertMatches(planned_procedure, {
    //   'id': z.string().uuid(),
    //   'created_at': z.date(),
    //   'snomed_concept_id': '57485005',
    //   'patient_encounter_id': z.string().uuid(),
    //   'name': 'Oxygen therapy',
    //   'value_snomed_concept_id': null,

    //   'qualifiers': [],
    //   'source_relations': [],
    //   'destination_relations': [],
    //   'full_display': 'Oxygen therapy',
    //   'value_display': 'Oxygen therapy',
    //   'category': 'procedure',
    //   'type': 'procedure',
    //   'by_system': true,
    //   'employment_id': null,
    // }, { strict: true })
  })
})
