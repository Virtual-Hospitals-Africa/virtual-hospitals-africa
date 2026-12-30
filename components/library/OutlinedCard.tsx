import { ComponentChildren } from 'preact'
import cls from '../../util/cls.ts'

// A white block on a step's page
export function OutlinedCard({ id, title, label, className = 'gap-1.5', children }: {
  id?: string
  title?: string
  // Names it for screen readers
  label?: string
  className?: string
  children: ComponentChildren
}) {
  return (
    <section id={id} aria-label={label} className={cls('flex flex-col rounded-lg border border-gray-200 bg-white p-4 md:max-w-xl', className)}>
      {title && <h3 className='text-sm font-semibold leading-5 text-gray-800'>{title}</h3>}
      {children}
    </section>
  )
}

export function CardText({ children }: { children: ComponentChildren }) {
  return <p className='text-sm leading-5 text-gray-600'>{children}</p>
}
