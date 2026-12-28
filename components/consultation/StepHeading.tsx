import { ComponentChildren } from 'preact'
import { ChevronLeftIcon } from '../library/icons/heroicons/outline.tsx'

// The title of a consultation step's page, beside what can be done there
export function StepHeading({ title, children }: { title: string; children?: ComponentChildren }) {
  return (
    <div className='flex min-h-8 items-center gap-3 md:pt-4'>
      <h2 className='flex-1 text-base font-semibold leading-[22px] text-gray-800'>{title}</h2>
      {children}
    </div>
  )
}

export function BackLink({ href, children }: { href: string; children: ComponentChildren }) {
  return (
    <a href={href} className='back-link flex w-max items-center gap-1 text-sm font-medium leading-5 text-gray-600 hover:text-gray-800 md:pt-4'>
      <ChevronLeftIcon className='size-4 text-indigo-700' />
      {children}
    </a>
  )
}
