import { ComponentChildren, toChildArray } from 'preact'
import cls from '../../util/cls.ts'
import { ChevronRightIcon } from './icons/heroicons/outline.tsx'

type RowContentsProps = {
  title: string
  subtitle?: ComponentChildren
  meta?: ComponentChildren
  // Beside the title
  aside?: ComponentChildren
}

type RecordRowProps =
  & RowContentsProps
  & { className?: string; children?: ComponentChildren }
  & ({ href: string; onClick?: never } | { href?: never; onClick(): void })

// What a row leading somewhere says, up to its chevron
export function RowContents({ title, subtitle, meta, aside }: RowContentsProps) {
  return (
    <div className='flex w-full items-center gap-3'>
      <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
        <h3 className='text-sm font-medium leading-5 text-gray-800'>{title}</h3>
        {subtitle && <p className='text-xs text-gray-600'>{subtitle}</p>}
        {meta && <p className='text-xs text-gray-400'>{meta}</p>}
      </div>
      {aside}
      <ChevronRightIcon className='size-5 shrink-0 text-indigo-700' />
    </div>
  )
}

// One of the things listed on a step's page, leading to its details
export function RecordRow({ href, onClick, className, children, ...contents }: RecordRowProps) {
  const row_class_name = cls(
    'record-row flex w-full flex-col gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-left hover:bg-gray-50',
    className,
  )
  const row = (
    <>
      <RowContents {...contents} />
      {children && <div className='flex flex-wrap items-center gap-1.5'>{children}</div>}
    </>
  )
  return href ? <a href={href} className={row_class_name}>{row}</a> : <button type='button' onClick={onClick} className={row_class_name}>{row}</button>
}

export function RecordRows({ children }: { children: ComponentChildren }) {
  return <ul className='flex flex-col gap-2'>{toChildArray(children).map((row, index) => <li key={index}>{row}</li>)}</ul>
}
