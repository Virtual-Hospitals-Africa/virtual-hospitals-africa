import { ComponentChildren } from 'preact'
import { LocalTime } from '../../islands/LocalTime.tsx'
import { BuildingOffice2Icon, CalendarIcon, PlusIcon, UserIcon } from '../library/icons/heroicons/outline.tsx'

type DetailLine = { label: string; value: ComponentChildren }

export function DetailLines({ lines }: { lines: DetailLine[] }) {
  const given = lines.filter(({ value }) => value !== null && value !== '')
  if (!given.length) return null
  return (
    <>
      <hr className='border-gray-200' />
      <dl className='flex flex-col gap-2'>
        {given.map(({ label, value }) => (
          <div key={label} className='flex gap-1.5 text-sm leading-5'>
            <dt className='shrink-0 text-gray-400'>{label}:</dt>
            <dd className='font-medium text-gray-800'>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

function ProvenanceLine({ Icon, children }: { Icon: typeof UserIcon; children: ComponentChildren }) {
  return (
    <div className='flex items-center gap-1.5'>
      <Icon className='size-4 text-indigo-700' />
      <p className='text-sm font-medium text-gray-900'>{children}</p>
    </div>
  )
}

// What a RecordPanel shows, of something that is not a record of the patient
export function DetailsPanel({ title, done, by, during, organization_name, at, lines }: {
  title: string
  done: 'Prescribed' | 'Ordered'
  by: string
  during: string
  organization_name: string
  at: string
  lines: DetailLine[]
}) {
  return (
    <div className='details-panel flex w-full flex-col gap-2 rounded-lg border border-gray-200 bg-white p-4 md:max-w-xl'>
      <h3 className='text-base font-semibold leading-[22px] text-gray-800'>{title}</h3>
      <div className='flex flex-col gap-1'>
        <p className='text-xs text-gray-600'>{done} by:</p>
        <ProvenanceLine Icon={UserIcon}>{by}</ProvenanceLine>
        <ProvenanceLine Icon={PlusIcon}>during {during}</ProvenanceLine>
        <ProvenanceLine Icon={BuildingOffice2Icon}>at {organization_name}</ProvenanceLine>
        <ProvenanceLine Icon={CalendarIcon}>
          <LocalTime timestamp={at} expected_time_range='past' />
        </ProvenanceLine>
      </div>
      <DetailLines lines={lines} />
    </div>
  )
}
