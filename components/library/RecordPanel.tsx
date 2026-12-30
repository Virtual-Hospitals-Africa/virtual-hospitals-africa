import { ComponentChildren } from 'preact'
import { organizationOf } from '../../shared/employees.ts'
import { RecordValueLink, RenderedRecordRelativeToHealthWorker } from '../../types.ts'
import { employeeDisplay } from '../../util/healthWorkerDisplay.ts'
import generateUUID from '../../util/uuid.ts'
import { DetailLines, DetailsPanel } from './DetailsPanel.tsx'

function recordValue(value: string | RecordValueLink | null) {
  if (value === null || typeof value === 'string') return value
  return <a href={value.href} target='_blank' rel='noopener noreferrer' className='text-indigo-600 hover:underline'>{value.title}</a>
}

function RecordLines({ record }: { record: RenderedRecordRelativeToHealthWorker }) {
  const source_relations = ('source_relations' in record && record.source_relations) || []
  return (
    <DetailLines
      lines={[
        { label: 'Priority', value: record.priority || null },
        ...[...record.attributes, ...record.evaluations].map(({ displays }) => ({ label: displays.finding, value: recordValue(displays.value) })),
        ...record.destination_relations.map(({ displays, relation_name }) => ({ label: displays.full, value: relation_name, separator: ' → ' })),
        ...source_relations.map(({ displays, relation_name }) => ({ label: relation_name, value: displays.full })),
      ]}
    />
  )
}

export function RecordPanel(
  { record, organization_id, title = record.displays.full, in_page = false, children }: {
    record: RenderedRecordRelativeToHealthWorker
    organization_id: string
    title?: string
    // As the contents of a page about the record, rather than in a popover over one
    in_page?: boolean
    // In place of the record's own attributes, evaluations and relations
    children?: ComponentChildren
  },
) {
  const { provider } = record
  return (
    <DetailsPanel
      className='record-panel'
      title={title}
      in_page={in_page}
      done={record.type === 'finding' ? 'Recorded' : 'Evaluated'}
      by={provider && employeeDisplay(provider).display}
      during={record.as_part_of_procedure?.specific_snomed_concept_name}
      organization_name={provider && organizationOf(provider).name}
      at={record.created_at}
      message_href={provider && !provider.is_me
        ? `/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}?targets.employee.${provider.employee_id}=true`
        : undefined}
    >
      {children ?? <RecordLines record={record} />}
    </DetailsPanel>
  )
}
