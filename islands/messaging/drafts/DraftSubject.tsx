import { useSignal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'
import PersonSearch from '../../PersonSearch.tsx'
import PriorityDropdown from './PriorityDropdown.tsx'
import PriorityBadge from '../../../components/PriorityBadge.tsx'
import { Person } from '../../../components/library/Person.tsx'
import { Button } from '../../../components/library/Button.tsx'
import { MessagePriority } from '../../../db.d.ts'
import { Priority } from '../../../shared/priorities.ts'
import { RenderedPatient } from '../../../types.ts'
import { SEARCH_DEBOUNCE_MILLISECONDS } from '../../../shared/message_targets.ts'
import cls from '../../../util/cls.ts'

export const SAVE_DRAFT_BUTTON_ID = 'message-draft-save'

// The patient drawer is rendered by the server, so changing the patient saves the draft and reloads the page.
// Called once the patient_id input has rendered.
function saveDraft() {
  const button = document.getElementById(SAVE_DRAFT_BUTTON_ID) as HTMLButtonElement | null
  button?.form?.requestSubmit(button)
}

function SubjectToggle({ about_patient, onChange }: {
  about_patient: boolean
  onChange(about_patient: boolean): void
}) {
  const options = [{ label: 'Patient', value: true }, { label: 'No patient', value: false }]
  return (
    <div role='radiogroup' aria-label='Subject' class='inline-flex shrink-0 rounded-md bg-gray-100 p-0.5'>
      {options.map(({ label, value }) => (
        <button
          key={label}
          type='button'
          role='radio'
          aria-checked={about_patient === value}
          onClick={() => onChange(value)}
          class={cls(
            'rounded px-3 py-1 text-sm',
            about_patient === value ? 'bg-white font-medium text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/**
 * Whether the message is about a patient. A patient's priority is read live from their open encounter;
 * a message about no patient has a priority chosen by the sender.
 */
export function DraftSubject({ patient, patient_priority, initial_priority }: {
  patient?: RenderedPatient
  patient_priority: Priority | null
  initial_priority: MessagePriority
}) {
  const about_patient = useSignal(!!patient)
  const patient_id = useSignal(patient?.id ?? null)
  const searching = useSignal(!patient)
  const search_ref = useRef<HTMLDivElement>(null)

  // Opens the list of patients as soon as the search appears
  useEffect(() => {
    if (about_patient.value && searching.value) search_ref.current?.querySelector('input')?.click()
  }, [about_patient.value, searching.value])

  function setAboutPatient(next: boolean) {
    about_patient.value = next
    // Without the patient's hidden input, saving removes the patient from the draft
    if (!next && patient) setTimeout(saveDraft)
  }

  return (
    <div>
      <div class='flex min-h-18 items-center justify-between gap-4 px-6 py-3 border-b border-gray-200'>
        <SubjectToggle about_patient={about_patient.value} onChange={setAboutPatient} />
        {about_patient.value
          ? (
            <span title="Live from the patient's open encounter">
              {patient ? <PriorityBadge priority={patient_priority} /> : <span class='text-sm text-gray-500'>Priority from the patient</span>}
            </span>
          )
          : <PriorityDropdown name='priority' initial_priority={initial_priority} />}
      </div>

      {about_patient.value && (
        <div class='flex items-center gap-2 px-6 pt-4'>
          <span class='text-sm text-gray-700 w-18 flex-shrink-0'>Patient</span>
          {patient_id.value && <input type='hidden' name='patient_id' value={patient_id.value} />}
          {searching.value || !patient
            ? (
              <div ref={search_ref} class='flex flex-1 items-center gap-2'>
                <div class='flex-1'>
                  <PersonSearch
                    aria_label='Patient'
                    search_route='/app/patients'
                    debounce_milliseconds={SEARCH_DEBOUNCE_MILLISECONDS}
                    placeholder='Search patients'
                    onSelect={(selected) => {
                      if (!selected?.id || selected.id === patient?.id) return
                      patient_id.value = selected.id
                      setTimeout(saveDraft)
                    }}
                  />
                </div>
                {patient && (
                  <Button type='button' variant='ghost' size='sm' onClick={() => searching.value = false}>
                    Cancel
                  </Button>
                )}
              </div>
            )
            : (
              <div class='flex min-h-12 flex-1 items-center justify-between gap-2 pl-3'>
                <Person person={{ ...patient, name: patient.name ?? 'Unnamed patient' }} />
                <Button type='button' variant='ghost' size='sm' onClick={() => searching.value = true}>
                  Change
                </Button>
              </div>
            )}
        </div>
      )}
    </div>
  )
}
