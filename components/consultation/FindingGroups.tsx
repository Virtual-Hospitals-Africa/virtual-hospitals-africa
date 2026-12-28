import { ComponentChildren } from 'preact'
import { LocalTime } from '../../islands/LocalTime.tsx'
import { divideRoutineFindings, FindingRecord } from '../../shared/routine_findings.ts'
import { RenderedSidebarWorkflow } from '../../types.ts'
import capitalize from '../../util/capitalize.ts'
import { employeeDisplay } from '../../util/healthWorkerDisplay.ts'
import { hyphenate } from '../../util/hyphenate.ts'
import { pluralize } from '../../util/pluralize.ts'
import sortBy from '../../util/sortBy.ts'
import uniq from '../../util/uniq.ts'
import last from '../../util/last.ts'
import { recordChipClassName } from '../drawer-v4/recordChipClassName.ts'
import { EmptyState } from '../library/EmptyState.tsx'
import { ChevronDownIcon } from '../library/icons/heroicons/outline.tsx'

function FindingPills({ records, findings_route }: { records: FindingRecord[]; findings_route: string }) {
  return (
    <div className='flex flex-wrap gap-1.5'>
      {records.map((record) => (
        <a key={record.id} href={`${findings_route}/${record.id}`} className={recordChipClassName(record)}>
          {record.displays.full}
        </a>
      ))}
    </div>
  )
}

function recordedBy(records: FindingRecord[]) {
  const names = records.flatMap(({ provider }) => {
    if (!provider) return []
    return provider.is_me ? 'You' : employeeDisplay(provider).display
  })
  return uniq(names).join(', ')
}

function FindingGroup({ workflow, title, records, findings_route }: {
  workflow: string
  title: string
  records: FindingRecord[]
  findings_route: string
}) {
  const most_recent = last(sortBy(records, (record) => new Date(record.created_at).getTime()))
  if (!most_recent) return null
  return (
    <section id={`findings-group-${hyphenate(workflow)}`} className='flex flex-col gap-2'>
      <div className='flex flex-wrap items-center gap-x-2'>
        <h3 className='text-sm font-medium leading-5 text-gray-800'>{title}</h3>
        <p className='text-xs text-gray-400'>
          {recordedBy(records)} · <LocalTime timestamp={most_recent.created_at} expected_time_range='any' />
        </p>
      </div>
      <FindingPills records={records} findings_route={findings_route} />
    </section>
  )
}

function RolledUpFindings({ id, summary, children }: { id: string; summary: string; children: ComponentChildren }) {
  return (
    <details id={id} className='group'>
      <summary className='flex cursor-pointer list-none items-center gap-1.5 py-1 text-sm font-medium leading-5 text-gray-800 [&::-webkit-details-marker]:hidden'>
        {summary}
        <ChevronDownIcon className='size-3.5 text-indigo-700 transition-transform group-open:rotate-180' />
      </summary>
      <div className='pt-1'>{children}</div>
    </details>
  )
}

/*
  The findings of this encounter. Everything found during the consultation shows, while the routine
  and negative findings of the workflows before it are rolled up.
*/
export function FindingGroups({ this_visit_findings, negatives, findings_route }: {
  this_visit_findings: RenderedSidebarWorkflow[]
  negatives: FindingRecord[]
  findings_route: string
}) {
  const workflows = this_visit_findings.map(({ workflow, steps }) => ({ workflow, records: steps.flatMap((step) => step.records) }))
  const during_consultation = workflows.filter(({ workflow }) => workflow === 'consultation').flatMap(({ records }) => records)
  const before_consultation = workflows
    .filter(({ workflow }) => workflow !== 'consultation')
    .map(({ workflow, records }) => ({ workflow, ...divideRoutineFindings(records) }))
    .toReversed()

  const routine_measurements = before_consultation.flatMap((workflow) => workflow.routine_measurements)
  const routine_assessments = before_consultation.flatMap((workflow) => workflow.routine_assessments)

  if (!workflows.some(({ records }) => records.length) && !negatives.length) {
    return <EmptyState header='No findings yet' explanation='' />
  }

  return (
    <div className='flex flex-col gap-4'>
      <FindingGroup workflow='consultation' title='This consultation' records={during_consultation} findings_route={findings_route} />
      {before_consultation.map(({ workflow, other_records }) => (
        <FindingGroup
          key={workflow}
          workflow={workflow}
          title={capitalize(workflow)}
          records={other_records}
          findings_route={findings_route}
        />
      ))}
      {!!routine_measurements.length && (
        <RolledUpFindings
          id='findings-routine-measurements'
          summary={`${routine_measurements.length} routine ${pluralize('measurement', routine_measurements.length)}`}
        >
          <FindingPills records={routine_measurements} findings_route={findings_route} />
        </RolledUpFindings>
      )}
      {!!routine_assessments.length && (
        <RolledUpFindings
          id='findings-routine-assessments'
          summary={`${routine_assessments.length} routine ${pluralize('assessment', routine_assessments.length)}`}
        >
          <FindingPills records={routine_assessments} findings_route={findings_route} />
        </RolledUpFindings>
      )}
      {!!negatives.length && (
        <RolledUpFindings
          id='findings-group-negative'
          summary={`${negatives.length} negative ${pluralize('finding', negatives.length)}`}
        >
          <FindingPills records={negatives} findings_route={findings_route} />
        </RolledUpFindings>
      )}
    </div>
  )
}
