import { createPortal } from 'preact/compat'
import { CheckCircleIcon } from '../../components/library/icons/heroicons/mini.tsx'
import { Button } from '../../components/library/Button.tsx'
import { Spinner } from '../../components/library/Spinner.tsx'
import { WarningSignWithMaybeRecord } from '../../types.ts'
import { hyphenate } from '../../util/hyphenate.ts'
import { SelectedChip } from '../SelectedRecordChip.tsx'
import { insertableFindingFullDisplay } from '../../shared/patient_records.ts'
import { CheckedWarningSign, findChecked } from './shared.ts'
import { SIDE_PANEL_CLASS, SIDE_PANEL_ORDER, sidePanelHost } from '../../components/library/layout/side_panels.ts'
import cls from '../../util/cls.ts'

/*
  A symptom-like finding recorded Yes in an earlier encounter and not resolved since, which the
  nurse asks about again: "Are you still having a cough?"

  sign is the earlier finding as a sign to check, with no existing_record: answering Yes records a
  new finding in this encounter and leaves the earlier one as it was. record_id is the earlier
  finding, the one a No marks resolved. resolved_in_this_encounter when a No was already given in
  this encounter, so the row shows answered.
*/
export type StillPresentFinding = {
  record_id: string
  last_recorded: string
  sign: WarningSignWithMaybeRecord
  resolved_in_this_encounter?: boolean
}

export type StillPresentAnswer =
  | { answer: 'Yes'; checked_sign: CheckedWarningSign }
  | { answer: 'No'; saving: boolean }
  | null

export function stillPresentAnswer(
  finding: StillPresentFinding,
  checked_signs: CheckedWarningSign[],
  resolved: Map<string, { saving: boolean }>,
): StillPresentAnswer {
  const checked_sign = findChecked(checked_signs, finding.sign)
  if (checked_sign) return { answer: 'Yes', checked_sign }
  const resolving = resolved.get(finding.record_id)
  if (resolving) return { answer: 'No', saving: resolving.saving }
  return null
}

function StillPresentRow({ finding, answer, onYes, onNo, onOpenDetails }: {
  finding: StillPresentFinding
  answer: StillPresentAnswer
  onYes(): void
  onNo(): void
  onOpenDetails(sign: CheckedWarningSign): void
}) {
  const display = insertableFindingFullDisplay(finding.sign.clinical_finding_s_expression)
  const id = `still-present-${hyphenate(display)}`
  return (
    <li id={id} className='flex items-center justify-between gap-3 py-2'>
      <div className='flex flex-col min-w-0'>
        <span className='text-sm font-medium text-gray-900'>{display}</span>
        <span className='text-xs text-gray-500'>Recorded {finding.last_recorded}</span>
      </div>
      {answer?.answer === 'Yes' && (
        <SelectedChip
          item={answer.checked_sign}
          click_action='edit'
          onClick={() => onOpenDetails(answer.checked_sign)}
        />
      )}
      {answer?.answer === 'No' && (
        <span className='flex items-center gap-1 text-sm text-gray-600' data-answer='No'>
          {answer.saving ? <Spinner className='h-4 w-4 text-indigo-700' aria-hidden='true' /> : <CheckCircleIcon className='h-4 w-4 text-green-600' />}
          No longer present
        </span>
      )}
      {!answer && (
        <div className='flex shrink-0 gap-2' role='group' aria-label={`Is ${display} still present?`}>
          <Button type='button' size='sm' variant='secondary' id={`${id}-yes`} onClick={onYes}>Yes</Button>
          <Button type='button' size='sm' variant='tertiary' id={`${id}-no`} onClick={onNo}>No</Button>
        </div>
      )}
    </li>
  )
}

/*
  Shown on the warning signs page of a later encounter, above the follow ups, asking about each
  symptom-like finding still active from an earlier one. Every row must be answered before the
  page is submitted, and before the panel can be closed.

  Yes opens the finding modal to record the finding afresh in this encounter: nothing is resolved
  and the earlier finding is not altered. No marks the earlier finding resolved.

  Portalled into the side panel column like FollowUpsPanel, so its buttons sit outside the form.
*/
export function StillPresentPanel({ findings, answers, onYes, onNo, onOpenDetails, onClose }: {
  findings: StillPresentFinding[]
  answers: StillPresentAnswer[]
  onYes(finding: StillPresentFinding): void
  onNo(finding: StillPresentFinding): void
  onOpenDetails(sign: CheckedWarningSign): void
  onClose(): void
}) {
  const host = sidePanelHost()
  if (!host || !findings.length) return null
  const unanswered = answers.filter((answer) => !answer).length

  return createPortal(
    <div id='still-present-panel' className={cls(SIDE_PANEL_CLASS, 'shrink-0', SIDE_PANEL_ORDER.still_present)}>
      <div className='shrink-0 px-5 pt-4 pb-1'>
        <h2 className='text-lg font-bold text-gray-900'>Since the last visit</h2>
        <p className='text-sm text-gray-500'>
          Ask whether each is still present. {unanswered > 0 && <span className='font-medium text-gray-700'>{unanswered} to answer</span>}
        </p>
      </div>
      <ul className='min-h-0 overflow-y-auto px-5 pb-3 divide-y divide-gray-100'>
        {findings.map((finding, index) => (
          <StillPresentRow
            key={finding.record_id}
            finding={finding}
            answer={answers[index]}
            onYes={() => onYes(finding)}
            onNo={() => onNo(finding)}
            onOpenDetails={onOpenDetails}
          />
        ))}
      </ul>
      <div className='shrink-0 flex justify-end px-5 pb-4 pt-2 border-t border-gray-100'>
        <Button type='button' size='sm' variant='secondary' id='still-present-close' disabled={unanswered > 0} onClick={onClose}>
          Close
        </Button>
      </div>
    </div>,
    host,
  )
}
