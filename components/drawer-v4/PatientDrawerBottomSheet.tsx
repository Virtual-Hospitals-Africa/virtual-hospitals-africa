import { useSignal } from '@preact/signals'
import { ComponentChildren, TargetedPointerEvent } from 'preact'
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks'
import { assert } from 'std/assert/assert.ts'
import { PRIORITY_UPDATE_EVENT } from '../../islands/DrawerPatientCard.tsx'
import { higherPriority, Priority, PRIORITY_COLORS } from '../../shared/priorities.ts'
import cls from '../../util/cls.ts'
import { ChevronDownIcon } from '../library/icons/heroicons/mini.tsx'

const SWIPE_DISTANCE_PX = 48
const SWIPE_VELOCITY_PX_PER_MS = 0.45
const TAP_SLOP_PX = 8

type Drag = {
  pointer_id: number
  start_y: number
  start_time: number
  moved: boolean
}

// From md up the wrapper is display:contents, so the server-rendered patient
// drawer remains the desktop side column. Below md it is a patient row that
// opens a fixed bottom sheet.
export function PatientDrawerBottomSheet(
  { patient_name, patient_detail, priority_name, children }: {
    patient_name: string | null
    patient_detail: string | null
    priority_name: Priority | null
    children: ComponentChildren
  },
) {
  const expanded = useSignal(false)
  const priority = useSignal(priority_name)
  const details_ref = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const suppress_click = useRef(false)

  const priority_color = priority.value ? PRIORITY_COLORS[priority.value] : { bg: 'bg-gray-100', text: 'text-gray-800' }

  useEffect(() => {
    function listener(event: Event) {
      assert(event instanceof CustomEvent)
      const next_priority = higherPriority(event.detail.priority, priority.value)
      if (next_priority && next_priority !== priority.value) {
        priority.value = next_priority
      }
    }

    self.addEventListener(PRIORITY_UPDATE_EVENT, listener)
    return () => self.removeEventListener(PRIORITY_UPDATE_EVENT, listener)
  }, [])

  useLayoutEffect(() => {
    const details = details_ref.current
    if (!details) return
    const desktop = globalThis.matchMedia('(min-width: 48rem)')
    const sync = () => {
      const conceal = !desktop.matches && !expanded.value
      if (conceal) details.setAttribute('inert', '')
      else details.removeAttribute('inert')
    }
    sync()
    desktop.addEventListener('change', sync)
    return () => desktop.removeEventListener('change', sync)
  }, [expanded.value])

  function cancelDrag(event: TargetedPointerEvent<HTMLButtonElement>) {
    const current = drag.current
    if (!current || current.pointer_id !== event.pointerId) return
    drag.current = null
    if (!current.moved) return
    suppress_click.current = true
    queueMicrotask(() => {
      suppress_click.current = false
    })
  }

  function finishDrag(event: TargetedPointerEvent<HTMLButtonElement>) {
    const current = drag.current
    if (!current || current.pointer_id !== event.pointerId) return
    drag.current = null
    const delta_y = event.clientY - current.start_y
    const moved = current.moved || Math.abs(delta_y) > TAP_SLOP_PX
    if (!moved) return

    suppress_click.current = true
    queueMicrotask(() => {
      suppress_click.current = false
    })

    const elapsed = Math.max(performance.now() - current.start_time, 1)
    const velocity = delta_y / elapsed
    if (velocity <= -SWIPE_VELOCITY_PX_PER_MS || delta_y <= -SWIPE_DISTANCE_PX) {
      expanded.value = true
      return
    }
    if (velocity >= SWIPE_VELOCITY_PX_PER_MS || delta_y >= SWIPE_DISTANCE_PX) {
      expanded.value = false
    }
  }

  function onPointerDown(event: TargetedPointerEvent<HTMLButtonElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    drag.current = {
      pointer_id: event.pointerId,
      start_y: event.clientY,
      start_time: performance.now(),
      moved: false,
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Capture is unavailable for some pointers. The button still receives the gesture.
    }
  }

  function onPointerMove(event: TargetedPointerEvent<HTMLButtonElement>) {
    const current = drag.current
    if (!current || current.pointer_id !== event.pointerId) return
    if (Math.abs(event.clientY - current.start_y) > TAP_SLOP_PX) current.moved = true
  }

  function onClick() {
    if (suppress_click.current) return
    expanded.value = !expanded.value
  }

  // Below md the wrapper sits in flow under the header (see the drawer ordering in
  // HealthWorkerContentsWithSidebarAndDrawer), so the toggle is the header's patient row.
  return (
    <div className='md:contents max-md:order-1 max-md:shrink-0 max-md:border-b max-md:border-gray-200 max-md:bg-white'>
      <button
        id='patient-drawer-sheet-toggle'
        type='button'
        aria-expanded={expanded.value ? 'true' : 'false'}
        aria-controls='patient-drawer'
        onClick={() => expanded.value = !expanded.value}
        className='md:hidden flex w-full min-w-0 cursor-pointer items-center gap-2 border-0 bg-transparent px-4 py-2 text-left'
      >
        <span className='min-w-0 flex-1 truncate text-sm leading-5'>
          <span className='font-semibold text-gray-900'>{patient_name || 'Unnamed patient'}</span>
          {patient_detail && <span className='ml-1.5 text-gray-500'>{patient_detail}</span>}
        </span>
        <span
          id='patient-drawer-priority-chip'
          className={cls(
            'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold',
            priority_color.bg,
            priority_color.text,
          )}
        >
          {priority.value ?? 'Undetermined'}
        </span>
        <ChevronDownIcon className='size-4 shrink-0 text-gray-500' aria-hidden='true' />
      </button>
      <div
        ref={details_ref}
        data-expanded={expanded.value ? 'true' : 'false'}
        className={cls(
          'patient-drawer-sheet md:contents',
          expanded.value
            ? 'max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:flex max-md:flex-col max-md:overflow-hidden max-md:rounded-t-2xl max-md:bg-white max-md:pb-[env(safe-area-inset-bottom)] max-md:shadow-[0_-8px_24px_rgba(30,27,24,0.12)]'
            : 'max-md:hidden',
        )}
      >
        {expanded.value && (
          <button
            type='button'
            aria-expanded='true'
            aria-controls='patient-drawer'
            aria-label='Collapse patient details'
            onClick={onClick}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={cancelDrag}
            className='md:hidden flex w-full shrink-0 touch-none cursor-pointer select-none justify-center border-0 bg-transparent pt-2.5 pb-2'
          >
            <span className='block h-1 w-10 rounded-full bg-gray-900/25' aria-hidden='true' />
          </button>
        )}
        {children}
      </div>
    </div>
  )
}
