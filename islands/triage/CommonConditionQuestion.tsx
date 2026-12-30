import { ComponentChild } from 'preact'
import { type Signal, useComputed, useSignal } from '@preact/signals'
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react'
import { YesNoQuestion } from '../form/inputs/yes_no.tsx'
import { Button } from '../../components/library/Button.tsx'
import { LocalTime } from '../LocalTime.tsx'
import { ModalCloseButton } from '../StandardModal.tsx'
import { showAlertMessage } from '../alert/AlertListener.tsx'
import type { ActiveConditionRecord, CommonConditionAnswers, CommonConditionKey, Existence, Maybe } from '../../types.ts'

/*
  One brief history condition. A No to a condition an earlier encounter recorded present says it
  has resolved, so before taking it the nurse goes through every record keeping it active, marking
  each resolved in turn: each posts to findings/[id]/resolved at once. Only when all are resolved
  does the answer become No; until then, or on closing, it stays as it was, with the records already
  resolved staying so. Any other answer is just the radio's value, sent with the page.
*/
export function CommonConditionQuestion({
  condition_key,
  answers,
  label,
  required,
  most_recent_finding,
  earlier_active_records = [],
  findings_route,
  stack_on_mobile,
}: {
  condition_key: CommonConditionKey
  // The answers to every common condition, of which this question gives one
  answers: Signal<CommonConditionAnswers>
  label: string
  required: boolean
  most_recent_finding?: ComponentChild
  stack_on_mobile?: boolean
  // The records from earlier encounters keeping the condition active, most recent first
  earlier_active_records?: ActiveConditionRecord[]
  // Where to post a record's resolution; absent outside an encounter (the tutorial)
  findings_route?: Maybe<string>
}) {
  const name = `common_conditions.${condition_key}.existence`
  // Computed so that answering one question doesn't render the others
  const value = useComputed(() => answers.value[condition_key])
  const answer = (existence: Existence | null) => answers.value = { ...answers.value, [condition_key]: existence }
  const confirming = useSignal(false)
  const saving_record_id = useSignal<string | null>(null)
  const resolved_record_ids = useSignal<string[]>([])
  // Remounts the radios, so one clicked while confirming shows the answer as it still is
  const radios_key = useSignal(0)

  const unresolved = () => earlier_active_records.filter((record) => !resolved_record_ids.value.includes(record.id))

  function onChange(existence: Existence | null) {
    if (existence === 'No' && findings_route && unresolved().length) {
      confirming.value = true
      radios_key.value++
      return
    }
    answer(existence)
  }

  function close() {
    if (saving_record_id.value) return
    confirming.value = false
  }

  async function resolve(record: ActiveConditionRecord) {
    if (!findings_route) return
    saving_record_id.value = record.id
    try {
      const response = await fetch(`${findings_route}/${record.id}/resolved`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ s_expression: record.s_expression }),
      })
      if (!response.ok) throw new Error(`resolved responded ${response.status}: ${await response.text()}`)
      resolved_record_ids.value = [...resolved_record_ids.value, record.id]
      if (!unresolved().length) {
        answer('No')
        radios_key.value++
        confirming.value = false
      }
    } catch (error) {
      console.error(error)
      showAlertMessage({ message: `Could not mark ${record.displays.full} resolved, please try again`, level: 'error' })
    } finally {
      saving_record_id.value = null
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
      <Dialog open={confirming.value} onClose={() => {}} className='relative z-50'>
        <div className='fixed inset-0 bg-gray-500/75' aria-hidden='true' />
        <div className='fixed inset-0 z-10 flex items-center justify-center p-4'>
          <DialogPanel className='relative w-full max-w-lg rounded-lg bg-white p-6 shadow-xl' data-resolve-condition={name}>
            <ModalCloseButton onClose={close} />
            <DialogTitle className='pr-8 text-base font-semibold text-gray-900'>Has {label} resolved?</DialogTitle>
            <p className='mt-2 text-sm text-gray-600'>
              It was recorded at an earlier visit. Mark each of these resolved to answer No:
            </p>
            <ul className='mt-3 flex flex-col gap-2 text-sm text-gray-900'>
              {earlier_active_records.map((record) => {
                const is_resolved = resolved_record_ids.value.includes(record.id)
                return (
                  <li key={record.id} className='flex flex-row items-center justify-between gap-3' data-resolve-record={record.id}>
                    <span>
                      {record.displays.full}{' '}
                      <span className='text-gray-500'>
                        <LocalTime timestamp={record.created_at} expected_time_range='past' preceding_past_participle='recorded' />
                      </span>
                    </span>
                    {is_resolved ? <span className='shrink-0 text-gray-500'>Resolved</span> : (
                      <Button
                        type='button'
                        variant='primary'
                        size='sm'
                        className='shrink-0'
                        disabled={!!saving_record_id.value}
                        onClick={() => resolve(record)}
                      >
                        Mark resolved
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
            <div className='mt-5 flex flex-row-reverse'>
              <Button type='button' variant='tertiary' size='sm' disabled={!!saving_record_id.value} onClick={close}>
                Close
              </Button>
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </>
  )
}
