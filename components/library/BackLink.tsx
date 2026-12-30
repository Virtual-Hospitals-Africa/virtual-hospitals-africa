import { ComponentChildren } from 'preact'
import { ChevronLeftIcon } from './icons/heroicons/outline.tsx'

export function BackLink({ href, children }: { href: string; children: ComponentChildren }) {
  return (
    <a href={href} className='back-link flex w-max items-center gap-1 text-sm font-medium leading-5 text-gray-600 hover:text-gray-800 md:pt-4'>
      <ChevronLeftIcon className='size-4 text-indigo-700' />
      {children}
    </a>
  )
}
