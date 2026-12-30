import { useSignal } from '@preact/signals'
import { CertaintyPill } from '../../components/consultation/CertaintyPill.tsx'
import { PillRadios } from '../form/inputs/pill_radios.tsx'
import { Button } from '../../components/library/Button.tsx'
import { CheckboxList } from '../../components/library/CheckboxList.tsx'
import { CancelSave } from '../../components/library/modals/CancelSave.tsx'
import { TabList } from '../../components/library/TabList.tsx'
import type { DiagnosisCertainty } from '../../db.d.ts'
import { CERTAINTIES, DiagnosisPostBody, EvidenceOptions } from '../../shared/consultation/diagnosis_form.ts'
import { SearchInput } from '../form/inputs/search.tsx'
import { StandardModal, StandardModalForm } from '../StandardModal.tsx'
import { SearchModal } from '../SearchModal.tsx'
import { useSave } from '../useSave.ts'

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

  function toggle({ id }: { id: string }) {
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
          <TabList label='Evidence' id_prefix='evidence-tab' tabs={EVIDENCE_TABS} selected={tab.value} onSelect={(key) => tab.value = key} />
        </div>
        <div role='tabpanel' aria-labelledby={`evidence-tab-${tab.value}`}>
          <CheckboxList
            columns={1}
            items={options.map(({ id, name, detail }) => ({ id, label: name, description: detail, checked: evidence_record_ids.value.includes(id) }))}
            onCheck={toggle}
            onUncheck={toggle}
          />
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
