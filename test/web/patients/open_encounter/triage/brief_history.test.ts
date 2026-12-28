import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { afterAll, before } from 'std/testing/bdd.ts'
import db from '../../../../../db/db.ts'
import { addTestEmployeeWithSession } from '../../../../_helpers/employees.ts'
import { patient_encounters } from '../../../../../db/models/patient_encounters.ts'

import randomDemographics from '../../../../../mocks/randomDemographics.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { getFormLabels, getFormValues } from '../../../../_helpers/form.ts'
import { getDOMTree } from '../../../../_helpers/dom.ts'
import { assert } from 'std/assert/assert.ts'
import { getTableDisplay } from '../../../../_helpers/table.ts'
import { prettyPatientDateOfBirth } from '../../../../../util/date.ts'
import { assertNotEquals } from 'std/assert/assert_not_equals.ts'
import assertLength from '../../../../../util/assertLength.ts'
import { assertArrayEmpty } from '../../../../../util/arraySize.ts'
import { assertMatches } from '../../../../../util/assertMatches.ts'
import { z } from 'zod'
import { brief_history } from '../../../../../db/models/brief_history.ts'
import { patient_findings } from '../../../../../db/models/patient_findings.ts'
import { patient_medications } from '../../../../../db/models/patient_medications.ts'
import { satisfyingSExpression } from '../../../../../db/models/s_expression.ts'
import { COMMON_CONDITIONS } from '../../../../../shared/brief_history.ts'
import { patient_evaluations } from '../../../../../db/models/patient_evaluations.ts'
import sortBy from '../../../../../util/sortBy.ts'
import { asWarningSignsAdult, setupTriageNewPatient, setupTriageReturningPatient } from './_setup.ts'
import { patient_procedures } from '../../../../../db/models/patient_procedures.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../../../../shared/workflow.ts'
import assertIncludes from '../../../../../util/assertIncludes.ts'
import { DIABETES_MELLITUS, MALIGNANT_NEOPLASTIC_DISEASE, RESOLVED } from '../../../../../shared/snomed_concepts.ts'
import asFormData from '../../../../../util/asFormData.ts'
import { route } from '../../../../_route.ts'

describeParallel('triage/brief_history', () => {
  before(waitUntilTestServerUp)
  afterAll(() => db.destroy())

  describeParallel('GET', () => {
    itParallel(
      'renders the brief history page for a female patient',
      async () => {
        const { $ } = await setupTriageNewPatient({
          patient_demographics: randomDemographics('ZA', 'female'),
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
        })

        const form_values = getFormValues($)
        const form_labels = getFormLabels($)

        assertEquals(form_values, {
          additional_chronic_conditions: [],
          allergies: [],
          common_conditions: {
            arthritis: { existence: null },
            asthma: { existence: null },
            cancer: { existence: null },
            copd: { existence: null },
            diabetes: { existence: null },
            epilepsy: { existence: null },
            heart_disease: { existence: null },
            hiv: { existence: null },
            mental_disorder: { existence: null },
            pregnancy: { existence: null },
            tuberculosis: { existence: null },
          },
        })
        assertEquals(form_labels, {
          common_conditions: {
            'pregnancy': {
              'existence': 'Pregnancy*',
            },
            'diabetes': {
              'existence': 'Diabetes*',
            },
            'tuberculosis': {
              'existence': 'Tuberculosis',
            },
            'hiv': {
              'existence': 'Human Immunodeficiency Virus',
            },
            'asthma': {
              'existence': 'Asthma',
            },
            'copd': {
              'existence': 'Chronic Obstructive Pulmonary Disease',
            },
            'heart_disease': {
              'existence': 'Heart Disease',
            },
            'mental_disorder': {
              'existence': 'Mental Disorder',
            },
            'epilepsy': {
              'existence': 'Epilepsy',
            },
            'arthritis': {
              'existence': 'Arthritis',
            },
            'cancer': {
              'existence': 'Cancer',
            },
          },
        })
      },
    )

    itParallel(
      'renders the brief history page for a male patient',
      async () => {
        const { $ } = await setupTriageNewPatient({
          patient_demographics: randomDemographics('ZA', 'male'),
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
        })

        const form_values = getFormValues($)
        const form_labels = getFormLabels($)

        assertEquals(form_values, {
          additional_chronic_conditions: [],
          allergies: [],
          common_conditions: {
            arthritis: { existence: null },
            asthma: { existence: null },
            cancer: { existence: null },
            copd: { existence: null },
            diabetes: { existence: null },
            epilepsy: { existence: null },
            heart_disease: { existence: null },
            hiv: { existence: null },
            mental_disorder: { existence: null },
            pregnancy: { existence: 'No' },
            tuberculosis: { existence: null },
          },
        })
        assertEquals(form_labels, {
          common_conditions: {
            'pregnancy': {
              'existence': 'Pregnancy*',
            },
            'diabetes': {
              'existence': 'Diabetes*',
            },
            'tuberculosis': {
              'existence': 'Tuberculosis',
            },
            'hiv': {
              'existence': 'Human Immunodeficiency Virus',
            },
            'asthma': {
              'existence': 'Asthma',
            },
            'copd': {
              'existence': 'Chronic Obstructive Pulmonary Disease',
            },
            'heart_disease': {
              'existence': 'Heart Disease',
            },
            'mental_disorder': {
              'existence': 'Mental Disorder',
            },
            'epilepsy': {
              'existence': 'Epilepsy',
            },
            'arthritis': {
              'existence': 'Arthritis',
            },
            'cancer': {
              'existence': 'Cancer',
            },
          },
        })
      },
    )

    itParallel(
      'renders the brief history page for a patient with a pre-existing condition',
      async () => {
        const { nurse, shcp, clinic, encounter, patient_id, patient_encounter_id } = await setupTriageNewPatient({
          patient_demographics: {},
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
          brief_history: {
            common_conditions: {
              cancer: {
                existence: 'Yes',
              },
              diabetes: {
                existence: 'No',
              },
              pregnancy: {
                existence: 'No',
              },
            },
          },
        })

        const other_nurse = await addTestEmployeeWithSession(db, {
          role: 'nurse',

          organization_id: clinic.id,
        })

        const this_patient_findings = sortBy(
          await patient_findings.findAll(db, {
            patient_id,
            include_negative: true,
            procedure_id: patient_procedures.distinctIds(db, {
              patient_id,
              specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.brief_history.id,
            }),
          }),
          (finding) => finding.displays.full,
        )

        assertMatches(this_patient_findings, [
          {
            'id': z.string().uuid(),
            'created_at': z.date(),
            'patient_encounter_id': z.string().uuid(),
            'root_snomed_concept_id': '263490005',
            'root_snomed_concept_name': 'Status',
            'root_snomed_concept_category': 'attribute',
            'destination_relations': [],
            // 'source_relations': [],
            'evaluations': [],
            'attributes': [],
            'type': 'finding',
            'patient_encounter_employee_id': z.string().uuid(),
            'specific_snomed_concept_id': '73211009',
            'specific_snomed_concept_name': 'Diabetes mellitus',
            'specific_snomed_concept_category': 'disorder',
            'as_part_of_procedure': {
              'id': z.string().uuid(),
              'root_snomed_concept_id': '71388002',
              'root_snomed_concept_name': 'Procedure',
              'root_snomed_concept_category': 'procedure',
              'specific_snomed_concept_id': '203421005',
              'specific_snomed_concept_name': 'History taking, limited',
              'specific_snomed_concept_category': 'procedure',
            },
            'priority': null,
            'score': null,
            'value': {
              'type': 'snomed_concept',
              'snomed_concept_id': '373067005',
              'name': 'No',
              'category': 'qualifier value',
            },
            'displays': {
              'value': 'No',
              'finding': 'Self reported Diabetes mellitus Status',
              'full': 'Self reported Diabetes mellitus Status: No',
            },
          },
          {
            'id': z.string().uuid(),
            'created_at': z.date(),
            'patient_encounter_id': z.string().uuid(),
            'root_snomed_concept_id': '263490005',
            'root_snomed_concept_name': 'Status',
            'root_snomed_concept_category': 'attribute',
            'destination_relations': [],
            // 'source_relations': [],
            'evaluations': [],
            'attributes': [],
            'type': 'finding',
            'patient_encounter_employee_id': z.string().uuid(),
            'specific_snomed_concept_id': '363346000',
            'specific_snomed_concept_name': 'Malignant neoplastic disease',
            'specific_snomed_concept_category': 'disorder',
            'as_part_of_procedure': {
              'id': z.string().uuid(),
              'root_snomed_concept_id': '71388002',
              'root_snomed_concept_name': 'Procedure',
              'root_snomed_concept_category': 'procedure',
              'specific_snomed_concept_id': '203421005',
              'specific_snomed_concept_name': 'History taking, limited',
              'specific_snomed_concept_category': 'procedure',
            },
            'priority': null,
            'score': null,
            'value': {
              'type': 'snomed_concept',
              'snomed_concept_id': '373066001',
              'name': 'Yes',
              'category': 'qualifier value',
            },
            'displays': {
              'value': 'Yes',
              'finding': 'Self reported Malignant neoplastic disease Status',
              'full': 'Self reported Malignant neoplastic disease Status: Yes',
            },
          },
          {
            'id': z.string().uuid(),
            'created_at': z.date(),
            'patient_encounter_id': z.string().uuid(),
            'root_snomed_concept_id': '263490005',
            'root_snomed_concept_name': 'Status',
            'root_snomed_concept_category': 'attribute',
            'destination_relations': [],
            // 'source_relations': [],
            'evaluations': [],
            'attributes': [],
            'type': 'finding',
            'patient_encounter_employee_id': z.string().uuid(),
            'specific_snomed_concept_id': '77386006',
            'specific_snomed_concept_name': 'Pregnancy',
            'specific_snomed_concept_category': 'finding',
            'as_part_of_procedure': {
              'id': z.string().uuid(),
              'root_snomed_concept_id': '71388002',
              'root_snomed_concept_name': 'Procedure',
              'root_snomed_concept_category': 'procedure',
              'specific_snomed_concept_id': '203421005',
              'specific_snomed_concept_name': 'History taking, limited',
              'specific_snomed_concept_category': 'procedure',
            },
            'priority': null,
            'score': null,
            'value': {
              'type': 'snomed_concept',
              'snomed_concept_id': '373067005',
              'name': 'No',
              'category': 'qualifier value',
            },
            'displays': {
              'value': 'No',
              'finding': 'Self reported Pregnancy Status',
              'full': 'Self reported Pregnancy Status: No',
            },
          },
        ])

        const most_recent_findings = await brief_history
          .renderedMostRecentRecords(db, {
            patient_id,
            encounter,
            health_worker_id: nurse.health_worker.id,
            conditions: COMMON_CONDITIONS,
          })

        assertMatches(most_recent_findings.cancer, {
          'type': 'finding',
          'id': z.string().uuid(),
          'created_at': z.date(),
          'patient_encounter_id': patient_encounter_id,
          'patient_encounter_employee_id': z.string().uuid(),
          'root_snomed_concept_id': '263490005',
          'root_snomed_concept_name': 'Status',
          'root_snomed_concept_category': 'attribute',
          'specific_snomed_concept_id': '363346000',
          'specific_snomed_concept_name': 'Malignant neoplastic disease',
          'specific_snomed_concept_category': 'disorder',
          'value': {
            'type': 'snomed_concept',
            'snomed_concept_id': '373066001',
            'name': 'Yes',
          },
          'displays': {
            'finding': 'Self reported Malignant neoplastic disease Status',
            'full': 'Self reported Malignant neoplastic disease Status: Yes',
            'value': 'Yes',
          },

          'as_part_of_procedure': {
            'id': z.string().uuid(),
            'root_snomed_concept_id': '71388002',
            'root_snomed_concept_name': 'Procedure',
            'root_snomed_concept_category': 'procedure',
            'specific_snomed_concept_id': '203421005',
            'specific_snomed_concept_name': 'History taking, limited',
            'specific_snomed_concept_category': 'procedure',
          },
          'priority': null,
          'score': null,
          'pertaining_to_key': 'cancer',

          'existence': 'Yes',
          'provider': {
            'is_me': true,
            'role': 'nurse',
            'is_admin': false,
            'seen_at': z.date(),
          },
          'attributes': [],

          // 'source_relations': [],
          'destination_relations': [],
        })

        assertMatches(most_recent_findings.diabetes, {
          'type': 'finding',
          'id': z.string().uuid(),
          'created_at': z.date(),
          'patient_encounter_id': patient_encounter_id,
          'patient_encounter_employee_id': z.string().uuid(),
          'root_snomed_concept_id': '263490005',
          'root_snomed_concept_name': 'Status',
          'root_snomed_concept_category': 'attribute',
          'specific_snomed_concept_id': '73211009',
          'specific_snomed_concept_name': 'Diabetes mellitus',
          'value': {
            'type': 'snomed_concept',
            'snomed_concept_id': '373067005',
            'name': 'No',
          },

          'as_part_of_procedure': {
            'id': z.string().uuid(),
            'root_snomed_concept_id': '71388002',
            'root_snomed_concept_name': 'Procedure',
            'root_snomed_concept_category': 'procedure',
            'specific_snomed_concept_id': '203421005',
            'specific_snomed_concept_name': 'History taking, limited',
            'specific_snomed_concept_category': 'procedure',
          },
          'priority': null,
          'score': null,
          'pertaining_to_key': 'diabetes',
          'displays': {
            'finding': 'Self reported Diabetes mellitus Status',
            'full': 'Self reported Diabetes mellitus Status: No',
            'value': 'No',
          },

          'existence': 'No',
          'provider': {
            'is_me': true,
            'role': 'nurse',
            'is_admin': false,
            'seen_at': z.date(),
          },
          'attributes': [],
          // 'source_relations': [],
          'destination_relations': [],
        })

        assertEquals(most_recent_findings.copd, undefined)

        const $waiting_room_before_encounter_close = await other_nurse
          .fetchCheerio(
            `/app/organizations/${clinic.id}/waiting_room`,
          )

        const waiting_room_table_before_initial_encounter_close = getTableDisplay(
          $waiting_room_before_encounter_close,
        )

        assertMatches(waiting_room_table_before_initial_encounter_close, [
          {
            Patient: `${encounter.patient.name}${encounter.patient.sex} • ${
              prettyPatientDateOfBirth(
                encounter.patient.date_of_birth!,
              )
            }`,
            'Reason for visit': 'Seeking Treatment',
            // Department: 'Triage',
            // 'Target time': z.string().regex(/^\d{1,2}:\d{2} [AP]M( tomorrow)?/),
            Location: 'Triage room 1',
            Status: 'Triage In Progress',
            // Priority: 'Non-urgent',
            Employees: `${nurse.health_worker.name}Triage nurse`,
            Arrived: z.enum(['Just now', '1 minute ago']),
            Actions: 'In Triage',
          },
        ])

        await patient_encounters.close(db, { patient_encounter_id })

        const open_encounters = await patient_encounters.getOpen(db, { patient_id })

        assertArrayEmpty(open_encounters)

        const $waiting_room_after_initial_encounter_close = await other_nurse
          .fetchCheerio(
            `/app/organizations/${clinic.id}/waiting_room`,
          )

        assert(
          $waiting_room_after_initial_encounter_close.text().includes(
            'No patients present at the facility',
          ),
        )

        const returning = await setupTriageReturningPatient(
          {
            patient_id,
            nurse: other_nurse,
            shcp,
            clinic,
          },
        )

        assertNotEquals(
          encounter.patient_encounter_id,
          returning.patient_encounter_id,
        )

        assertLength(returning.encounter.all_employees_seen, 1)

        const $waiting_room_after_returning_start = await other_nurse
          .fetchCheerio(
            `/app/organizations/${clinic.id}/waiting_room`,
          )

        const waiting_room_table_after_returning_start = getTableDisplay($waiting_room_after_returning_start)

        assertMatches(waiting_room_table_after_returning_start, [
          {
            Patient: `${encounter.patient.name}${encounter.patient.sex} • ${
              prettyPatientDateOfBirth(
                encounter.patient.date_of_birth!,
              )
            }`,
            'Reason for visit': 'Seeking Treatment',
            // Department: 'Triage',
            Location: 'Triage room 1',
            Status: 'Triage In Progress',
            Employees: `${other_nurse.health_worker.name}Primary care nurse`,
            Arrived: z.enum(['Just now', '1 minute ago']),
            Actions: 'Continue Triage',
          },
        ], { strict: true })

        const $brief_history_after_returning_encounter_start = await returning.postStep({
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
        })

        const form_values = getFormValues(
          $brief_history_after_returning_encounter_start,
        )
        assertEquals(form_values, {
          additional_chronic_conditions: [],
          allergies: [],
          common_conditions: {
            arthritis: { existence: null },
            asthma: { existence: null },
            cancer: { existence: 'Yes' },
            copd: { existence: null },
            diabetes: { existence: 'No' },
            epilepsy: { existence: null },
            heart_disease: { existence: null },
            hiv: { existence: null },
            mental_disorder: { existence: null },
            pregnancy: { existence: 'No' },
            tuberculosis: { existence: null },
          },
        })

        const findings_from_initial_encounter = await satisfyingSExpression(
          db,
          {
            patient_id,
            patient_encounter_id,
            s_expression: `(active (condition ${MALIGNANT_NEOPLASTIC_DISEASE.s_expression}))`,
          },
        )

        assert(findings_from_initial_encounter.satisfies)

        const findings_from_returning_encounter = await satisfyingSExpression(
          db,
          {
            patient_id,
            patient_encounter_id: returning.patient_encounter_id,
            s_expression: `(active (condition ${MALIGNANT_NEOPLASTIC_DISEASE.s_expression}))`,
          },
        )

        assert(findings_from_returning_encounter.satisfies)

        const most_recent_finding = getDOMTree(
          $brief_history_after_returning_encounter_start,
          '#most-recent-finding-cancer',
        )

        assertMatches(most_recent_finding, {
          'tag': 'div',
          'children': [
            { 'tag': 'button', 'text': 'Self reported Malignant neoplastic disease Status: Yes' },
            { 'tag': 'span', 'text': z.string().regex(/^recorded at \d{1,2}:\d{2}/) },
          ],
        }, { strict: true })
      },
    )
  })

  describeParallel('POST', () => {
    itParallel(
      'records the medications the patient says they are taking, relating one to the condition it is taken for, and lists them on returning to the page',
      async () => {
        const metformin_for_diabetes = '(taking_medication (medication (snomed_concept "Product containing only metformin" "medicinal product")) ' +
          '(taken_for (snomed_concept "Diabetes mellitus" "disorder")) ' +
          '(schedule (dosage 1 "tablet") (frequency bd)))'
        const cetirizine = '(taking_medication (medication (snomed_concept "Product containing only cetirizine" "medicinal product")))'

        const { nurse, patient_id, getStep } = await setupTriageNewPatient({
          patient_demographics: randomDemographics('ZA', 'female'),
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
          brief_history: {
            common_conditions: {
              diabetes: { existence: 'Yes' },
              pregnancy: { existence: 'No' },
            },
            // Diabetes is answered on this page, so it has no record yet
            taking_medications: [{ s_expression: metformin_for_diabetes }, { s_expression: cetirizine }],
          },
        })

        // The medications are not findings of the page like the conditions are
        const findings = await patient_findings.findAll(db, { patient_id, include_negative: true })
        assertEquals(findings.filter((finding) => finding.specific_snomed_concept_category === 'medicinal product'), [])
        const diabetes = findings.find((finding) => finding.specific_snomed_concept_name === 'Diabetes mellitus')!

        const medications = sortBy(
          await patient_medications.findAll(db, { patient_id, health_worker_id: nurse.health_worker.id }),
          (medication) => medication.lines.title,
        )
        assertMatches(medications, [
          { s_expression: cetirizine, taken_for_record_id: null },
          { s_expression: metformin_for_diabetes, taken_for_record_id: diabetes.id },
        ])

        // Recorded under the same procedure as the conditions
        assertEquals(
          new Set(medications.map((medication) => medication.as_part_of_procedure?.id)),
          new Set([diabetes.as_part_of_procedure?.id]),
        )

        const $ = await getStep('brief_history')
        const listedIn = (list: string) =>
          $(`${list} [id^=medication-]`).toArray().map((medication) =>
            ['title', 'detail', 'schedule'].map((line) => $(medication).find(`.medication-${line}`).text())
          ).sort()
        assertEquals(listedIn('#medications-self-reported'), [
          ['Cetirizine', '', ''],
          ['Metformin', '', '1 tablet 2 times daily'],
        ])
        assertEquals(listedIn('#patient-drawer-history'), listedIn('#medications-self-reported'))
        // Listed, not resubmitted
        assertEquals($('input[name="taking_medications"]').length, 0)
      },
    )

    itParallel(
      'relates a medication to the record of a condition submitted before, as the page names it',
      async () => {
        const metformin_for_diabetes = '(taking_medication (medication (snomed_concept "Product containing only metformin" "medicinal product")) ' +
          '(taken_for (snomed_concept "Diabetes mellitus" "disorder")))'
        const common_conditions = { diabetes: { existence: 'Yes' as const }, pregnancy: { existence: 'No' as const } }

        const { nurse, patient_id, postStep } = await setupTriageNewPatient({
          patient_demographics: randomDemographics('ZA', 'female'),
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
          brief_history: { common_conditions },
        })
        const findings = await patient_findings.findAll(db, { patient_id })
        const diabetes = findings.find((finding) => finding.specific_snomed_concept_name === 'Diabetes mellitus')!

        await postStep({
          brief_history: {
            common_conditions,
            taking_medications: [{ s_expression: metformin_for_diabetes, taken_for_record_id: diabetes.id }],
          },
        })

        const [medication, ...no_more] = await patient_medications.findAll(db, { patient_id, health_worker_id: nurse.health_worker.id })
        assertEquals(no_more, [])
        assertEquals(medication.taken_for_record_id, diabetes.id)
        // Under the procedure the conditions were recorded under
        assertEquals(medication.as_part_of_procedure?.id, diabetes.as_part_of_procedure?.id)
      },
    )

    describeParallel('changing the medications of this encounter', () => {
      const common_conditions = { diabetes: { existence: 'No' as const }, pregnancy: { existence: 'No' as const } }
      const taking = (medication: string, schedule = '') =>
        `(taking_medication (medication (snomed_concept "Product containing only ${medication}" "medicinal product"))${schedule && ` ${schedule}`})`

      async function takingMetforminAndCetirizine() {
        const triage = await setupTriageNewPatient({
          patient_demographics: randomDemographics('ZA', 'female'),
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
          brief_history: {
            common_conditions,
            taking_medications: [{ s_expression: taking('metformin') }, { s_expression: taking('cetirizine') }],
          },
        })

        function onRecord() {
          return patient_medications.findAll(db, { patient_id: triage.patient_id, health_worker_id: triage.nurse.health_worker.id })
        }

        async function sExpressionsOnRecord() {
          return (await onRecord()).map((medication) => medication.s_expression).sort()
        }

        const [metformin, cetirizine] = sortBy(await onRecord(), (medication) => medication.lines.title).reverse()
        assertEquals([metformin.lines.title, cetirizine.lines.title], ['Metformin', 'Cetirizine'])
        return { ...triage, metformin, cetirizine, sExpressionsOnRecord }
      }

      type Triage = Pick<Awaited<ReturnType<typeof setupTriageNewPatient>>, 'nurse' | 'triageRoute'>

      async function statusOfSubmitting({ nurse, triageRoute }: Triage, changes: Record<string, unknown>) {
        const response = await nurse.fetch(triageRoute('brief_history'), {
          method: 'POST',
          body: asFormData({ common_conditions, ...changes }),
          redirect: 'manual',
        })
        await response.body?.cancel()
        return response.status
      }

      itParallel('replaces one corrected, leaving the others', async () => {
        const { postStep, metformin, sExpressionsOnRecord } = await takingMetforminAndCetirizine()
        const corrected = taking('metformin', '(schedule (dosage 2 "tablet") (frequency bd))')
        await postStep({
          brief_history: { common_conditions, taking_medications: [{ s_expression: corrected, replaces_record_id: metformin.id }] },
        })
        assertEquals(await sExpressionsOnRecord(), [taking('cetirizine'), corrected])
      })

      itParallel('removes one, with nothing else to record', async () => {
        const { postStep, metformin, sExpressionsOnRecord } = await takingMetforminAndCetirizine()
        await postStep({ brief_history: { common_conditions, removed_medication_ids: [metformin.id] } })
        assertEquals(await sExpressionsOnRecord(), [taking('cetirizine')])
      })

      itParallel('responds 409 for one already replaced, recording nothing', async () => {
        const triage = await takingMetforminAndCetirizine()
        const corrected = taking('metformin', '(schedule (frequency od))')
        const replacing = (s_expression: string) => ({ taking_medications: [{ s_expression, replaces_record_id: triage.metformin.id }] })
        assertEquals(await statusOfSubmitting(triage, replacing(corrected)), 302)
        assertEquals(await statusOfSubmitting(triage, replacing(taking('metformin', '(schedule (frequency bd))'))), 409)
        assertEquals(await triage.sExpressionsOnRecord(), [taking('cetirizine'), corrected])
      })

      itParallel('responds 409 for one from an earlier encounter, recording nothing', async () => {
        const initial = await takingMetforminAndCetirizine()
        await patient_encounters.close(db, { patient_encounter_id: initial.patient_encounter_id })
        const { nurse, shcp, clinic, patient_id } = initial
        const returning = await setupTriageReturningPatient({ nurse, shcp, clinic, patient_id })
        await returning.postStep({ warning_signs: asWarningSignsAdult([], { pregnant: false }) })
        assertEquals(await statusOfSubmitting(returning, { removed_medication_ids: [initial.metformin.id] }), 409)
        assertEquals(await initial.sExpressionsOnRecord(), [taking('cetirizine'), taking('metformin')])
      })
    })

    itParallel(
      'inserts positive & negative findings, redirecting to the measure_vitals page',
      async () => {
        const { $, nurse, encounter, patient_id, triageRoute } = await setupTriageNewPatient({
          patient_demographics: randomDemographics('ZA', 'female'),
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
          brief_history: {
            common_conditions: {
              diabetes: {
                existence: 'Yes',
              },
              pregnancy: {
                existence: 'No',
              },
            },
          },
        })

        assertIncludes($.url, triageRoute('height_and_weight'))

        const most_recent_findings = await brief_history
          .renderedMostRecentRecords(db, {
            patient_id,
            encounter,
            health_worker_id: nurse.health_worker.id,
            conditions: COMMON_CONDITIONS,
          })

        assertMatches(most_recent_findings.diabetes, {
          'type': 'finding',
          'id': z.string().uuid(),
          'created_at': z.date(),
          'patient_encounter_id': encounter.patient_encounter_id,
          'patient_encounter_employee_id': z.string().uuid(),
          'root_snomed_concept_id': '263490005',
          'root_snomed_concept_name': 'Status',
          'root_snomed_concept_category': 'attribute',
          'specific_snomed_concept_id': '73211009',
          'specific_snomed_concept_name': 'Diabetes mellitus',
          'value': {
            'type': 'snomed_concept',
            'snomed_concept_id': '373066001',
            'name': 'Yes',
          },
          'destination_relations': [],
          // 'source_relations': [],
          'as_part_of_procedure': {
            'id': z.string().uuid(),
            'root_snomed_concept_id': '71388002',
            'root_snomed_concept_name': 'Procedure',
            'root_snomed_concept_category': 'procedure',
            'specific_snomed_concept_id': '203421005',
            'specific_snomed_concept_name': 'History taking, limited',
            'specific_snomed_concept_category': 'procedure',
          },
          'priority': null,
          'score': null,
          'attributes': [],

          'pertaining_to_key': 'diabetes',
          'displays': {
            'finding': 'Self reported Diabetes mellitus Status',
            'full': 'Self reported Diabetes mellitus Status: Yes',
            'value': 'Yes',
          },
          'existence': 'Yes',
          'provider': {
            'is_me': true,
            'id': nurse.health_worker.id,
            'employee_id': nurse.health_worker.employee_id,
          },
        })
      },
    )

    itParallel(
      'does not insert the same positive finding again if a condition is already known, but does insert negative records each time',
      async () => {
        const initial = await setupTriageNewPatient({
          patient_demographics: randomDemographics('ZA', 'female'),
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
          brief_history: {
            common_conditions: {
              cancer: {
                existence: 'Yes',
              },
              diabetes: {
                existence: 'No',
              },
              pregnancy: {
                existence: 'No',
              },
            },
          },
        })

        const other_nurse = await addTestEmployeeWithSession(db, {
          role: 'nurse',

          organization_id: initial.clinic.id,
        })

        await patient_encounters.close(db, {
          patient_encounter_id: initial.patient_encounter_id,
        })

        const returning = await setupTriageReturningPatient({
          patient_id: initial.patient_id,
          clinic: initial.clinic,
          shcp: initial.shcp,
          nurse: other_nurse,
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
          brief_history: {
            common_conditions: {
              cancer: {
                existence: 'Yes',
              },
              diabetes: {
                existence: 'No',
              },
              pregnancy: {
                existence: 'No',
              },
            },
          },
        })

        const most_recent_findings = await brief_history
          .renderedMostRecentRecords(db, {
            patient_id: initial.patient_id,
            encounter: returning.encounter,
            health_worker_id: other_nurse.health_worker.id,
            conditions: COMMON_CONDITIONS,
          })

        assertMatches(most_recent_findings.cancer, {
          'type': 'finding',
          'id': z.string().uuid(),
          'created_at': z.date(),
          'patient_encounter_id': initial.patient_encounter_id,
          'patient_encounter_employee_id': z.string().uuid(),
          'root_snomed_concept_id': '263490005',
          'root_snomed_concept_name': 'Status',
          'root_snomed_concept_category': 'attribute',
          'specific_snomed_concept_id': '363346000',
          'specific_snomed_concept_name': 'Malignant neoplastic disease',
          'specific_snomed_concept_category': 'disorder',
          'value': {
            'type': 'snomed_concept',
            'snomed_concept_id': '373066001',
            'name': 'Yes',
            'category': 'qualifier value',
          },
          'destination_relations': [],
          // 'source_relations': [],
          'as_part_of_procedure': {
            'id': z.string().uuid(),
            'specific_snomed_concept_id': '203421005',
            'specific_snomed_concept_name': 'History taking, limited',
          },
          'priority': null,
          'score': null,
          'pertaining_to_key': 'cancer',
          'displays': {
            'finding': 'Self reported Malignant neoplastic disease Status',
            'full': 'Self reported Malignant neoplastic disease Status: Yes',
            'value': 'Yes',
          },
          'existence': 'Yes',
          'provider': {
            'is_me': false,
            'id': initial.nurse.health_worker.id,
            'employee_id': initial.nurse.health_worker.employee_id,
          },
          'attributes': [],
        })

        assertMatches(most_recent_findings.diabetes, {
          'type': 'finding',
          'id': z.string().uuid(),
          'created_at': z.date(),
          'patient_encounter_id': returning.patient_encounter_id,
          'patient_encounter_employee_id': z.string().uuid(),
          'root_snomed_concept_id': '263490005',
          'root_snomed_concept_name': 'Status',
          'root_snomed_concept_category': 'attribute',
          'specific_snomed_concept_id': '73211009',
          'specific_snomed_concept_name': 'Diabetes mellitus',
          'specific_snomed_concept_category': 'disorder',
          'value': {
            'type': 'snomed_concept',
            'snomed_concept_id': '373067005',
            'name': 'No',
          },
          'existence': 'No',
          'as_part_of_procedure': {
            'id': z.string().uuid(),
            'specific_snomed_concept_id': '203421005',
            'specific_snomed_concept_name': 'History taking, limited',
          },
          'priority': null,
          'score': null,
          'pertaining_to_key': 'diabetes',
          'displays': {
            'finding': 'Self reported Diabetes mellitus Status',
            'full': 'Self reported Diabetes mellitus Status: No',
            'value': 'No',
          },
          'attributes': [],
          'provider': {
            'is_me': true,
            'id': other_nurse.health_worker.id,
            'employee_id': other_nurse.health_worker.employee_id,
          },
          // 'source_relations': [],
          'destination_relations': [],
        })
      },
    )

    itParallel(
      'has a full_display of Status Not Known for unknown answers',
      async () => {
        const { nurse, patient_id, patient_encounter_id, encounter } = await setupTriageNewPatient({
          patient_demographics: randomDemographics('ZA', 'female'),
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
          brief_history: {
            common_conditions: {
              diabetes: {
                existence: 'No',
              },
              pregnancy: {
                existence: 'Unknown',
              },
            },
          },
        })

        const most_recent_findings = await brief_history
          .renderedMostRecentRecords(db, {
            patient_id,
            encounter,
            health_worker_id: nurse.health_worker.id,
            conditions: COMMON_CONDITIONS,
          })

        assertMatches(most_recent_findings.pregnancy, {
          'type': 'finding',
          'id': z.string().uuid(),
          'created_at': z.date(),
          'patient_encounter_id': patient_encounter_id,
          'patient_encounter_employee_id': z.string().uuid(),
          'root_snomed_concept_id': '263490005',
          'root_snomed_concept_name': 'Status',
          'root_snomed_concept_category': 'attribute',
          'value': {
            'type': 'snomed_concept',
            'snomed_concept_id': '261665006',
            'name': 'Unknown',
          },
          'specific_snomed_concept_id': '77386006',
          'specific_snomed_concept_name': 'Pregnancy',
          'destination_relations': [],
          // 'source_relations': [],
          'as_part_of_procedure': {
            'id': z.string().uuid(),
            'root_snomed_concept_id': '71388002',
            'root_snomed_concept_name': 'Procedure',
            'root_snomed_concept_category': 'procedure',
            'specific_snomed_concept_id': '203421005',
            'specific_snomed_concept_name': 'History taking, limited',
            'specific_snomed_concept_category': 'procedure',
          },
          'priority': null,
          'score': null,
          'displays': {
            'finding': 'Self reported Pregnancy Status',
            'full': 'Self reported Pregnancy Status: Unknown',
            'value': 'Unknown',
          },
          'existence': 'Unknown',
          'attributes': [],
          'pertaining_to_key': 'pregnancy',
          'provider': {
            'is_me': true,
            'id': nurse.health_worker.id,
            'employee_id': nurse.health_worker.employee_id,
          },
        })
      },
    )

    itParallel(
      'marks findings for the same condition as entered in error if part of this encounter, but then can override them in a returning encounter',
      async () => {
        const initial = await setupTriageNewPatient({
          patient_demographics: randomDemographics('ZA', 'female'),
          warning_signs: asWarningSignsAdult([], { pregnant: false }),
          brief_history: {
            common_conditions: {
              diabetes: {
                existence: 'No',
              },
              pregnancy: {
                existence: 'Yes',
              },
            },
          },
        })

        const prior_to_fix_findings = await brief_history
          .renderedMostRecentRecords(db, {
            patient_id: initial.encounter.patient.id,
            encounter: initial.encounter,
            health_worker_id: initial.nurse.health_worker.id,
            conditions: COMMON_CONDITIONS,
          })

        assert(prior_to_fix_findings.pregnancy)

        assertArrayEmpty(
          await patient_evaluations.findAll(db, {
            patient_id: initial.encounter.patient.id,
            evaluates_record_id: prior_to_fix_findings.pregnancy.id,
          }),
        )

        await initial.postStep({
          brief_history: {
            common_conditions: {
              diabetes: {
                existence: 'No',
              },
              pregnancy: {
                existence: 'No',
              },
            },
          },
        })

        const entered_in_error = await patient_evaluations.findOne(db, {
          patient_id: initial.encounter.patient.id,
          evaluates_record_id: prior_to_fix_findings.pregnancy.id,
        })
        assertMatches(entered_in_error, {
          specific_snomed_concept_id: '723510000', // ENTERED_IN_ERROR
          evaluates_record_id: prior_to_fix_findings.pregnancy.id,
        })

        const initial_most_recent_findings = await brief_history
          .renderedMostRecentRecords(
            db,
            {
              patient_id: initial.encounter.patient.id,
              encounter: initial.encounter,
              health_worker_id: initial.nurse.health_worker.id,
              conditions: COMMON_CONDITIONS,
            },
          )

        assertMatches(initial_most_recent_findings.pregnancy, {
          'displays': {
            'value': 'No',
          },
        })

        await patient_encounters.close(db, {
          patient_encounter_id: initial.patient_encounter_id,
        })

        const returning = await setupTriageReturningPatient({
          nurse: initial.nurse,
          shcp: initial.shcp,
          clinic: initial.clinic,
          patient_id: initial.patient_id,
        })

        await returning.postStep({
          brief_history: {
            common_conditions: {
              diabetes: {
                existence: 'No',
              },
              pregnancy: {
                existence: 'Yes',
              },
            },
          },
        })

        const returning_most_recent_findings = await brief_history
          .renderedMostRecentRecords(db, {
            patient_id: returning.patient_id,
            encounter: returning.encounter,
            health_worker_id: returning.nurse.health_worker.id,
            conditions: COMMON_CONDITIONS,
          })

        assertMatches(returning_most_recent_findings.pregnancy, {
          'displays': {
            'value': 'Yes',
          },
        })
      },
    )
  })

  /*
    Diabetes recorded Yes at the last visit, now back for a second. Answering No to it means it has
    resolved, which the page confirms in a modal, posting to findings/[id]/resolved, before the page
    itself is submitted.
  */
  describeParallel('a condition recorded Yes in an earlier encounter', () => {
    async function returningWithDiabetesLastVisit() {
      const initial = await setupTriageNewPatient({
        patient_demographics: randomDemographics('ZA', 'female'),
        warning_signs: asWarningSignsAdult([], { pregnant: false }),
        brief_history: { common_conditions: { diabetes: { existence: 'Yes' }, pregnancy: { existence: 'No' } } },
      })
      const initial_findings = await brief_history.renderedMostRecentRecords(db, {
        patient_id: initial.patient_id,
        encounter: initial.encounter,
        health_worker_id: initial.nurse.health_worker.id,
        conditions: COMMON_CONDITIONS,
      })
      const earlier_yes_id = initial_findings.diabetes!.id

      await patient_encounters.close(db, { patient_encounter_id: initial.patient_encounter_id })
      const returning = await setupTriageReturningPatient({
        nurse: initial.nurse,
        shcp: initial.shcp,
        clinic: initial.clinic,
        patient_id: initial.patient_id,
      })
      await returning.postStep({ warning_signs: asWarningSignsAdult([], { pregnant: false }) })

      function submit(diabetes: 'Yes' | 'No') {
        return returning.nurse.fetch(returning.triageRoute('brief_history'), {
          method: 'POST',
          body: asFormData({ common_conditions: { diabetes: { existence: diabetes }, pregnancy: { existence: 'No' } } }),
          redirect: 'manual',
        })
      }

      // As the modal does when the nurse marks the earlier Yes resolved: it sends the record as the page lists it
      async function postResolved() {
        const active_records = await brief_history.activeRecords(db, {
          patient_id: initial.patient_id,
          patient_encounter_id: returning.patient_encounter_id,
          health_worker_id: initial.nurse.health_worker.id,
          conditions: COMMON_CONDITIONS,
        })
        const [earlier_yes] = active_records.diabetes
        assertEquals(earlier_yes.id, earlier_yes_id)
        return returning.nurse.fetch(returning.openEncounterRoute(`findings/${earlier_yes_id}/resolved`), {
          method: 'POST',
          body: JSON.stringify({ s_expression: earlier_yes.s_expression }),
          headers: {
            'content-type': 'application/json',
            Accept: 'application/json',
            Referer: `${route}${returning.triageRoute('brief_history')}`,
          },
        })
      }

      async function state() {
        const [active, evaluations] = await Promise.all([
          satisfyingSExpression(db, {
            patient_id: initial.patient_id,
            patient_encounter_id: returning.patient_encounter_id,
            s_expression: `(active (condition ${DIABETES_MELLITUS.s_expression}))`,
          }),
          patient_evaluations.findAll(db, { patient_id: initial.patient_id, evaluates_record_id: earlier_yes_id }),
        ])
        return { active: active.satisfies, earlier_yes_marked: evaluations.map((evaluation) => evaluation.specific_snomed_concept_name) }
      }

      return { submit, postResolved, state }
    }

    itParallel('refuses a No until it is resolved', async () => {
      const { submit, state } = await returningWithDiabetesLastVisit()
      const response = await submit('No')
      assertEquals(response.status, 400)
      await response.body?.cancel()
      assertEquals(await state(), { active: true, earlier_yes_marked: [] })
    })

    itParallel('resolved, then submitted as No, stays resolved', async () => {
      const { submit, postResolved, state } = await returningWithDiabetesLastVisit()
      const resolved = await postResolved()
      assertEquals(resolved.status, 200)
      await resolved.body?.cancel()
      const submitted = await submit('No')
      assertEquals(submitted.status, 302)
      await submitted.body?.cancel()
      assertEquals(await state(), { active: false, earlier_yes_marked: [RESOLVED.name] })
    })

    itParallel('resolved, then switched back to Yes, is active again', async () => {
      const { submit, postResolved, state } = await returningWithDiabetesLastVisit()
      await (await postResolved()).body?.cancel()
      const submitted = await submit('Yes')
      assertEquals(submitted.status, 302)
      await submitted.body?.cancel()
      assertEquals(await state(), { active: true, earlier_yes_marked: [] })
    })
  })
})
