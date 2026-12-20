import { ComponentChildren } from 'preact'
import cls from '../../util/cls.ts'

// Its children slide down into view when shown, and back up out of it when not
export function Reveal({ id, shown, children }: {
  id?: string
  shown: boolean
  children: ComponentChildren
}) {
  return (
    <div
      id={id}
      aria-hidden={!shown}
      className={cls(
        'grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none',
        shown ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
      )}
    >
      <div className='min-h-0 overflow-hidden'>
        {children}
      </div>
    </div>
  )
}
