import { useSignal } from '@preact/signals'
import { CertaintyPill } from '../../components/consultation/CertaintyPill.tsx'
import { PillRadios } from '../../components/consultation/PillRadios.tsx'
import { Button } from '../../components/library/Button.tsx'
import { CancelSave } from '../../components/library/modals/CancelSave.tsx'
import type { DiagnosisCertainty } from '../../db.d.ts'
import { CERTAINTIES, DiagnosisPostBody, EvidenceOption, EvidenceOptions } from '../../shared/consultation/diagnosis_form.ts'
import cls from '../../util/cls.ts'
import { SearchInput } from '../form/inputs/search.tsx'
import { StandardModal, StandardModalForm } from '../StandardModal.tsx'
import { SearchModal } from './SearchModal.tsx'
import { useSave } from './useSave.ts'

export type DiagnosisToEnter = {
  snomed_concept_id: string
  name: string
  certainty: DiagnosisCertainty | null
  evidence_record_ids: string[]
  // Absent when the health worker has not made this diagnosis themself, so has nothing to remove
  remove_route?: string
}

type AddDiagnosisProps = {
  search_route: string
  diagnoses_route: string
  save_route: string
  patient_first_name: string
  evidence_options: EvidenceOptions
  // The diagnoses as they stand, which adding one of the same concept changes
  diagnosed: DiagnosisToEnter[]
  editing: DiagnosisToEnter | null
}

const EVIDENCE_TABS = [
  { key: 'this_visit' as const, label: 'This visit' },
  { key: 'history' as const, label: 'History' },
]

function EvidenceCheckbox({ id, name, detail, checked, onToggle }: EvidenceOption & { checked: boolean; onToggle(): void }) {
  return (
    <label className='evidence-option flex cursor-pointer items-start gap-3 px-1 py-2.5'>
      <input
        type='checkbox'
        value={id}
        checked={checked}
        onInput={onToggle}
        className='size-5 shrink-0 rounded border-gray-500 text-indigo-700 focus:ring-indigo-700'
      />
      <span className='flex flex-col gap-0.5'>
        <span className='text-sm font-medium leading-5 text-gray-600'>{name}</span>
        {detail && <span className='text-xs text-gray-500'>{detail}</span>}
      </span>
    </label>
  )
}

function DiagnosisModalContents({ diagnosis, evidence_options, patient_first_name, onSave, onCancel, onRemove }: {
  diagnosis: DiagnosisToEnter
  evidence_options: EvidenceOptions
  patient_first_name: string
  onSave(body: DiagnosisPostBody): void
  onCancel(): void
  onRemove(remove_route: string): void
}) {
  const { remove_route } = diagnosis
  const certainty = useSignal(diagnosis.certainty)
  const evidence_record_ids = useSignal(diagnosis.evidence_record_ids)
  const tab = useSignal<keyof EvidenceOptions>('this_visit')
  const history_search = useSignal('')

  const query = history_search.value.trim().toLowerCase()
  const options = tab.value === 'history' ? evidence_options.history.filter(({ name }) => name.toLowerCase().includes(query)) : evidence_options.this_visit

  function toggle(id: string) {
    const without = evidence_record_ids.value.filter((record_id) => record_id !== id)
    const was_checked = without.length < evidence_record_ids.value.length
    evidence_record_ids.value = was_checked ? without : [...without, id]
  }

  return (
    <StandardModalForm
      id='diagnosis-form'
      title={diagnosis.name}
      onSubmit={() => {
        if (!certainty.value) return
        onSave({
          snomed_concept_id: diagnosis.snomed_concept_id,
          certainty: certainty.value,
          evidence_record_ids: evidence_record_ids.value,
        })
      }}
      above_footer={
        <SearchInput
          name={null}
          value={history_search.value}
          placeholder={`Search ${patient_first_name}'s history`}
          onInput={(event) => {
            history_search.value = event.currentTarget.value
            if (history_search.value) tab.value = 'history'
          }}
        />
      }
      footer={remove_route
        ? <CancelSave save_id='diagnosis-modal-save' onRemove={() => onRemove(remove_route)} removing={`your diagnosis of ${diagnosis.name}`} />
        : <CancelSave save_id='diagnosis-modal-save' onCancel={onCancel} />}
    >
      <PillRadios
        legend='Certainty'
        name='certainty'
        options={CERTAINTIES}
        value={certainty.value}
        onSelect={(option) => certainty.value = option}
        renderPill={(option) => <CertaintyPill certainty={option} />}
      />
      <section className='flex min-h-64 flex-col gap-2'>
        <div className='flex items-center justify-between'>
          <h3 className='text-sm font-semibold leading-5 text-gray-900'>Evidence</h3>
          <div role='tablist' aria-label='Evidence' className='flex'>
            {EVIDENCE_TABS.map(({ key, label }) => (
              <button
                key={key}
                type='button'
                role='tab'
                id={`evidence-tab-${key}`}
                aria-selected={tab.value === key}
                onClick={() => tab.value = key}
                className={cls(
                  'border-b-2 px-3 py-2 text-sm font-medium leading-5',
                  tab.value === key ? 'border-indigo-700 text-gray-800' : 'border-transparent text-gray-400',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div role='tabpanel' aria-labelledby={`evidence-tab-${tab.value}`}>
          {options.map((option) => (
            <EvidenceCheckbox
              key={option.id}
              {...option}
              checked={evidence_record_ids.value.includes(option.id)}
              onToggle={() => toggle(option.id)}
            />
          ))}
          {!options.length && <p className='px-1 py-2.5 text-sm text-gray-500'>Nothing recorded</p>}
        </div>
      </section>
    </StandardModalForm>
  )
}

export default function AddDiagnosis(
  { search_route, diagnoses_route, save_route, patient_first_name, evidence_options, diagnosed, editing }: AddDiagnosisProps,
) {
  const searching = useSignal(false)
  const diagnosis = useSignal(editing)
  const save = useSave({
    then_visit: diagnoses_route,
    onFailure() {
      diagnosis.value = null
    },
  })

  return (
    <>
      <Button id='add-diagnosis' type='button' size='sm' className='px-4!' onClick={() => searching.value = true}>+ Add</Button>
      <SearchModal<{ id: string; name: string; category: string }>
        open={searching.value}
        title='Add diagnosis'
        placeholder='Search diagnoses'
        search_route={search_route}
        onClose={() => searching.value = false}
        onSelect={({ id, name }) => {
          searching.value = false
          diagnosis.value = diagnosed.find(({ snomed_concept_id }) => snomed_concept_id === id) ??
            { snomed_concept_id: id, name, certainty: null, evidence_record_ids: [] }
        }}
      />
      <StandardModal open={!!diagnosis.value} onClose={() => diagnosis.value = null}>
        {diagnosis.value && (
          <DiagnosisModalContents
            diagnosis={diagnosis.value}
            evidence_options={evidence_options}
            patient_first_name={patient_first_name}
            onSave={(body) => save(save_route, body)}
            onCancel={() => diagnosis.value = null}
            onRemove={(remove_route) => save(remove_route, {})}
          />
        )}
      </StandardModal>
    </>
  )
}
