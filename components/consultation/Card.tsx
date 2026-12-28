import { ComponentChildren } from 'preact'

// A titled block of text on a consultation step's page
export function Card({ id, title, children }: { id?: string; title: string; children: ComponentChildren }) {
  return (
    <section id={id} className='consultation-card flex flex-col gap-1.5 rounded-lg border border-gray-200 bg-white p-4 md:max-w-xl'>
      <h3 className='text-sm font-semibold leading-5 text-gray-800'>{title}</h3>
      {children}
    </section>
  )
}

export function CardText({ children }: { children: ComponentChildren }) {
  return <p className='text-sm leading-5 text-gray-600'>{children}</p>
}
