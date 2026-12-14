import { assert } from 'std/assert/assert.ts'
import { TaskGroup } from '../../types.ts'
import cls from '../../util/cls.ts'
import { HiddenInput } from '../library/HiddenInput.tsx'
import SectionHeader from '../library/typography/SectionHeader.tsx'
import { NoTasks } from './tasks/NoTasks.tsx'
import { MeasurementGroup } from './tasks/MeasurementGroup.tsx'
import CheckForTasks from '../../islands/triage/CheckForTasks.tsx'
import { FollowUpGroup } from '../../islands/WarningSigns/follow_ups.ts'
import negate from '../../util/negate.ts'
import { ReferenceDocs } from './tasks/ReferenceDocs.tsx'
import { isLink, isManage, isMeasurement, recordedAtVitals } from '../../shared/tasks.ts'
import compactMap from '../../util/compactMap.ts'

export default function AdditionalTasks({
  organization_id,
  evaluation_ids,
  task_groups,
  follow_up_groups,
  open_encounter_pathname,
  use_pdf_viewer = false,
}: {
  organization_id: string
  evaluation_ids: string[]
  task_groups: TaskGroup[]
  follow_up_groups: FollowUpGroup[]
  // null on the triage tutorial's mock page, which posts nothing
  open_encounter_pathname: string | null
  use_pdf_viewer?: boolean
}) {
  // Measurements the vitals page asked for and recorded aren't asked for again here
  task_groups = compactMap(task_groups, (group) => {
    const tasks = group.tasks.filter((task) => !(isMeasurement(task) && recordedAtVitals(task)))
    return tasks.length ? { ...group, tasks } : null
  })
  if (!task_groups.length) {
    return <NoTasks />
  }

  const all_tasks = task_groups.flatMap((task_group) => task_group.tasks)
  const all_due_to = task_groups.flatMap((task_group) => task_group.due_to)
  const all_completed = task_groups.every((task_group) => task_group.completed)
  const all_not_completed = task_groups.every((task_group) => !task_group.completed)

  // Mixed completion means you arrived back on this page because of findings
  // you submitted on this page, but there are new tasks for you to do and as
  // a result we show those tasks with an indicator
  const page_mixed_completion = !!task_groups.length && !all_completed && !all_not_completed

  const some_soliticing_finding_task = all_tasks.filter(negate(isLink)).some(negate(isManage))
  const reference_docs = all_tasks.filter(isLink)
  const reference_docs_el = (
    <ReferenceDocs
      reference_docs={reference_docs}
      due_to={some_soliticing_finding_task ? null : all_due_to}
      organization_id={organization_id}
      use_pdf_viewer={use_pdf_viewer}
    />
  )

  const column_count = Number(!!reference_docs_el) + Number(some_soliticing_finding_task)
  if (!column_count) {
    return <NoTasks />
  }
  assert(column_count <= 2)

  return (
    <>
      <div
        class={cls('grid gap-6 grid-cols-1', {
          'xl:grid-cols-2': column_count === 2,
        })}
      >
        {some_soliticing_finding_task && (
          <div id='additional-investigations-column' class='flex flex-col gap-3 pb-4 pt-2 w-full max-w-3xl'>
            <SectionHeader className='w-full xl:w-60'>
              Additional Investigations
            </SectionHeader>
            <CheckForTasks
              groups={follow_up_groups}
              routes={open_encounter_pathname === null ? null : {
                clinical_finding: `${open_encounter_pathname}/clinical_finding`,
                none_of_the_above_findings: `${open_encounter_pathname}/none_of_the_above_findings`,
                await_rules_processed: `${open_encounter_pathname}/await_rules_processed`,
                task_groups: `${open_encounter_pathname}/task_groups`,
              }}
            />
            {task_groups.map((group, index) => (
              <MeasurementGroup
                key={index}
                group={group}
                page_mixed_completion={page_mixed_completion}
                organization_id={organization_id}
              />
            ))}
          </div>
        )}
        {reference_docs_el}
      </div>
      <HiddenInput
        name='evaluation_ids'
        value={evaluation_ids}
      />
    </>
  )
}
