// =============================================================================
// FILE: /islands/tutorial/steps/AdditionalTasksStep.tsx
// Additional tasks step wrapper for tutorial - uses real AdditionalTasks component
// =============================================================================

import { useMemo } from 'preact/hooks'
import AdditionalTasks from '../../../components/triage/AdditionalTasks.tsx'
import { getTutorialTaskGroups } from '../../../shared/tutorial/mock-data.ts'
import { asNormalFormSExpression } from '../../../shared/patient_records.ts'
import { FollowUpGroup } from '../../WarningSigns/follow_ups.ts'
import { TaskGroup } from '../../../types.ts'

/**
 * Additional tasks step - wraps real AdditionalTasks component with mock data.
 * Shows anaphylaxis check-for tasks due to insect bite.
 * The insect bite is pre-filled as Yes; other signs are unanswered for the user to fill in.
 */
export function AdditionalTasksStep() {
  const task_groups = useMemo(() => getTutorialTaskGroups(), [])
  const follow_up_groups = useMemo(() => tutorialFollowUpGroups(task_groups), [task_groups])

  return (
    <div data-tutorial='additional-tasks'>
      <AdditionalTasks
        task_groups={task_groups}
        follow_up_groups={follow_up_groups}
        open_encounter_pathname={null}
        organization_id='tutorial-org'
        evaluation_ids={[]}
      />
    </div>
  )
}

/*
  The mock task groups' check_for tasks as follow-up groups, as additional_tasks.followUpGroups
  builds them from the database, without the modifiers the finding modal would offer.
*/
function tutorialFollowUpGroups(task_groups: TaskGroup[]): FollowUpGroup[] {
  return task_groups.flatMap((group) => {
    const findings_to_check_for = group.tasks.flatMap((task) =>
      task.atom === 'finding'
        ? [{
          s_expression: task.s_expression,
          name: task.displays.finding,
          task_ids: [],
          predefined_attributes: [],
          relevant_qualifiers: [],
          onset_required: false,
          existing_record: task.existing_record && {
            id: task.existing_record.id,
            s_expression: task.s_expression,
            existence: task.existing_record.existence,
          },
        }]
        : []
    )
    if (!findings_to_check_for.length) return []
    return [{
      key: group.due_to.map((record) => record.id).join(';'),
      due_to: {
        s_expression: group.due_to.map((record) => asNormalFormSExpression(record)).join(' '),
        display: group.due_to.map((record) => record.displays.full).join(', '),
      },
      findings_to_check_for,
    }]
  })
}
