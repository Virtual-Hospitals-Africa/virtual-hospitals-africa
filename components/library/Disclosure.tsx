import { ComponentChildren } from 'preact'
import cls from '../../util/cls.ts'
import { ChevronDownIcon } from './icons/heroicons/outline.tsx'

// A summary which shows more when clicked
export function Disclosure({ id, summary, className, children }: {
  id?: string
  summary: string
  className?: string
  children: ComponentChildren
}) {
  return (
    <details id={id} className={cls('group', className)}>
      <summary className='flex w-max cursor-pointer list-none items-center gap-1.5 py-1 text-sm font-medium leading-5 text-gray-800 [&::-webkit-details-marker]:hidden'>
        {summary}
        <ChevronDownIcon className='size-3.5 text-indigo-700 transition-transform group-open:rotate-180' />
      </summary>
      <div className='pt-1'>{children}</div>
    </details>
  )
}
