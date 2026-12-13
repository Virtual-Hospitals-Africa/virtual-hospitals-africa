import { ComponentChild } from 'preact'
import { useSignal } from '@preact/signals'
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react'
import { YesNoQuestion } from '../form/inputs/yes_no.tsx'
import { Button } from '../../components/library/Button.tsx'
import { LocalTime } from '../LocalTime.tsx'
import { showAlertMessage } from '../alert/AlertListener.tsx'
import type { ActiveConditionRecord, Existence, Maybe } from '../../types.ts'

/*
  One brief history condition. A No to a condition an earlier encounter recorded present says it
  has resolved, so before taking it the nurse confirms, seeing every record that would be resolved.
  Confirming posts to findings/[id]/resolved at once; cancelling leaves the answer as it was. Any
  other answer is just the radio's value, sent with the page.
*/
export function CommonConditionQuestion({
  name,
  label,
  required,
  value: initial_value,
  most_recent_finding,
  earlier_active_records = [],
  resolve,
  stack_on_mobile,
}: {
  name: string
  label: string
  required: boolean
  value?: Maybe<Existence>
  most_recent_finding?: ComponentChild
  stack_on_mobile?: boolean
  // The records from earlier encounters keeping the condition active, most recent first
  earlier_active_records?: ActiveConditionRecord[]
  // Where and what to post when the nurse confirms it has resolved; absent outside an encounter (the tutorial)
  resolve?: { findings_route: string; s_expression: string } | null
}) {
  const value = useSignal(initial_value)
  const confirming = useSignal(false)
  const saving = useSignal(false)
  const resolved = useSignal(false)
  // Remounts the radios, so one clicked while confirming shows the answer as it still is
  const radios_key = useSignal(0)

  const needs_confirming = !!resolve && earlier_active_records.length > 0

  function onChange(existence: Existence | null) {
    if (existence === 'No' && needs_confirming && !resolved.value) {
      confirming.value = true
      radios_key.value++
      return
    }
    value.value = existence
  }

  function cancel() {
    if (saving.value) return
    confirming.value = false
  }

  async function confirmResolved() {
    if (!resolve) return
    saving.value = true
    try {
      const response = await fetch(`${resolve.findings_route}/${earlier_active_records[0].id}/resolved`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ s_expression: resolve.s_expression }),
      })
      if (!response.ok) throw new Error(`resolved responded ${response.status}: ${await response.text()}`)
      resolved.value = true
      value.value = 'No'
      radios_key.value++
      confirming.value = false
    } catch (error) {
      console.error(error)
      showAlertMessage({ message: `Could not mark ${label} resolved, please try again`, level: 'error' })
    } finally {
      saving.value = false
    }
  }

  return (
    <>
      <YesNoQuestion
        key={radios_key.value}
        name={name}
        label={label}
        required={required}
        value={value.value}
        onChange={onChange}
        most_recent_finding={most_recent_finding}
        stack_on_mobile={stack_on_mobile}
      />
      <Dialog open={confirming.value} onClose={cancel} className='relative z-50'>
        <div className='fixed inset-0 bg-gray-500/75' aria-hidden='true' />
        <div className='fixed inset-0 z-10 flex items-center justify-center p-4'>
          <DialogPanel className='w-full max-w-lg rounded-lg bg-white p-6 shadow-xl' data-resolve-condition={name}>
            <DialogTitle className='text-base font-semibold text-gray-900'>Has {label} resolved?</DialogTitle>
            <p className='mt-2 text-sm text-gray-600'>
              It was recorded at an earlier visit. Answering No marks these resolved:
            </p>
            <ul className='mt-3 flex flex-col gap-1 text-sm text-gray-900'>
              {earlier_active_records.map((record) => (
                <li key={record.id}>
                  {record.displays.full}{' '}
                  <span className='text-gray-500'>
                    <LocalTime timestamp={record.created_at} expected_time_range='past' preceding_past_participle='recorded' />
                  </span>
                </li>
              ))}
            </ul>
            <div className='mt-5 flex flex-row-reverse gap-3'>
              <Button type='button' variant='primary' size='sm' disabled={saving.value} onClick={confirmResolved}>
                Yes, it has resolved
              </Button>
              <Button type='button' variant='tertiary' size='sm' disabled={saving.value} onClick={cancel}>
                Cancel
              </Button>
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </>
  )
}
