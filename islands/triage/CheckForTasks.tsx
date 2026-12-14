import { useSignal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'
import { assert } from 'std/assert/assert.ts'
import { EnteredFinding, FindingModalMetadata } from '../../types.ts'
import compactMap from '../../util/compactMap.ts'
import negate from '../../util/negate.ts'
import { ClinicalFindingPostBody } from '../../shared/clinical_finding_post.ts'
import { FindingModal } from '../finding/Modal.tsx'
import { RemoveFindingSymbol } from '../finding/RemoveFindingSymbol.tsx'
import { asEntered, asFindingModalMetadata } from '../finding/modal_metadata.ts'
import {
  asCheckedFollowUpSign,
  fetchNewFollowUpGroups,
  findCheckedFollowUp,
  FollowUpGroup,
  FollowUpRoutes,
  isUnanswered,
  knownTaskIds,
  noneOfTheAboveRequests,
  withNewFollowUpGroups,
} from '../WarningSigns/follow_ups.ts'
import { CheckedWarningSign, sameSign, ToggleableWarningSign } from '../WarningSigns/shared.ts'
import { savedRecordId } from '../WarningSigns/form_values.ts'
import { FollowUpGroups, NoneOfTheAboveButton } from '../FollowUps/FollowUpGroups.tsx'
import { showAlertMessage } from '../alert/AlertListener.tsx'
import { NoneOfTheAboveFindingsResponse } from '../../shared/none_of_the_above_findings_post.ts'
import { Spinner } from '../../components/library/Spinner.tsx'
import { withExistingRecords, withoutRecord } from './check_for_tasks.ts'

/*
  The additional tasks page's check_for tasks, shown and answered as the warning signs page's
  follow ups are: checking a finding opens the finding modal and records it at once through the
  clinical_finding route, "None of the above" records the rest as absent through the
  none_of_the_above_findings route. Nothing here is submitted with the page, which is held up
  while any finding is still unanswered.

  A Yes recorded here may raise new check_for tasks. Those appear when the page is next shown:
  assign_priority sends the health worker back here while any task is incomplete. The tasks the
  Nos of "None of the above" raise are fetched once the rules have run and shown at once.

  Without routes (the triage tutorial's mock page), answers are kept on the page and nothing
  is posted.
*/
export default function CheckForTasks({
  groups: initial_groups,
  routes,
}: {
  groups: FollowUpGroup[]
  routes:
    | null
    | FollowUpRoutes & {
      clinical_finding: string // .../open_encounter/clinical_finding
      none_of_the_above_findings: string // .../open_encounter/none_of_the_above_findings
    }
}) {
  const groups = useSignal(initial_groups)
  const checked_signs = useSignal<CheckedWarningSign[]>(
    initial_groups.flatMap((group) => compactMap(group.findings_to_check_for, asCheckedFollowUpSign)),
  )
  const none_of_the_above_saving = useSignal(false)
  const active_modal = useSignal<null | { metadata: FindingModalMetadata; sign: CheckedWarningSign; just_checked: boolean }>(null)
  const root = useRef<HTMLDivElement>(null)

  const unanswered = () => groups.value.some((group) => group.findings_to_check_for.some((finding) => isUnanswered(checked_signs.value, finding)))

  useEffect(() => {
    const form = root.current?.closest('form')
    if (!form) return
    function callback(event: SubmitEvent) {
      if (none_of_the_above_saving.value || !unanswered()) return
      event.preventDefault()
      event.stopPropagation()
      showAlertMessage({ message: 'Please answer each finding to check for before continuing', level: 'warning' })
    }
    form.addEventListener('submit', callback)
    return () => form.removeEventListener('submit', callback)
  })

  function onCheck(sign: ToggleableWarningSign) {
    if (none_of_the_above_saving.value) return
    const checked_sign: CheckedWarningSign = { ...sign, entered: sign.entered || asEntered(sign), saving: false }
    checked_signs.value = [...checked_signs.value, checked_sign]
    active_modal.value = { just_checked: true, sign: checked_sign, metadata: asFindingModalMetadata(sign) }
  }

  function onOpenDetails(sign: CheckedWarningSign) {
    if (none_of_the_above_saving.value) return
    active_modal.value = { just_checked: false, sign, metadata: asFindingModalMetadata(sign) }
  }

  // Closing the modal of a finding just checked, without saving it, leaves it unchecked
  function onClose() {
    const modal = active_modal.value
    active_modal.value = null
    if (modal?.just_checked && !savedRecordId(modal.sign)) {
      checked_signs.value = checked_signs.value.filter((sign) => !sameSign(sign, modal.sign))
    }
  }

  function markAsError(record_id: string) {
    if (!routes) return
    fetch(`${routes.clinical_finding}/${record_id}/mark_as_error`, { method: 'POST', headers: { accept: 'application/json' } })
      .then(async (response) => {
        if (!response.ok) throw new Error(`mark_as_error responded ${response.status}: ${await response.text()}`)
      })
      .catch((error) => {
        console.error(error)
        showAlertMessage({ message: 'Could not remove that finding, please try again', level: 'error' })
      })
  }

  function onSave(finding: EnteredFinding | typeof RemoveFindingSymbol) {
    const active_sign = active_modal.value!.sign
    active_modal.value = null
    const isActiveSign = (sign: CheckedWarningSign) => sameSign(sign, active_sign)

    if (finding === RemoveFindingSymbol) {
      checked_signs.value = checked_signs.value.filter(negate(isActiveSign))
      const record_id = savedRecordId(active_sign)
      if (record_id) {
        groups.value = withoutRecord(groups.value, record_id)
        markAsError(record_id)
      }
      return
    }

    // Reopening a saved finding and saving it as it was makes no new record
    if (savedRecordId(active_sign) && active_sign.entered.s_expression === finding.s_expression) return

    // A negative this finding overturns, or the positive being edited, is superseded
    const altered_record_id = active_sign.saving ? active_sign.saving.as_finding_id : active_sign.existing_record?.id
    const as_finding_id = crypto.randomUUID()
    const to_post: ClinicalFindingPostBody = { finding_id: as_finding_id, s_expression: finding.s_expression, altered_record_id }
    checked_signs.value = checked_signs.value.map((sign) => isActiveSign(sign) ? { ...sign, entered: finding, saving: { as_finding_id } } : sign)

    const saved = () => {
      checked_signs.value = checked_signs.value.map((sign) =>
        isActiveSign(sign) && sign.saving && sign.saving.as_finding_id === as_finding_id
          ? { ...sign, existing_record: { id: as_finding_id, existence: 'Yes' as const, augmented: finding }, saving: false }
          : sign
      )
      groups.value = withExistingRecords(groups.value, [
        { id: as_finding_id, s_expression: active_sign.clinical_finding_s_expression, existence: 'Yes' },
      ])
    }
    if (!routes) return saved()

    fetch(routes.clinical_finding, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(to_post),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`clinical_finding responded ${response.status}: ${await response.text()}`)
        const json = await response.json()
        assert(json.success)
        saved()
      })
      .catch((error) => {
        console.error(error)
        checked_signs.value = checked_signs.value.filter(negate(isActiveSign))
        showAlertMessage({ message: 'Could not save that finding, please try again', level: 'error' })
      })
  }

  /*
    One request per task with findings still unanswered, one after another so a finding two
    tasks check for is recorded once. Each response gives every finding the record answering
    it, the No just recorded or the record already there, so a request that fails part way
    leaves what was saved shown as saved. Without routes (the tutorial) each is shown as absent.

    Then the tasks the Nos raised are fetched and added, a Yes already recorded for one of their
    findings showing as checked. The Nos are saved by then, so failing to fetch only warns.
  */
  async function onNoneOfTheAbove() {
    if (none_of_the_above_saving.value) return
    if (!routes) {
      const unanswered_findings = groups.value.flatMap((group) => group.findings_to_check_for).filter((finding) => isUnanswered(checked_signs.value, finding))
      groups.value = withExistingRecords(
        groups.value,
        unanswered_findings.map(({ s_expression }) => ({ id: crypto.randomUUID(), s_expression, existence: 'No' as const })),
      )
      return
    }
    none_of_the_above_saving.value = true
    const known_task_ids = knownTaskIds(groups.value)
    try {
      for (const request of noneOfTheAboveRequests(groups.value, checked_signs.value)) {
        const response = await fetch(routes.none_of_the_above_findings, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(request),
        })
        if (!response.ok) throw new Error(`none_of_the_above_findings responded ${response.status}: ${await response.text()}`)
        const json: NoneOfTheAboveFindingsResponse = await response.json()
        assert(json.success)
        groups.value = withExistingRecords(groups.value, [
          ...json.records.map((record) => ({ ...record, existence: 'No' as const })),
          ...json.already_recorded,
        ])
      }
    } catch (error) {
      console.error(error)
      showAlertMessage({ message: 'Could not save those answers, please try again', level: 'error' })
      none_of_the_above_saving.value = false
      return
    }

    try {
      addGroups(await fetchNewFollowUpGroups(routes, known_task_ids))
    } catch (error) {
      console.error(error)
      showAlertMessage({ message: 'Could not check for further findings, please reload the page', level: 'warning' })
    } finally {
      none_of_the_above_saving.value = false
    }
  }

  function addGroups(new_groups: FollowUpGroup[]) {
    groups.value = withNewFollowUpGroups(groups.value, new_groups)
    const new_findings = groups.value.flatMap((group) => group.findings_to_check_for)
    checked_signs.value = [
      ...checked_signs.value,
      ...compactMap(new_findings, (finding) => !findCheckedFollowUp(checked_signs.value, finding) && asCheckedFollowUpSign(finding)),
    ]
  }

  if (!groups.value.length) return null

  return (
    <div id='check-for-tasks' className='task-group-card flex flex-col gap-4' ref={root}>
      <FollowUpGroups
        groups={groups.value}
        checked_signs={checked_signs.value}
        disabled={none_of_the_above_saving.value}
        onCheck={onCheck}
        onOpenDetails={onOpenDetails}
      />
      {(unanswered() || none_of_the_above_saving.value) && (
        <div className='flex justify-end items-center gap-2'>
          {none_of_the_above_saving.value && <Spinner className='text-indigo-700' aria-hidden='true' />}
          <NoneOfTheAboveButton onNoneOfTheAbove={onNoneOfTheAbove} disabled={none_of_the_above_saving.value} />
        </div>
      )}
      <FindingModal
        finding={active_modal.value && {
          metadata: active_modal.value.metadata,
          just_checked: active_modal.value.just_checked,
          entered: active_modal.value.sign.entered,
        }}
        onSave={onSave}
        onClose={onClose}
      />
    </div>
  )
}
