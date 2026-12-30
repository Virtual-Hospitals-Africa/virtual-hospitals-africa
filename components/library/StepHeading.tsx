import { ComponentChildren } from 'preact'

// The title of a workflow step's page, beside what can be done there
export function StepHeading({ title, subtitle, children }: { title: string; subtitle?: ComponentChildren; children?: ComponentChildren }) {
  return (
    <header className='flex min-h-8 items-center gap-3 md:pt-4'>
      <div className='flex-1'>
        <h2 className='text-base font-semibold leading-[22px] text-gray-800'>{title}</h2>
        {subtitle && <p className='text-xs text-gray-600'>{subtitle}</p>}
      </div>
      {children}
    </header>
  )
}
