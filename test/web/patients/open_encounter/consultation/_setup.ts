import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../../../../db/db.ts'
import { events } from '../../../../../db/models/events.ts'
import randomDemographics from '../../../../../mocks/randomDemographics.ts'
import { WORKFLOW_STEPS } from '../../../../../shared/workflow.ts'
import { ClinicalFindingPostBody } from '../../../../../shared/clinical_finding_post.ts'
import asFormData from '../../../../../util/asFormData.ts'
import generateUUID from '../../../../../util/uuid.ts'
import { addSessionForEmployee } from '../../../../_helpers/employees.ts'
import { route } from '../../../../_route.ts'
import { asVitalAssessmentFormValues, asVitalMeasurementFormValues, asWarningSignsAdult, setupTriageNewPatient } from '../triage/_setup.ts'

type ConsultationStep = typeof WORKFLOW_STEPS.consultation[number]

/*
  A non-urgent adult whom the nurse has triaged and sent to the waiting room, with the shcp having
  started the consultation. Resolves on the first step, findings.
*/
export async function setupConsultation({ taking_medications = [] }: { taking_medications?: string[] } = {}) {
  const triage = await setupTriageNewPatient({
    patient_demographics: randomDemographics('ZA', 'female', 'adult'),
    warning_signs: asWarningSignsAdult([], { pregnant: false }),
    brief_history: {
      common_conditions: {
        diabetes: { existence: 'No' },
        pregnancy: { existence: 'No' },
      },
      ...(taking_medications.length && { taking_medications: taking_medications.map((s_expression) => ({ s_expression })) }),
    },
    height_and_weight: {
      measurements: {
        height: { value: 160, units: 'cm' },
        weight: { value: 80, units: 'kg' },
      },
    },
    measure_vitals: {
      measurements: asVitalMeasurementFormValues({
        respiratory_rate: 12, // 9-14 -> score 0
        heart_rate: 60, // 51-100 -> score 0
        blood_pressure_systolic: 120,
        blood_pressure_diastolic: 80,
        temperature: 37.6,
      }),
      assessments: asVitalAssessmentFormValues({
        mobility_assessment: 'Walking',
        consciousness: 'Alert',
        trauma_presence: 'No',
      }),
    },
    additional_tasks_and_investigations: {},
    assign_priority: {},
  })
  const { nurse, shcp: shcp_employee, clinic, encounter, patient_id, patient_encounter_id, postStep, openEncounterRoute } = triage

  await events.allProcessedForEncounter(db, { patient_encounter_id })
  const $waiting_room = await postStep({ route_patient: { next_step: 'await_consultation' } })
  assert(new URL($waiting_room.url).pathname.endsWith('/waiting_room'))

  const shcp = await addSessionForEmployee(db, shcp_employee)

  function consultationRoute(path: string) {
    return openEncounterRoute(`consultation/${path}`)
  }

  function get(path: string) {
    return shcp.fetchCheerio(consultationRoute(path))
  }

  function post(path: string, body: Record<string, unknown> = {}) {
    return shcp.fetchCheerio(consultationRoute(path), { method: 'POST', body: asFormData(body) })
  }

  // The response as it is, for asserting on a refusal
  function postRaw(path: string, body: Record<string, unknown> = {}) {
    return shcp.fetch(consultationRoute(path), { method: 'POST', body: asFormData(body) })
  }

  // Steps are completed in order, each responding with the one after it
  async function completeStepsBefore(step: ConsultationStep) {
    const steps = WORKFLOW_STEPS.consultation
    for (const prior_step of steps.slice(0, steps.indexOf(step))) {
      await post(prior_step)
    }
  }

  // As the findings page does when a finding is saved in the modal. Responds with the id it was given.
  async function postClinicalFinding(body: Omit<ClinicalFindingPostBody, 'finding_id'>) {
    const finding_id = generateUUID()
    const response = await shcp.fetch(openEncounterRoute('clinical_finding'), {
      method: 'POST',
      body: asFormData({ ...body, finding_id }),
      headers: { Accept: 'application/json', Referer: `${route}${consultationRoute('findings')}` },
    })
    const json = await response.json()
    assertEquals(response.status, 200, JSON.stringify(json))
    await events.allProcessedForEncounter(db, { patient_encounter_id })
    return finding_id
  }

  const $findings = await shcp.fetchCheerio(openEncounterRoute('start-workflow/consultation'), { method: 'POST' })
  assertEquals(new URL($findings.url).pathname, consultationRoute('findings'))

  return {
    $findings,
    nurse,
    shcp,
    clinic,
    encounter,
    patient_id,
    patient_encounter_id,
    openEncounterRoute,
    consultationRoute,
    get,
    post,
    postRaw,
    completeStepsBefore,
    postClinicalFinding,
  }
}
