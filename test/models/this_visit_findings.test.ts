import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { groupRecordsByWorkflows } from '../../db/models/this_visit_findings.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import type { RenderedFindingRelativeToHealthWorker, RenderedPatientEncounter } from '../../types.ts'

const WARNING_SIGNS = WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs

describe('groupRecordsByWorkflows', () => {
  it('keeps a step that has records but was skipped past without being completed, showing it as in progress', () => {
    const itching = {
      id: 'itching',
      specific_snomed_concept_id: '418290006',
      value: null,
      priority: null,
      evaluations: [],
      score: null,
      displays: { finding: 'Itching', value: null, full: 'Itching' },
      as_part_of_procedure: { specific_snomed_concept_id: WARNING_SIGNS.id },
    } as unknown as RenderedFindingRelativeToHealthWorker

    const encounter = {
      workflows: {
        triage: {
          patient_workflow_id: 'triage',
          workflow: 'triage',
          status: 'in progress',
          steps_completed: [],
          seen_patient_encounter_employee_ids: ['employee'],
        },
      },
    } as unknown as RenderedPatientEncounter

    const grouped = groupRecordsByWorkflows({
      records: [itching],
      encounter,
      current_workflow_state: {
        workflow: 'triage',
        step: 'additional_tasks_and_investigations',
      } as Parameters<typeof groupRecordsByWorkflows>[0]['current_workflow_state'],
    })

    assertEquals(grouped.length, 1)
    assertEquals(
      grouped[0].steps.map(({ workflow_step, status, records }) => ({
        workflow_step,
        status,
        record_ids: records.map(({ id }) => id),
      })),
      [
        { workflow_step: 'warning_signs', status: 'in progress', record_ids: ['itching'] },
        { workflow_step: 'additional_tasks_and_investigations', status: 'in progress', record_ids: [] },
      ],
    )
  })
})
