import { useComputed, useSignal, useSignalEffect } from '@preact/signals'
import AsyncSearch from '../AsyncSearch.tsx'
import { MedicationListItem } from '../MedicationListItem.tsx'
import { MedicationModal, PatientConditions } from './Modal.tsx'
import { MedicationPill } from './Pill.tsx'
import type { EnteredMedication, PickedMedication } from './shared.ts'
import { HiddenInput } from '../../components/library/HiddenInput.tsx'
import { Label } from '../../components/library/Label.tsx'
import type { MedicinalProductSearchResult, RenderedPatientMedication } from '../../types.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { medicationDisplay } from '../../shared/medications.ts'
import cls from '../../util/cls.ts'

const search_route = '/app/snomed/medicinal-product'

/*
  A medication in the search box. Straight from the search it is only picked: what the health
  worker enters in the modal makes it one.
*/
type AddedMedication = EnteredMedication & {
  id: string
  name: string
}

type SearchItem = AddedMedication | MedicinalProductSearchResult

function isAdded(item: SearchItem): item is AddedMedication {
  return 'taking' in item
}

function asPicked(option: MedicinalProductSearchResult): PickedMedication {
  const brand = option.type === 'brand' ? option.brand : null
  return {
    name: option.name,
    description: brand && brand.detail,
    strength_stated: !!brand?.strength_stated,
    medicinal_product_name: option.snomed_concept.name,
    medication_id: brand && brand.medication_id,
  }
}

function SelectedMedication({ item }: { item: SearchItem }) {
  // Only added medications stay selected: a pick is taken straight back out and opened in the modal
  return isAdded(item) ? <MedicationPill medication={item} /> : <span>{item.name}</span>
}

function SearchOption({ option, selected }: { option: SearchItem; selected: boolean }) {
  if (isAdded(option)) return <span>{option.name}</span>
  return (
    <div className='flex flex-col'>
      <span className={cls('text-base', selected && 'font-bold')}>{option.name}</span>
      {option.type === 'brand' && <span className='text-xs opacity-75'>{option.brand.detail}</span>}
    </div>
  )
}

/*
  The medications a patient says they are taking. Searching picks a medication (a medicinal
  product, or one of its brands), opening a modal for its details; adding it makes it a pill in
  the search box, where more can be searched for.

  Submitted as taking_medications, a JSON array of each (taking_medication ...) s-expression (see
  shared/s_expression_schemas.ts) with the record of the condition it is taken for, when that was
  on record before. Medications recorded before are listed, not resubmitted.
*/
export function MedicationsSelfReported({ existing_medications, organization_id, ...patient_conditions }: PatientConditions & {
  existing_medications: RenderedPatientMedication[]
  organization_id: string
}) {
  const items = useSignal<SearchItem[]>([])
  const picked = useSignal<PickedMedication | null>(null)
  const modal_open = useSignal(false)

  // The search adds what is selected straight to its pills. A selection is not a medication
  // until its details are entered, so it is taken back out and opened in the modal.
  useSignalEffect(() => {
    const selection = items.value.find((item) => !isAdded(item))
    if (!selection || isAdded(selection)) return
    items.value = items.value.filter(isAdded)
    picked.value = asPicked(selection)
    modal_open.value = true
  })

  const taking_medications = useComputed(() =>
    items.value.filter(isAdded).map(({ taking, taken_for_record_id }) => ({
      s_expression: inverseSExpression(taking),
      ...(taken_for_record_id ? { taken_for_record_id } : {}),
    }))
  )

  const placeholder = existing_medications.length ? 'No new medications selected' : 'No medications selected'

  return (
    <div id='medications-self-reported'>
      <Label label='Medications'>
        <AsyncSearch<SearchItem>
          multi
          skip_blank_search
          search_route={search_route}
          placeholder={placeholder}
          signal={items}
          SelectedContent={SelectedMedication}
          Option={SearchOption}
        />
      </Label>
      {taking_medications.value.length > 0 && <HiddenInput name='taking_medications' value={taking_medications.value} />}
      <MedicationModal
        open={modal_open}
        picked={picked}
        patient_conditions={patient_conditions}
        onAdd={(entered) => {
          items.value = [
            ...items.value,
            { ...entered, id: crypto.randomUUID(), name: medicationDisplay(entered.taking).short },
          ]
        }}
      />
      {existing_medications.length > 0 && (
        <div class='pt-2 flex flex-col gap-1'>
          {existing_medications.map((medication) => <MedicationListItem key={medication.id} medication={medication} organization_id={organization_id} />)}
        </div>
      )}
    </div>
  )
}
