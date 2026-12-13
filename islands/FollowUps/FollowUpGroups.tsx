import { useState } from 'preact/hooks'
import { Button } from '../../components/library/Button.tsx'
import { CheckboxList } from '../../components/library/CheckboxList.tsx'
import { FindingToCheckFor } from '../../types.ts'
import { hyphenate } from '../../util/hyphenate.ts'
import { pluralize } from '../../util/pluralize.ts'
import { SelectedChip } from '../SelectedRecordChip.tsx'
import { asFollowUpSign, findCheckedFollowUp, followUpDisplay, FollowUpGroup } from '../WarningSigns/follow_ups.ts'
import { CheckedWarningSign, OnToggle } from '../WarningSigns/shared.ts'

type Item = {
  id: string
  label: string
  checked: boolean
  disabled: boolean
  previously_absent: boolean
  finding: FindingToCheckFor
  checked_sign?: CheckedWarningSign
}

// A group's follow ups as checkboxes, disabled while answers are being saved
export function followUpItems(group: FollowUpGroup, checked_signs: CheckedWarningSign[], { disabled }: { disabled: boolean }): Item[] {
  return group.findings_to_check_for.map((finding) => {
    const checked_sign = findCheckedFollowUp(checked_signs, finding)
    const display = followUpDisplay(finding.s_expression)
    return {
      id: `follow-up.${group.key}.${hyphenate(display)}`,
      label: display,
      checked: !!checked_sign,
      disabled,
      previously_absent: !checked_sign && finding.existing_record?.existence === 'No',
      finding,
      checked_sign,
    }
  })
}

/*
  The follow ups for one cause: what is still to check for as checkboxes, what has been checked
  as record pills like those atop the warning signs page, and whatever was already recorded as
  absent rolled up behind a count so the still-open questions are what the eye lands on.
*/
function FollowUpGroupSection({ group, checked_signs, disabled, onCheck, onOpenDetails }: {
  group: FollowUpGroup
  checked_signs: CheckedWarningSign[]
  disabled: boolean
  onCheck: OnToggle
  onOpenDetails(sign: CheckedWarningSign): void
}) {
  const [showing_previously_absent, setShowingPreviouslyAbsent] = useState(false)

  const items = followUpItems(group, checked_signs, { disabled })
  const checked = items.filter((item) => item.checked)
  const to_check = items.filter((item) => !item.checked && !item.previously_absent)
  const previously_absent = items.filter((item) => item.previously_absent)

  return (
    <div className='flex flex-col gap-2 max-md:min-w-0 max-md:gap-3 max-md:border-t max-md:border-gray-100 max-md:pt-4 max-md:first:border-t-0 max-md:first:pt-0'>
      <div className='text-sm leading-5 max-md:break-words' data-due-to={hyphenate(group.due_to.display)}>
        <span className='font-semibold text-gray-600 mr-1'>Due to</span>
        <span className='text-gray-900'>{group.due_to.display}</span>
      </div>
      {!!checked.length && (
        <div
          className='flex flex-wrap gap-1 max-md:min-w-0 max-md:[&_button]:max-w-full max-md:[&_button]:whitespace-normal max-md:[&_button]:text-left'
          id={`follow-ups-checked-${group.key}`}
        >
          {checked.map((item) => (
            <SelectedChip
              key={item.id}
              item={item.checked_sign!}
              click_action='edit'
              onClick={() => onOpenDetails(item.checked_sign!)}
            />
          ))}
        </div>
      )}
      {!!to_check.length && (
        <CheckboxList
          id={`follow-ups-${group.key}`}
          items={to_check}
          onCheck={(item) => onCheck(asFollowUpSign(item.finding))}
        />
      )}
      {!!previously_absent.length && (
        <>
          <button
            type='button'
            id={`follow-ups-previously-absent-${group.key}`}
            aria-expanded={showing_previously_absent}
            className='self-start text-sm text-gray-500 underline hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded'
            onClick={() => setShowingPreviouslyAbsent(!showing_previously_absent)}
          >
            {previously_absent.length} negative {pluralize('finding', previously_absent.length)} previously recorded
          </button>
          {showing_previously_absent && (
            <CheckboxList
              id={`follow-ups-previously-absent-list-${group.key}`}
              items={previously_absent}
              onCheck={(item) => onCheck(asFollowUpSign(item.finding))}
            />
          )}
        </>
      )}
    </div>
  )
}

/*
  Follow ups grouped by what caused them, and the "None of the above" that answers every one still
  unanswered as absent. Used by the warning signs page's side panel and by the additional tasks
  page, which supply the groups and handle the answers.
*/
export function FollowUpGroups({ groups, checked_signs, disabled = false, onCheck, onOpenDetails }: {
  groups: FollowUpGroup[]
  checked_signs: CheckedWarningSign[]
  // While answers are being saved, so none is changed under a request already sent
  disabled?: boolean
  onCheck: OnToggle
  onOpenDetails(sign: CheckedWarningSign): void
}) {
  return (
    <>
      {groups.map((group) => (
        <FollowUpGroupSection
          key={group.key}
          group={group}
          checked_signs={checked_signs}
          disabled={disabled}
          onCheck={onCheck}
          onOpenDetails={onOpenDetails}
        />
      ))}
    </>
  )
}

export function NoneOfTheAboveButton({ onNoneOfTheAbove, disabled, className }: {
  onNoneOfTheAbove(): void
  disabled?: boolean
  className?: string
}) {
  return (
    <Button
      type='button'
      variant='secondary'
      size='sm'
      id='follow-ups-none-of-the-above'
      className={className}
      disabled={disabled}
      onClick={onNoneOfTheAbove}
    >
      None of the above
    </Button>
  )
}
