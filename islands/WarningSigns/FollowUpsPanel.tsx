import { createPortal } from 'preact/compat'
import { XMarkIcon } from '../../components/library/icons/heroicons/outline.tsx'
import { Spinner } from '../../components/library/Spinner.tsx'
import { FollowUpGroup } from './follow_ups.ts'
import { CheckedWarningSign, OnToggle } from './shared.ts'
import { SIDE_PANEL_BACKDROP_CLASS, SIDE_PANEL_CLASS, SIDE_PANEL_ORDER, sidePanelHost } from '../../components/library/layout/side_panels.ts'
import cls from '../../util/cls.ts'
import { FollowUpGroups, NoneOfTheAboveButton } from '../FollowUps/FollowUpGroups.tsx'

/*
  Shown as soon as a finding is saved to the record, listing what to check for as a
  result. Not a modal: no backdrop, no focus trap, the page stays usable behind it.

  Portalled into the shared column left of the patient drawer, so that its inputs sit
  outside the workflow's form and are not submitted with the page. That column owns the
  position, width and height cap, and is where the priority escalation panel stacks
  above this one (components/library/layout/side_panels.ts).

  Checking a follow up behaves exactly like checking a warning sign. "None of the above"
  closes the panel at once, leaving a spinner in its place while the negatives save.

  Below md the shared column is the dialog frame. This panel fills that frame,
  unless priority escalation is open above it, in which case it takes the space
  escalation does not (static/styles.css).
*/
export function FollowUpsPanel({ groups, checked_signs, onCheck, onOpenDetails, onNoneOfTheAbove, none_of_the_above_saving, onDismiss }: {
  groups: FollowUpGroup[]
  checked_signs: CheckedWarningSign[]
  none_of_the_above_saving: boolean
  onCheck: OnToggle
  onOpenDetails(sign: CheckedWarningSign): void
  onNoneOfTheAbove(): void
  onDismiss(): void
}) {
  const host = sidePanelHost()
  if (!host) return null

  if (none_of_the_above_saving) {
    return createPortal(
      <div
        id='follow-ups-saving'
        className={cls(
          'pointer-events-auto relative z-10 self-start flex items-center gap-2 rounded-full bg-white px-4 py-2 shadow-xl border border-gray-200 text-sm text-gray-600',
          SIDE_PANEL_ORDER.follow_ups,
        )}
      >
        <Spinner className='text-indigo-700' aria-hidden='true' />
        Saving…
      </div>,
      host,
    )
  }

  if (!groups.length) return null

  return createPortal(
    <>
      <div className={SIDE_PANEL_BACKDROP_CLASS} aria-hidden='true' />
      <div
        id='follow-ups-panel'
        role='dialog'
        aria-labelledby='follow-ups-panel-title'
        className={cls(SIDE_PANEL_CLASS, SIDE_PANEL_ORDER.follow_ups)}
      >
        <div className='shrink-0 flex items-center justify-between px-5 pt-4 pb-3 max-md:relative max-md:justify-center max-md:px-6 max-md:pt-8 max-md:pb-4'>
          <h2 id='follow-ups-panel-title' className='text-lg font-bold text-gray-900 max-md:px-8 max-md:text-center max-md:text-xl max-md:leading-7'>
            Follow ups to check for
          </h2>
          <button
            type='button'
            aria-label='Dismiss follow ups'
            className='rounded-md p-1 text-gray-400 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 max-md:absolute max-md:right-3 max-md:top-3'
            onClick={onDismiss}
          >
            <XMarkIcon className='h-5 w-5' />
          </button>
        </div>
        <div className='min-h-0 overflow-y-auto px-5 pb-3 flex flex-col gap-4 max-md:min-w-0 max-md:flex-auto max-md:gap-0 max-md:overflow-x-hidden max-md:px-6 max-md:pb-4 max-md:[&_label]:min-h-12 max-md:[&_label]:items-start max-md:[&_label]:py-2.5 max-md:[&_span]:break-words max-md:[&_input]:size-5'>
          <FollowUpGroups groups={groups} checked_signs={checked_signs} onCheck={onCheck} onOpenDetails={onOpenDetails} />
        </div>
        <div className='shrink-0 flex justify-end px-5 pb-4 pt-2 border-t border-gray-100 max-md:px-6 max-md:py-4'>
          <NoneOfTheAboveButton
            onNoneOfTheAbove={onNoneOfTheAbove}
            className='max-md:h-9 max-md:w-full max-md:text-lg max-md:leading-6'
          />
        </div>
      </div>
    </>,
    host,
  )
}
