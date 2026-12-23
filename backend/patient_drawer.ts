import {
  CurrentWorkflowState,
  HealthWorkerOrganization,
  PatientDrawerV4Props,
  RenderedPatientOpenEncounter,
  TrxOrDb,
  WorkflowGetState,
  WorkflowPostState,
} from '../types.ts'
import { promiseProps } from '../util/promiseProps.ts'
import { patient_findings } from '../db/models/patient_findings.ts'
import { patient_record_providers } from '../db/models/patient_record_providers.ts'
import { diagnoses } from '../db/models/diagnoses.ts'
import { patient_evaluation_scores } from '../db/models/patient_evaluation_scores.ts'
import { patient_history } from '../db/models/patient_history.ts'
import { employees_presence } from '../db/models/employees_presence.ts'
import { nearest_organizations } from '../db/models/nearest_organizations.ts'
import { groupRecordsByWorkflows } from '../db/models/this_visit_findings.ts'
import { buildPriorityRecord } from '../db/models/priority.ts'
import { patient_encounters } from '../db/models/patient_encounters.ts'
import { patients } from '../db/models/patients.ts'
import { EVALUATION_ACTION, TRIAGE_INDEX } from '../shared/snomed_concepts.ts'
import { MessageMentionAttrs, recordMention } from '../shared/message_body.ts'

/**
 * What the patient drawer shows about a patient's open encounter, as seen by the viewer
 * from their organization. The workflow being worked on, if any, is shown expanded.
 */
export async function fetchOpenEncounterDrawerState(
  trx: TrxOrDb,
  { encounter, health_worker_id, organization_employment, current_workflow_state }: {
    encounter: RenderedPatientOpenEncounter
    health_worker_id: string
    organization_employment: HealthWorkerOrganization
    current_workflow_state: null | CurrentWorkflowState
  },
): Promise<Omit<WorkflowGetState, keyof WorkflowPostState>> {
  const fetched = await promiseProps({
    hydrated_findings: patient_findings.findAll(trx, {
      patient_id: encounter.patient.id,
      patient_encounter_id: encounter.patient_encounter_id,
    }).then((records) =>
      patient_record_providers.hydrateIntermediateRecords(
        trx,
        { records, health_worker_id, encounter },
      )
    ),
    this_visit_diagnoses: diagnoses.get(trx, {
      encounter,
      health_worker_id,
    }),
    total_scores: patient_evaluation_scores.findAll(
      trx,
      {
        patient_id: encounter.patient.id,
        patient_encounter_id: encounter.patient_encounter_id,
        s_expression: `(evaluation ${EVALUATION_ACTION.s_expression} ${TRIAGE_INDEX.s_expression})`,
      },
    ),
    patient_history: patient_history.get(trx, {
      encounter,
      health_worker_id,
      patient_id: encounter.patient.id,
    }),
    escalation_candidates: employees_presence.getAllAtOrganization(trx, {
      organization_id: organization_employment.id,
      excluding_health_worker: {
        health_worker_id,
        at_work: true,
        seniority_order: organization_employment.seniority_order,
      },
    }),
    nearest_hospital: nearest_organizations.nearestHospital(organization_employment),
  })

  const this_visit_findings = groupRecordsByWorkflows({
    encounter,
    records: fetched.hydrated_findings,
    current_workflow_state,
  })

  return {
    this_visit_findings,
    this_visit_diagnoses: fetched.this_visit_diagnoses,
    priority_evaluation: encounter.priority &&
      buildPriorityRecord(encounter.priority, fetched.hydrated_findings, fetched.this_visit_diagnoses, fetched.total_scores),
    patient_history: fetched.patient_history,
    escalation_candidates: fetched.escalation_candidates,
    nearest_hospital: fetched.nearest_hospital,
  }
}

/**
 * The patient drawer outside of a workflow, e.g. beside a message about the patient.
 * A patient with an open encounter shows this visit and its live priority; otherwise just their history.
 */
export async function patientDrawerProps(
  trx: TrxOrDb,
  { patient_id, health_worker_id, organization_employment }: {
    patient_id: string
    health_worker_id: string
    organization_employment: HealthWorkerOrganization
  },
): Promise<PatientDrawerV4Props> {
  const organization_id = organization_employment.id
  const refer_route = `/app/organizations/${organization_id}/patients/${patient_id}/open_encounter/refer`
  const encounter = await patient_encounters.getFirstOpen(trx, { patient_id })

  if (encounter) {
    const state = await fetchOpenEncounterDrawerState(trx, {
      encounter,
      health_worker_id,
      organization_employment,
      current_workflow_state: null,
    })
    return {
      ...state,
      patient: encounter.patient,
      priority: encounter.priority,
      organization_id,
      current_workflow: encounter.status.patient_presence.current_workflow,
      care_team: [],
      refer_route,
    }
  }

  const { patient, history } = await promiseProps({
    patient: patients.getById(trx, patient_id, { include_incomplete_registration: true }),
    history: patient_history.get(trx, { patient_id, health_worker_id }),
  })

  return {
    patient,
    priority: null,
    priority_evaluation: null,
    organization_id,
    current_workflow: null,
    this_visit_findings: [],
    this_visit_diagnoses: [],
    patient_history: history,
    care_team: [],
    escalation_candidates: [],
    nearest_hospital: null,
    refer_route,
  }
}

/**
 * The patient's records a message about them can @mention: this visit's diagnoses and findings,
 * then their history, each once. Only findings for now.
 */
export function drawerMentionOptions(
  { this_visit_diagnoses, this_visit_findings, patient_history }: PatientDrawerV4Props,
): MessageMentionAttrs[] {
  const records = [
    ...this_visit_diagnoses,
    ...this_visit_findings.flatMap((workflow) => workflow.steps.flatMap((step) => step.records)),
    ...patient_history.pre_existing_conditions,
    ...patient_history.allergies,
    ...patient_history.family_history,
    ...patient_history.major_surgeries,
    ...patient_history.lifestyle,
    ...patient_history.documents ?? [],
    ...patient_history.lab_results ?? [],
  ]
  const seen = new Set<string>()
  return records.filter((record) => record.type === 'finding' && !seen.has(record.id) && !!seen.add(record.id)).map(recordMention)
}
