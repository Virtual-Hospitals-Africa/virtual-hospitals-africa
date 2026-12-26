import { Signal, useComputed, useSignal } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import { StandardModal, StandardModalForm } from '../StandardModal.tsx'
import { AddSchedule, ScheduleFields, useSchedules } from './Schedule.tsx'
import { EnteredMedication, PickedMedication, useOptions } from './shared.ts'
import { Button } from '../../components/library/Button.tsx'
import FormGrid from '../../components/library/FormGrid.tsx'
import { PlusIcon } from '../../components/library/icons/heroicons/mini.tsx'
import { Select } from '../form/inputs/select.tsx'
import { TextInput } from '../form/inputs/text.tsx'
import { TextArea } from '../form/inputs/textarea.tsx'
import type { SelectedCondition } from '../triage/AdditionalChronicConditionsMultiSelect.tsx'
import type { CommonConditionAnswers, CommonConditionKey, MedicinalProductBrand } from '../../types.ts'
import type { Lang, SnomedConcept } from '../../shared/s_expression_schemas.ts'
import { brandsMatching, medicationChoices, mostSpecificMedication, optionsOfBrand, strengthDisplay, strengthsKey } from '../../shared/medication_options.ts'
import { COMMON_CONDITIONS } from '../../shared/brief_history.ts'
import cls from '../../util/cls.ts'

const brands_route = '/app/snomed/medicinal-product-brands'

/*
  The brands a medicinal product is sold as, fetched once per product for as long as the page
  lives. A medication can be recorded without its brand, so when they can't be fetched there are
  just none to choose from, and the failure is not cached.
*/
const brands_by_product = new Map<string, Promise<MedicinalProductBrand[]>>()

function fetchBrands(medicinal_product_name: string): Promise<MedicinalProductBrand[]> {
  const cached = brands_by_product.get(medicinal_product_name)
  if (cached) return cached
  const fetching = fetch(`${brands_route}?${new URLSearchParams({ name: medicinal_product_name })}`, {
    headers: { accept: 'application/json' },
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(`${brands_route} responded ${response.status}: ${await response.text()}`)
      const { brands } = await response.json()
      return brands
    })
    .catch((error) => {
      console.error(error)
      brands_by_product.delete(medicinal_product_name)
      return []
    })
  brands_by_product.set(medicinal_product_name, fetching)
  return fetching
}

// The brands to choose from: none when one was already picked in the search
function useBrands({ medicinal_product_name, medication_id }: PickedMedication): Signal<MedicinalProductBrand[]> {
  const brands = useSignal<MedicinalProductBrand[]>([])
  useEffect(() => {
    let current = true
    brands.value = []
    if (!medication_id) {
      fetchBrands(medicinal_product_name).then((fetched) => {
        if (current) brands.value = fetched
      })
    }
    return () => {
      current = false
    }
  }, [medicinal_product_name, medication_id])
  return brands
}

/*
  A condition the patient has, which a medication may be taken for. A medication can only be
  for a condition on record, so these are the conditions the brief history page is recording:
  the common conditions answered Yes, and the additional chronic conditions, whether recorded
  before or selected just now. One recorded before comes with its record, which the medication is
  said to be taken for. One answered just now has none yet, and is found by its concept once it is
  recorded.
*/
type TakenForOption = SnomedConcept & { label: string; record_id: string | null }

// A condition already on record
type ExistingCondition = SnomedConcept & { record_id: string }

export type PatientConditions = {
  common_condition_answers: Signal<CommonConditionAnswers>
  // The record of each common condition whose most recent answer is Yes
  common_condition_record_ids: Partial<Record<CommonConditionKey, string>>
  // The additional chronic conditions selected just now
  selected_conditions: Signal<SelectedCondition[]>
  // The additional chronic conditions already on record
  existing_conditions: ExistingCondition[]
}

function takenForOptions(
  { common_condition_answers, common_condition_record_ids, selected_conditions, existing_conditions }: PatientConditions,
): TakenForOption[] {
  const common: TakenForOption[] = COMMON_CONDITIONS
    .filter((condition) => common_condition_answers.value[condition.key] === 'Yes')
    .map((condition) => ({
      name: condition.name,
      category: condition.category,
      label: condition.label,
      record_id: common_condition_record_ids[condition.key] ?? null,
    }))

  const additional = [
    ...existing_conditions,
    ...selected_conditions.value.map((condition) => ({ ...condition, record_id: null })),
  ].map(({ name, category, record_id }) => ({ name, category, label: name, record_id }))

  const seen = new Set<string>()
  return [...common, ...additional].filter(({ name, category }) => {
    const key = `${category}:${name}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/*
  A detail of the medication. With only one choice it is implied, so shown rather than asked, in an
  input of the same size so that nothing moves as the choices narrow.
*/
function MedicationDetail({ label, className, choices, chosen, onChoose }: {
  label: string
  className?: string
  choices: { value: string; display: string }[]
  chosen: string | null
  onChoose(value: string | null): void
}) {
  const [implied, ...others] = choices
  if (implied && !others.length) {
    return <TextInput name={null} label={label} className={className} value={implied.display} inputClassName='truncate' readonly />
  }
  return (
    <Select
      name={null}
      label={label}
      className={className}
      disabled={!choices.length}
      onChange={(event) => onChoose(event.currentTarget.value || null)}
    >
      <option value=''>Select {label.toLowerCase()}</option>
      {choices.map(({ value, display }) => <option key={value} value={value} selected={chosen === value}>{display}</option>)}
    </Select>
  )
}

function asChoice({ name }: SnomedConcept) {
  return { value: name, display: name }
}

/*
  The details of a picked medication. A detail the medicinal product leaves no choice about
  (its only form, say) is shown, not asked. Everything asked is optional. The medication is
  recorded as the most specific concept what is chosen pins down, see mostSpecificMedication.
*/
function MedicationModalContents({ picked, patient_conditions, onAdd, onCancel }: {
  picked: PickedMedication
  patient_conditions: PatientConditions
  onAdd(entered: EnteredMedication): void
  onCancel(): void
}) {
  const all_options = useOptions(picked.medicinal_product_name, picked.medication_id)
  const brands = useBrands(picked)
  // The medication_id of the brand chosen here, rather than picked in the search
  const brand_id = useSignal<string | null>(null)
  const form = useSignal<string | null>(null)
  const strength = useSignal<string | null>(null)
  const route = useSignal<string | null>(null)
  const taken_for = useSignal('')
  const notes = useSignal('')

  const conditions = useComputed(() => takenForOptions(patient_conditions))

  // A brand comes in one form and strength, so choosing one implies them
  const brand = useComputed(() => brands.value.find(({ medication_id }) => medication_id === brand_id.value) ?? null)
  const options = useComputed(() => all_options.value && optionsOfBrand(all_options.value, brand.value))

  const chosen = useComputed(() => ({ form: form.value, strength: strength.value, route: route.value }))
  // Most brands state their strength, so it isn't asked, and one chosen before the brand no longer applies
  const strength_stated = useComputed(() => (brand.value ?? picked).strength_stated)
  const choices = useComputed(() => medicationChoices(options.value ?? [], strength_stated.value ? { ...chosen.value, strength: null } : chosen.value))

  // Narrowed by the form, route and strength chosen, but not by the brand, so that another can be chosen instead
  const brands_offered = useComputed(() => {
    const without_brand = medicationChoices(all_options.value ?? [], chosen.value)
    return brandsMatching(brands.value, all_options.value ?? [], {
      form: without_brand.form,
      route: without_brand.route,
      strengths: without_brand.strength,
    })
  })

  // Until the options are fetched, or if they can't be, there is no saying what it is dosed in
  const dosage_units = useComputed(() => options.value && choices.value.dosage_units)
  const { schedule_entries, schedules } = useSchedules(dosage_units)

  // A condition since answered No or removed is no longer one the medication can be taken for
  const taken_for_condition = useComputed(() => conditions.value.find((condition) => condition.name === taken_for.value))

  const taking = useComputed((): Lang['taking_medication'] => {
    const condition = taken_for_condition.value
    return {
      atom: 'taking_medication',
      medication: mostSpecificMedication(options.value ?? [], {
        medicinal_product_name: picked.medicinal_product_name,
        medication_id: picked.medication_id ?? brand.value?.medication_id ?? null,
        form: choices.value.form,
        route: choices.value.route,
        strengths: choices.value.strength,
      }),
      taken_for: condition
        ? {
          atom: 'condition',
          snomed_concept: { atom: 'snomed_concept', name: condition.name, category: condition.category },
          history: 'active',
          possible: false,
          negative: false,
        }
        : null,
      schedules: schedules.value,
      notes: notes.value.trim() || null,
    }
  })

  const { forms, strengths, routes } = choices.value

  return (
    <StandardModalForm
      id='medication-modal'
      title={picked.name}
      subtitle={picked.description}
      onSubmit={() =>
        onAdd({
          taking: taking.value,
          taken_for_record_id: taken_for_condition.value?.record_id ?? null,
          medicinal_product_name: picked.medicinal_product_name,
        })}
      footer={
        <>
          <Button variant='tertiary' className='flex-1' type='button' onClick={onCancel}>
            Cancel
          </Button>
          <Button
            id='medication-modal-add'
            variant='primary'
            className='flex-1'
            type='submit'
            left_icon={<PlusIcon className='h-4 w-4' />}
          >
            Add
          </Button>
        </>
      }
    >
      <FormGrid columns={2}>
        <MedicationDetail
          label='Form'
          choices={forms.map(asChoice)}
          chosen={form.value}
          onChoose={(value) => {
            form.value = value
            route.value = null
            strength.value = null
          }}
        />
        <MedicationDetail
          label='Route'
          choices={routes.map(asChoice)}
          chosen={route.value}
          onChoose={(value) => {
            route.value = value
            strength.value = null
          }}
        />

        {/* A brand picked in the search is described in the title */}
        {!picked.medication_id && (
          <Select
            id='medication-modal-brand'
            name={null}
            label='Brand'
            // With its strength stated, it has the room to say it in full
            className={cls(strength_stated.value && 'col-span-full')}
            disabled={!brands_offered.value.length}
            onChange={(event) => brand_id.value = event.currentTarget.value || null}
          >
            <option value=''>Not specified</option>
            {brands_offered.value.map(({ medication_id, name, detail }) => (
              <option key={medication_id} value={medication_id} selected={brand_id.value === medication_id}>{`${name} (${detail})`}</option>
            ))}
          </Select>
        )}
        {!strength_stated.value && (
          <MedicationDetail
            label='Strength'
            // Without the brand to sit beside
            className={cls(picked.medication_id && 'col-span-full')}
            choices={strengths.map((option_strengths) => ({
              value: strengthsKey(option_strengths),
              display: strengthDisplay(options.value ?? [], option_strengths),
            }))}
            chosen={strength.value}
            onChoose={(value) => strength.value = value}
          />
        )}

        <Select
          id='medication-modal-taken-for'
          name={null}
          label='Taken for'
          disabled={!conditions.value.length}
          onChange={(event) => taken_for.value = event.currentTarget.value}
        >
          <option value=''>{conditions.value.length ? 'Select condition' : 'No conditions recorded above'}</option>
          {conditions.value.map((condition) => (
            <option key={condition.name} value={condition.name} selected={taken_for.value === condition.name}>{condition.label}</option>
          ))}
        </Select>
        <ScheduleFields schedule_entries={schedule_entries} dosage_units={dosage_units.value} />
      </FormGrid>
      <AddSchedule schedule_entries={schedule_entries} />

      <TextArea name={null} label='Notes' signal={notes} rows={2} />
    </StandardModalForm>
  )
}

// Asks for the details of the medication picked while open, closing once it is added or cancelled
export function MedicationModal({ open, picked, patient_conditions, onAdd }: {
  open: Signal<boolean>
  // Kept while the modal animates closed, so its contents don't vanish first
  picked: Signal<PickedMedication | null>
  patient_conditions: PatientConditions
  onAdd(entered: EnteredMedication): void
}) {
  return (
    <StandardModal
      open={open.value}
      afterLeave={() => {
        if (!open.value) picked.value = null
      }}
    >
      {picked.value && (
        <MedicationModalContents
          // Contents per pick, so picking another medication starts from blank
          key={`${picked.value.medicinal_product_name}:${picked.value.medication_id}`}
          picked={picked.value}
          patient_conditions={patient_conditions}
          onAdd={(entered) => {
            onAdd(entered)
            open.value = false
          }}
          onCancel={() => open.value = false}
        />
      )}
    </StandardModal>
  )
}
