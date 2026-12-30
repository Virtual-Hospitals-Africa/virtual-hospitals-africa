import { ComponentChildren } from 'preact'
import { LocalTime } from '../../islands/LocalTime.tsx'
import type { Maybe } from '../../types.ts'
import cls from '../../util/cls.ts'
import { Button } from './Button.tsx'
import { BuildingOffice2Icon, CalendarIcon, ChatBubbleLeftIcon, CpuChipIcon, PlusIcon, UserIcon } from './icons/heroicons/outline.tsx'

type DetailLine = { label: string; value: ComponentChildren; separator?: string }

export function DetailLines({ lines }: { lines: DetailLine[] }) {
  const given = lines.filter(({ value }) => value !== null && value !== '')
  if (!given.length) return null
  return (
    <>
      <hr className='border-gray-200' />
      <dl className='flex flex-col gap-1'>
        {given.map(({ label, value, separator = ': ' }, index) => (
          <div key={index} className='text-sm text-gray-600'>
            <dt className='inline'>{label}{separator}</dt>
            <dd className='inline font-medium text-gray-900'>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

function ProvenanceLine({ Icon, children }: { Icon: typeof UserIcon; children: ComponentChildren }) {
  return (
    <div className='flex items-center gap-1.5'>
      <Icon className='size-4 shrink-0 text-indigo-700' />
      <p className='text-sm font-medium text-gray-900'>{children}</p>
    </div>
  )
}

// The details of one thing: who it was done by, during what, where and when, and then its children
export function DetailsPanel({ title, done, by, during, organization_name, at, message_href, in_page = false, className, children }: {
  title: string
  done: 'Recorded' | 'Evaluated' | 'Prescribed' | 'Ordered'
  // Null when done by the system
  by: Maybe<string>
  during?: Maybe<string>
  organization_name?: Maybe<string>
  at: string | Date
  // Where to message whoever did it
  message_href?: string
  // As the contents of a page, rather than in a popover
  in_page?: boolean
  className?: string
  children?: ComponentChildren
}) {
  return (
    <div
      className={cls(
        'details-panel flex flex-col gap-2 rounded-lg border border-gray-200 p-4',
        in_page ? 'w-full bg-white md:max-w-xl' : 'w-74 bg-gray-50',
        className,
      )}
    >
      <h3 className={cls('font-semibold', in_page ? 'text-base leading-[22px] text-gray-800' : 'text-lg leading-6 text-red-800')}>{title}</h3>
      <div className='flex flex-col gap-1'>
        <p className='text-xs text-gray-600'>{done} by:</p>
        <ProvenanceLine Icon={by ? UserIcon : CpuChipIcon}>{by ?? 'System'}</ProvenanceLine>
        {during && <ProvenanceLine Icon={PlusIcon}>during {during}</ProvenanceLine>}
        {organization_name && <ProvenanceLine Icon={BuildingOffice2Icon}>at {organization_name}</ProvenanceLine>}
        <ProvenanceLine Icon={CalendarIcon}>
          <LocalTime timestamp={at} expected_time_range='past' />
        </ProvenanceLine>
        {message_href && (
          <Button variant='secondary' href={message_href} left_icon={<ChatBubbleLeftIcon className='w-4 h-4 text-indigo-700' />}>
            Message
          </Button>
        )}
      </div>
      {children}
    </div>
  )
}
