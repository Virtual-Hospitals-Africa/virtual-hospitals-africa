import { useComputed, useSignal, useSignalEffect } from '@preact/signals'
import AsyncSearch from '../AsyncSearch.tsx'
import { showAlertMessage } from '../alert/AlertListener.tsx'
import { MedicationListItem } from '../MedicationListItem.tsx'
import { EnteredMedication, MedicationModal, MedicationToEnter, PatientConditions } from './Modal.tsx'
import { HiddenInput } from '../../components/library/HiddenInput.tsx'
import { PencilIcon, XMarkIcon } from '../../components/library/icons/heroicons/mini.tsx'
import { Label } from '../../components/library/Label.tsx'
import { MedicationRow } from '../../components/library/MedicationRow.tsx'
import type { MedicinalProductOfMedication, MedicinalProductSearchResult, RenderedPatientMedication } from '../../types.ts'
import { withoutImplied } from '../../shared/medication_options.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import cls from '../../util/cls.ts'
import compactMap from '../../util/compactMap.ts'

const search_route = '/app/snomed/medicinal-product'
const product_of_route = '/app/snomed/medicinal-product-of'

/*
  A medication in the list: one on record, as it is there or with what was entered to correct it, or
  one entered on this page with no record yet
*/
type ListedMedication =
  | { id: string; record: RenderedPatientMedication; entered: null }
  | { id: string; record: RenderedPatientMedication; entered: EnteredMedication }
  | { id: string; record: null; entered: EnteredMedication }

function SearchOption({ option, selected }: { option: MedicinalProductSearchResult; selected: boolean }) {
  return (
    <div className='flex flex-col'>
      <span className={cls('text-base', selected && 'font-bold')}>{option.name}</span>
      {option.brand && <span className='text-xs opacity-75'>{option.brand.detail}</span>}
    </div>
  )
}

const icon_button_class_name =
  'shrink-0 rounded-md p-0.5 text-gray-400 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50'

function ListedMedicationItem({ medication, organization_id, changeable, loading, onEdit, onRemove }: {
  medication: ListedMedication
  organization_id: string
  changeable: boolean
  // While what is needed to edit one is being fetched
  loading: boolean
  onEdit(): void
  onRemove(): void
}) {
  const { record, entered } = medication
  const { in_full, lines } = entered ? entered : record
  return (
    <div className={cls('flex w-full items-start justify-between gap-2', entered && 'added-medication px-1 py-0.5')}>
      {entered ? <MedicationRow in_full={in_full} lines={lines} /> : <MedicationListItem medication={record} organization_id={organization_id} />}
      {changeable && (
        <span className='flex shrink-0 gap-1'>
          <button type='button' aria-label={`Edit ${lines.title}`} className={icon_button_class_name} disabled={loading} onClick={onEdit}>
            <PencilIcon className='h-4 w-4' />
          </button>
          <button type='button' aria-label={`Remove ${lines.title}`} className={icon_button_class_name} disabled={loading} onClick={onRemove}>
            <XMarkIcon className='h-4 w-4' />
          </button>
        </span>
      )}
    </div>
  )
}

async function fetchProductOf({ taking_medication: { medication } }: RenderedPatientMedication): Promise<MedicinalProductOfMedication> {
  const { snomed_concept: { name, category }, medication_id } = medication
  const search_params = new URLSearchParams({ name, category, ...(medication_id ? { medication_id } : {}) })
  const response = await fetch(`${product_of_route}?${search_params}`, { headers: { accept: 'application/json' } })
  if (!response.ok) throw new Error(`${product_of_route} responded ${response.status}: ${await response.text()}`)
  return response.json()
}

// Whether what was entered would be recorded just as the record already is
function isAsRecorded({ taking, details }: EnteredMedication, record: RenderedPatientMedication): boolean {
  return inverseSExpression(withoutImplied(taking, details)) === record.s_expression
}

/*
  The medications a patient says they are taking. Searching picks a medication (a medicinal
  product, or one of its brands), opening a modal for its details; adding it lists it below the
  search, above those recorded before. Those of this encounter can be edited, in the same modal, or
  removed. Those of earlier encounters are only listed.

  Only what changed is submitted:
    - taking_medications, a JSON array of each added or edited: its (taking_medication ...)
      s-expression (see shared/s_expression_schemas.ts), with the record of the condition it is taken
      for, when that was on record before, and the record it replaces, when it was edited
    - removed_medication_ids, a JSON array of the records of those removed
*/
export function MedicationsSelfReported({ existing_medications, organization_id, patient_encounter_id, ...patient_conditions }: PatientConditions & {
  existing_medications: RenderedPatientMedication[]
  organization_id: string
  // Null outside an encounter (the tutorial)
  patient_encounter_id: string | null
}) {
  const selection = useSignal<MedicinalProductSearchResult[]>([])
  const to_enter = useSignal<MedicationToEnter | null>(null)
  const modal_open = useSignal(false)
  // The medication in the modal, null when it is being added
  const editing_id = useSignal<string | null>(null)
  const loading = useSignal(false)
  const medications = useSignal<ListedMedication[]>(existing_medications.map((record) => ({ id: record.id, record, entered: null })))
  const removed_medication_ids = useSignal<string[]>([])

  function openModal(id: string | null, { product, before }: Omit<MedicationToEnter, 'key'>) {
    editing_id.value = id
    to_enter.value = { key: crypto.randomUUID(), product, before }
    modal_open.value = true
  }

  // What is selected is not a medication until its details are entered, so it is taken straight back out and opened in the modal
  useSignalEffect(() => {
    const [selected] = selection.value
    if (!selected) return
    selection.value = []
    openModal(null, { product: selected, before: null })
  })

  async function edit(medication: ListedMedication) {
    const { id, record, entered } = medication
    if (entered) {
      const { product, details, taking, taken_for_record_id } = entered
      return openModal(id, { product, before: { taking, taken_for_record_id, details } })
    }
    loading.value = true
    try {
      const { product, details } = await fetchProductOf(record)
      // Another may have been picked from the search meanwhile
      if (modal_open.value) return
      openModal(id, { product, before: { taking: record.taking_medication, taken_for_record_id: record.taken_for_record_id, details } })
    } catch (error) {
      console.error(error)
      showAlertMessage({ message: `Could not open ${record.lines.title}, please try again`, level: 'error' })
    } finally {
      loading.value = false
    }
  }

  function remove({ id, record }: ListedMedication) {
    medications.value = medications.value.filter((medication) => medication.id !== id)
    if (record) removed_medication_ids.value = [...removed_medication_ids.value, record.id]
  }

  function onEntered(entered: EnteredMedication) {
    if (!editing_id.value) {
      const without_record = medications.value.filter(({ record }) => !record)
      const on_record = medications.value.filter(({ record }) => record)
      medications.value = [...without_record, { id: crypto.randomUUID(), record: null, entered }, ...on_record]
      return
    }
    medications.value = medications.value.map((medication): ListedMedication => {
      if (medication.id !== editing_id.value) return medication
      const { id, record } = medication
      if (!record) return { id, record, entered }
      return { id, record, entered: isAsRecorded(entered, record) ? null : entered }
    })
  }

  const taking_medications = useComputed(() =>
    compactMap(medications.value, ({ record, entered }) =>
      entered && {
        s_expression: inverseSExpression(entered.taking),
        ...(entered.taken_for_record_id ? { taken_for_record_id: entered.taken_for_record_id } : {}),
        ...(record ? { replaces_record_id: record.id } : {}),
      })
  )

  return (
    <div id='medications-self-reported'>
      <Label label='Medications'>
        <AsyncSearch<MedicinalProductSearchResult>
          multi
          skip_blank_search
          search_route={search_route}
          placeholder='Search medications'
          signal={selection}
          Option={SearchOption}
        />
      </Label>
      {taking_medications.value.length > 0 && <HiddenInput name='taking_medications' value={taking_medications.value} />}
      {removed_medication_ids.value.length > 0 && <HiddenInput name='removed_medication_ids' value={removed_medication_ids.value} />}
      <MedicationModal open={modal_open} to_enter={to_enter} patient_conditions={patient_conditions} onEntered={onEntered} />
      {medications.value.length > 0 && (
        <div class='pt-2 flex flex-col gap-1'>
          {medications.value.map((medication) => (
            <ListedMedicationItem
              key={medication.id}
              medication={medication}
              organization_id={organization_id}
              changeable={!medication.record || medication.record.patient_encounter_id === patient_encounter_id}
              loading={loading.value}
              onEdit={() => edit(medication)}
              onRemove={() => remove(medication)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
