import { ComponentChildren } from 'preact'
import cls from '../../util/cls.ts'

/*
  Its children slide down into view when shown, and back up out of it when not.

  In the right column of a FormGrid they slide in from the left column instead, their space kept
  for them so that nothing else moves. Where the grid is a single column they still slide down.
*/
export function Reveal({ id, shown, right_column, children }: {
  id?: string
  shown: boolean
  right_column?: boolean
  children: ComponentChildren
}) {
  return (
    <div
      id={id}
      aria-hidden={!shown}
      className={cls(
        'grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none',
        shown ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        right_column && 'sm:grid-rows-[1fr]',
      )}
    >
      <div className='min-h-0 overflow-hidden'>
        {right_column
          ? (
            <div className={cls('transition-transform duration-300 ease-out motion-reduce:transition-none', !shown && 'sm:-translate-x-full')}>
              {children}
            </div>
          )
          : children}
      </div>
    </div>
  )
}
