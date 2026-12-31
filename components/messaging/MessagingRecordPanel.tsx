import { ComponentChildren, createContext } from 'preact'
import { useContext } from 'preact/hooks'
import { organizationOf } from '../../shared/employees.ts'
import { RecordValueLink, RenderedRecordRelativeToHealthWorker } from '../../types.ts'
import { formatDateTime } from '../../util/date.ts'
import { employeeDisplay } from '../../util/healthWorkerDisplay.ts'
import generateUUID from '../../util/uuid.ts'
import PriorityBadge from '../PriorityBadge.tsx'
import cls from '../../util/cls.ts'
import Badge from '../library/Badge.tsx'
import { Button } from '../library/Button.tsx'
import { RecordPanel } from '../library/RecordPanel.tsx'
import { BuildingOffice2Icon, CalendarIcon, ChatBubbleLeftIcon, ClipboardDocumentListIcon, CpuChipIcon, UserIcon } from '../library/icons/heroicons/outline.tsx'

type RecordPanelProps = { record: RenderedRecordRelativeToHealthWorker; organization_id: string }

type AdditionalContextLineProps = { left: string; right: string | RecordValueLink | null; separator: string }

function AdditionalContextLine({ left, right, separator }: AdditionalContextLineProps) {
  if (right === null) return null

  return (
    <li className='flex flex-col gap-1'>
      <p className='text-sm text-gray-500 wrap-anywhere'>
        <span className='text-sm text-gray-500'>
          {left}
          {separator}
        </span>
        {typeof right === 'string'
          ? <span className='text-sm text-gray-900'>{right}</span>
          : (
            <a href={right.href} target='_blank' rel='noopener noreferrer' className='text-sm font-medium text-indigo-600 hover:underline'>
              {right.title}
            </a>
          )}
      </p>
    </li>
  )
}

function keyOf(line: AdditionalContextLineProps) {
  const right = line.right === null ? '' : typeof line.right === 'string' ? line.right : line.right.href
  return `${line.left} ${right} ${line.separator}`
}

function AdditionalContext({ context }: { context: AdditionalContextLineProps[] }) {
  if (context.every(({ right }) => right === null)) return null
  return (
    <>
      <hr className='border-gray-200' />
      <ul className='flex flex-col gap-1'>
        {context.map((line) => <AdditionalContextLine key={keyOf(line)} {...line} />)}
      </ul>
    </>
  )
}

// The label is for screen readers and on hover. The icon and the value say it to everyone else
function MetadataRow({ Icon, label, children }: { Icon: typeof UserIcon; label: string; children: ComponentChildren }) {
  return (
    <div className='flex items-start gap-2' title={label}>
      <dt className='flex h-5 shrink-0 items-center'>
        <Icon className='w-3.5 h-3.5 text-gray-400' aria-hidden='true' />
        <span className='sr-only'>{label}</span>
      </dt>
      <dd className='min-w-0 text-sm leading-5 text-gray-600 wrap-anywhere'>{children}</dd>
    </div>
  )
}

function MessagingRecordPanel({ record, organization_id, patient_id }: RecordPanelProps & { patient_id: string }) {
  const { provider, as_part_of_procedure } = record
  const done = record.type === 'finding' ? 'Recorded' : 'Evaluated'
  // Only a record linked in a message can be one that no longer stands
  const invalid_reason = 'invalid_reason' in record ? record.invalid_reason : null
  const entered_in_error = invalid_reason === 'ENTERED_IN_ERROR'
  const { date_display, time_display } = formatDateTime(record.created_at)
  // The draft starts with the patient picked and the record mentioned
  const draft_params = new URLSearchParams({ patient_id, mention: record.id })
  // You can't message yourself, so a message about your own record starts without a recipient
  if (provider && !provider.is_me) draft_params.set(`targets.employee.${provider.employee_id}`, 'true')

  return (
    <div className='record-panel flex w-74 flex-col gap-2.5 rounded-lg border border-gray-200 bg-white p-3 shadow-lg'>
      {/* A title too long to share the line with the priority pushes it onto the next */}
      <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1'>
        <h3 className={cls('min-w-0 text-base font-semibold leading-6 wrap-anywhere', entered_in_error ? 'text-gray-500 line-through' : 'text-gray-900')}>
          {record.displays.full}
        </h3>
        {entered_in_error && <Badge content='Entered in error' />}
        {invalid_reason === 'ALTERED' && <Badge content='Updated' classNames='bg-amber-100 text-amber-800' />}
        {record.priority && !invalid_reason && <PriorityBadge priority={record.priority} />}
      </div>

      <hr className='border-gray-200' />

      <dl className='flex flex-col gap-1'>
        <MetadataRow Icon={provider ? UserIcon : CpuChipIcon} label={`${done} by`}>
          <span aria-hidden='true' className='text-gray-500'>{`${done} by `}</span>
          <span className='text-gray-900'>{provider ? employeeDisplay(provider).display : 'System'}</span>
        </MetadataRow>
        {as_part_of_procedure && (
          <MetadataRow Icon={ClipboardDocumentListIcon} label='Procedure'>
            {as_part_of_procedure.specific_snomed_concept_name}
          </MetadataRow>
        )}
        {provider && (
          <MetadataRow Icon={BuildingOffice2Icon} label='Facility'>
            {organizationOf(provider).name}
          </MetadataRow>
        )}
        <MetadataRow Icon={CalendarIcon} label={`${done} at`}>
          {date_display}, {time_display}
        </MetadataRow>
      </dl>

      <AdditionalContext
        context={[
          ...record.attributes.map((attribute) => ({
            left: attribute.displays.finding,
            right: attribute.displays.value,
            separator: ': ',
          })),
          ...record.evaluations.map((evaluation) => ({
            left: evaluation.displays.finding,
            right: evaluation.displays.value,
            separator: ': ',
          })),
          ...record.destination_relations.map((destination_relation) => ({
            left: destination_relation.displays.full,
            right: destination_relation.relation_name,
            separator: ' → ',
          })),
          ...('source_relations' in record ? record.source_relations || [] : []).map((source_relation) => ({
            left: source_relation.relation_name,
            right: source_relation.displays.full,
            separator: ': ',
          })),
        ]}
      />

      {provider && (
        <Button
          variant='secondary'
          size='sm'
          href={`/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}?${draft_params}`}
          left_icon={<ChatBubbleLeftIcon className='w-4 h-4 text-indigo-700' />}
        >
          Message
        </Button>
      )}
    </div>
  )
}

// The patient whose drawer is beside a message, or null outside of messaging
export const MessagingPatientId = createContext<string | null>(null)

// The details of a record clicked on, in messaging's design when beside a message
export function RecordPanelInContext(props: RecordPanelProps) {
  const patient_id = useContext(MessagingPatientId)
  return patient_id ? <MessagingRecordPanel {...props} patient_id={patient_id} /> : <RecordPanel {...props} />
}
