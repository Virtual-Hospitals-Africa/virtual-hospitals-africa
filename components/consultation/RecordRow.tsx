import { ComponentChildren } from 'preact'
import { ChevronRightIcon } from '../library/icons/heroicons/outline.tsx'

// One of the things listed on a consultation step's page, linking to its details
export function RecordRow({ href, title, subtitle, meta, aside, children }: {
  href: string
  title: string
  subtitle?: ComponentChildren
  meta?: ComponentChildren
  // Beside the title
  aside?: ComponentChildren
  children?: ComponentChildren
}) {
  return (
    <li>
      <a href={href} className='record-row flex flex-col gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 hover:bg-gray-50'>
        <div className='flex items-center gap-3'>
          <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
            <h3 className='text-sm font-medium leading-5 text-gray-800'>{title}</h3>
            {subtitle && <p className='text-xs text-gray-600'>{subtitle}</p>}
            {meta && <p className='text-xs text-gray-400'>{meta}</p>}
          </div>
          {aside}
          <ChevronRightIcon className='size-5 shrink-0 text-indigo-700' />
        </div>
        {children && <div className='flex flex-wrap items-center gap-1.5'>{children}</div>}
      </a>
    </li>
  )
}

export function RecordRows({ children }: { children: ComponentChildren }) {
  return <ul className='flex flex-col gap-2'>{children}</ul>
}
