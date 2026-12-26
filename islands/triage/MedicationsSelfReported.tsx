import { Signal, signal, useComputed, useSignal, useSignalEffect } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import z from 'zod'
import AsyncSearch from '../AsyncSearch.tsx'
import { MedicationListItem } from '../MedicationListItem.tsx'
import { StandardModal, StandardModalForm } from '../StandardModal.tsx'
import { Button } from '../../components/library/Button.tsx'
import { HiddenInput } from '../../components/library/HiddenInput.tsx'
import { Label } from '../../components/library/Label.tsx'
import { PlusIcon, XMarkIcon } from '../../components/library/icons/heroicons/mini.tsx'
import { medicationFormIcon } from '../../components/library/icons/medication_forms.tsx'
import { Select } from '../form/inputs/select.tsx'
import { TextInput } from '../form/inputs/text.tsx'
import { DateInput } from '../form/inputs/date.tsx'
import { CheckboxInput } from '../form/inputs/checkbox.tsx'
import { TextArea } from '../form/inputs/textarea.tsx'
import { Reveal } from '../../components/library/Reveal.tsx'
import type { MedicinalProductOption, RenderedPatientMedication } from '../../types.ts'
import type { MedicationSearchOption } from '../../routes/app/snomed/medicinal-product.ts'
import type { Lang, SnomedConcept } from '../../shared/s_expression_schemas.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { FREQUENCY_UNITS, isMeasuredDosage, medicationDisplay } from '../../shared/medications.ts'
import {
  CUSTOM_FREQUENCY,
  enteredSchedule,
  FrequencyUnit,
  medicationChoices,
  mostSpecificMedication,
  strengthDisplay,
  strengthsKey,
  withImplied,
} from '../../shared/medication_options.ts'
import { COMMON_CONDITIONS, CommonConditionKey } from '../../shared/brief_history.ts'
import { DOSAGES, PrescriptionFrequencies } from '../../shared/prescription.ts'
import { snomed_category } from '../../util/validators.ts'
import capitalize from '../../util/capitalize.ts'
import cls from '../../util/cls.ts'
import compact from '../../util/compact.ts'
import entries from '../../util/entries.ts'

const search_route = '/app/snomed/medicinal-product'
const options_route = '/app/snomed/medicinal-product-options'

/*
  The forms, strengths and routes a medicinal product comes in, or the brand of it picked comes
  in, fetched once per product and brand for as long as the page lives. Both the modal (to know
  what to ask) and the pill (to describe what the product implies) want them.
*/
const options_by_product = new Map<string, Promise<MedicinalProductOption[]>>()

function fetchOptions(medicinal_product_name: string, medication_id: string | null): Promise<MedicinalProductOption[]> {
  const key = `${medicinal_product_name}:${medication_id}`
  const cached = options_by_product.get(key)
  if (cached) return cached
  const params = new URLSearchParams({ name: medicinal_product_name, ...(medication_id && { medication_id }) })
  const fetching = fetch(`${options_route}?${params}`, {
    headers: { accept: 'application/json' },
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(`${options_route} responded ${response.status}: ${await response.text()}`)
      const { options } = await response.json()
      return options
    })
    .catch((error) => {
      // Without options nothing is implied and nothing is asked beyond the schedules, so the
      // medication can still be recorded, as the medicinal product. Don't cache the failure.
      console.error(error)
      options_by_product.delete(key)
      return []
    })
  options_by_product.set(key, fetching)
  return fetching
}

function useOptions(medicinal_product_name: string, medication_id: string | null): Signal<MedicinalProductOption[] | null> {
  const options = useSignal<MedicinalProductOption[] | null>(null)
  useEffect(() => {
    let current = true
    options.value = null
    fetchOptions(medicinal_product_name, medication_id).then((fetched) => {
      if (current) options.value = fetched
    })
    return () => {
      current = false
    }
  }, [medicinal_product_name, medication_id])
  return options
}

/*
  A condition the patient has, which a medication may be taken for. A medication can only be
  for a condition on record, so these are the conditions the brief history page is recording:
  the common conditions answered Yes, and the additional chronic conditions, whether recorded
  before or selected just now. Those live in other inputs of the page's form, so they are read
  from it. One recorded before comes with its record, which the medication is said to be taken
  for. One answered just now has none yet, and is found by its concept once it is recorded.
*/
type TakenForOption = SnomedConcept & { label: string; record_id: string | null }

// A condition already on record
type ExistingCondition = SnomedConcept & { record_id: string }

const SelectedConditions = z.array(z.object({ name: z.string(), category: snomed_category }))

function conditionsOnPage(
  existing_conditions: ExistingCondition[],
  common_condition_record_ids: Partial<Record<CommonConditionKey, string>>,
): TakenForOption[] {
  if (typeof document === 'undefined') return []

  const common: TakenForOption[] = COMMON_CONDITIONS
    .filter((condition) => document.querySelector<HTMLInputElement>(`input[name="common_conditions.${condition.key}.existence"][value="Yes"]`)?.checked)
    .map((condition) => ({
      name: condition.name,
      category: condition.category,
      label: condition.label,
      record_id: common_condition_record_ids[condition.key] ?? null,
    }))

  // The multi select writes what is selected into one hidden input as a JSON array
  const selected_json = document.querySelector<HTMLInputElement>('input[type="hidden"][name="additional_chronic_conditions"]')?.value
  const selected = SelectedConditions.safeParse(selected_json?.startsWith('[') ? JSON.parse(selected_json) : [])
  const additional = [
    ...existing_conditions,
    ...(selected.success ? selected.data.map((condition) => ({ ...condition, record_id: null })) : []),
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
  A medication in the search box. Straight from the search it is only picked: what the health
  worker enters in the modal makes it one.
*/
type AddedMedication = {
  id: string
  name: string
  taking: Lang['taking_medication']
  // The record of the condition it is taken for, when that was on record before
  taken_for_record_id: string | null
  // The medicinal product picked, whose options describe the medication in full
  medicinal_product_name: string
}

type Picked = {
  // The brand name when a brand was picked, otherwise the active ingredients
  name: string
  // The medicinal product, when name is the brand name
  description: string | null
  medicinal_product_name: string
  medication_id: string | null
}

type SearchItem = AddedMedication | MedicationSearchOption

function isAdded(item: SearchItem): item is AddedMedication {
  return 'taking' in item
}

function asPicked(option: MedicationSearchOption): Picked {
  return {
    name: option.name,
    description: option.description,
    medicinal_product_name: option.snomed_concept.name,
    medication_id: option.medication_id,
  }
}

// "10mg cetirizine" with the icon of its form, or with its form named when there is no icon for it
function MedicationPill({ added }: { added: AddedMedication }) {
  const options = useOptions(added.medicinal_product_name, added.taking.medication.medication_id)
  const in_full = withImplied(added.taking.medication, options.value ?? [], added.medicinal_product_name)
  const display = medicationDisplay({ ...added.taking, medication: in_full })
  const FormIcon = medicationFormIcon({ form: in_full.form?.name ?? null, route: in_full.route?.name ?? null })

  return (
    <span className='flex items-center gap-1' title={display.full}>
      {FormIcon && <FormIcon className='h-4 w-4 shrink-0 text-indigo-700' />}
      {compact([display.strength, display.name, !FormIcon && display.form]).join(' ')}
    </span>
  )
}

function SelectedMedication({ item }: { item: SearchItem }) {
  // Only added medications stay selected: a pick is taken straight back out and opened in the modal
  return isAdded(item) ? <MedicationPill added={item} /> : <span>{item.name}</span>
}

function SearchOption({ option, selected }: { option: SearchItem; selected: boolean }) {
  if (isAdded(option)) return <span>{option.name}</span>
  return (
    <div className={cls('flex flex-col', option.medication_id && 'pl-4')}>
      <span className={cls('text-base', selected && 'font-bold')}>{option.name}</span>
      {option.description && <span className='text-xs opacity-75'>{option.description}</span>}
    </div>
  )
}

function Implied({ label, value }: { label: string; value: string }) {
  return (
    <div className='flex items-center justify-between gap-2' data-implied={label.toLowerCase()}>
      <span className='text-sm font-semibold leading-5 text-gray-600'>{label}</span>
      <span className='text-sm font-medium text-gray-900'>{value}</span>
    </div>
  )
}

// One way the medication is taken, as entered so far
type ScheduleEntry = {
  key: string
  dosage: Signal<string>
  // Null until edited, the units the medication is dosed in standing in
  dosage_units: Signal<string | null>
  // A PrescriptionFrequency, or CUSTOM_FREQUENCY
  frequency: Signal<string>
  // When the frequency is custom, every so many of these units
  frequency_every: Signal<string | number>
  frequency_every_units: Signal<FrequencyUnit>
  start: Signal<string>
  // Otherwise it is taken until its end, the last day it is taken
  indefinitely: Signal<boolean>
  end: Signal<string>
}

function newScheduleEntry(): ScheduleEntry {
  return {
    key: crypto.randomUUID(),
    dosage: signal(''),
    dosage_units: signal<string | null>(null),
    frequency: signal(''),
    frequency_every: signal(''),
    frequency_every_units: signal('hour'),
    start: signal(''),
    indefinitely: signal(true),
    end: signal(''),
  }
}

function ScheduleFields({ entry, index, default_dosage_units, onRemove }: {
  entry: ScheduleEntry
  index: number
  default_dosage_units: string
  onRemove: (() => void) | null
}) {
  const id = `medication-modal-schedule-${index}`
  // Measured out (5 mL, 2.5 mL) rather than counted (½ tablet, 2 tablets)
  const measured = isMeasuredDosage(entry.dosage_units.value ?? default_dosage_units)

  // A measured amount the counted dosages don't include would otherwise be kept, unseen
  useEffect(() => {
    if (!measured && !DOSAGES.some(([, value]) => value === entry.dosage.value)) entry.dosage.value = ''
  }, [measured])

  return (
    <div id={id} className='flex flex-col gap-3'>
      {onRemove && (
        <div className='flex items-center justify-between'>
          <span className='text-sm font-semibold text-gray-900'>{index ? 'Then' : 'First'}</span>
          <button
            type='button'
            title='Remove schedule'
            className='rounded-md p-0.5 text-gray-400 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500'
            onClick={onRemove}
          >
            <XMarkIcon className='h-4 w-4' />
          </button>
        </div>
      )}
      <div className='flex items-end gap-3'>
        {measured
          ? (
            <TextInput
              id={`${id}-dosage`}
              name={null}
              label='Dosage'
              inputmode='decimal'
              min={0}
              value={entry.dosage.value}
              onInput={(event) => entry.dosage.value = event.currentTarget.value}
            />
          )
          : (
            <Select
              id={`${id}-dosage`}
              name={null}
              label='Dosage'
              onChange={(event) => entry.dosage.value = event.currentTarget.value}
            >
              <option value=''>Select</option>
              {DOSAGES.map(([dosage_text, dosage_value]) => (
                <option key={dosage_value} value={dosage_value} selected={entry.dosage.value === dosage_value}>{dosage_text}</option>
              ))}
            </Select>
          )}
        <TextInput
          id={`${id}-dosage-units`}
          name={null}
          label={null}
          placeholder='Units'
          value={entry.dosage_units.value ?? default_dosage_units}
          readonly
        />
        <Select
          id={`${id}-frequency`}
          name={null}
          label='Frequency'
          onChange={(event) => entry.frequency.value = event.currentTarget.value}
        >
          <option value=''>Select</option>
          {entries(PrescriptionFrequencies).map(([frequency, display]) => (
            <option key={frequency} value={frequency} selected={entry.frequency.value === frequency}>{display}</option>
          ))}
          <option value={CUSTOM_FREQUENCY} selected={entry.frequency.value === CUSTOM_FREQUENCY}>Custom frequency</option>
        </Select>
      </div>
      {entry.frequency.value === CUSTOM_FREQUENCY && (
        <div className='flex items-end gap-3'>
          <TextInput id={`${id}-frequency-every`} name={null} label='Every' signal={entry.frequency_every} inputmode='numeric' min={1} />
          <Select
            id={`${id}-frequency-every-units`}
            name={null}
            label={null}
            onChange={(event) => entry.frequency_every_units.value = event.currentTarget.value as FrequencyUnit}
          >
            {FREQUENCY_UNITS.map((units) => (
              <option key={units} value={units} selected={entry.frequency_every_units.value === units}>
                {capitalize(String(entry.frequency_every.value).trim() === '1' ? units : `${units}s`)}
              </option>
            ))}
          </Select>
        </div>
      )}
      {/* As a finding's onset and resolved: the end only applies once it isn't taken indefinitely, so it slides out below the checkbox */}
      <div className='flex flex-col'>
        <DateInput
          id={`${id}-start`}
          name={null}
          label='Start date'
          signal={entry.start}
          max={new Date().toISOString().slice(0, 10)}
          required={!entry.indefinitely.value}
        />
        <CheckboxInput
          name={null}
          className='h-min pt-3'
          label_className='text-sm font-semibold text-gray-600'
          label='Indefinitely'
          checked={entry.indefinitely.value}
          onInput={(event) => entry.indefinitely.value = event.currentTarget.checked}
        />
        <Reveal id={`${id}-end-field`} shown={!entry.indefinitely.value}>
          <div className='pt-3'>
            <DateInput
              id={`${id}-end`}
              name={null}
              label='End date'
              signal={entry.end}
              // No max: a course still under way ends in the future
              min={entry.start.value || null}
              disabled={entry.indefinitely.value}
              required={!entry.indefinitely.value}
            />
          </div>
        </Reveal>
      </div>
    </div>
  )
}

/*
  The details of a picked medication. A detail the medicinal product leaves no choice about
  (its only form, say) is shown, not asked. Everything asked is optional. The medication is
  recorded as the most specific concept what is chosen pins down, see mostSpecificMedication.
*/
function MedicationModalContents({ picked, existing_conditions, common_condition_record_ids, onAdd, onCancel }: {
  picked: Picked
  existing_conditions: ExistingCondition[]
  common_condition_record_ids: Partial<Record<CommonConditionKey, string>>
  onAdd(taking: Lang['taking_medication'], taken_for_record_id: string | null): void
  onCancel(): void
}) {
  const options = useOptions(picked.medicinal_product_name, picked.medication_id)
  const form = useSignal<string | null>(null)
  const strength = useSignal<string | null>(null)
  const route = useSignal<string | null>(null)
  const schedules = useSignal<ScheduleEntry[]>([newScheduleEntry()])
  const taken_for = useSignal('')
  const notes = useSignal('')

  // The conditions are in other inputs of the form, so they are read again whenever one changes
  const conditions = useSignal<TakenForOption[]>([])
  const readConditions = () => conditions.value = conditionsOnPage(existing_conditions, common_condition_record_ids)
  useEffect(() => {
    readConditions()
    document.addEventListener('change', readConditions)
    return () => document.removeEventListener('change', readConditions)
  }, [])

  const choices = useComputed(() => medicationChoices(options.value ?? [], { form: form.value, strength: strength.value, route: route.value }))
  const default_dosage_units = useComputed(() => choices.value.dosage_units ?? 'dose')

  // A condition since answered No or removed is no longer one the medication can be taken for
  const taken_for_condition = useComputed(() => conditions.value.find((condition) => condition.name === taken_for.value))

  const taking = useComputed((): Lang['taking_medication'] => {
    const condition = taken_for_condition.value
    return {
      atom: 'taking_medication',
      medication: mostSpecificMedication(options.value ?? [], {
        medicinal_product_name: picked.medicinal_product_name,
        medication_id: picked.medication_id,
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
      schedules: compact(schedules.value.map((entry) =>
        enteredSchedule({
          dosage: entry.dosage.value,
          dosage_units: entry.dosage_units.value?.trim() || default_dosage_units.value,
          frequency: entry.frequency.value,
          frequency_every: String(entry.frequency_every.value),
          frequency_every_units: entry.frequency_every_units.value,
          start: entry.start.value,
          end: entry.indefinitely.value ? '' : entry.end.value,
        })
      )),
      notes: notes.value.trim() || null,
    }
  })

  const { forms, strengths, routes } = choices.value

  return (
    <StandardModalForm
      id='medication-modal'
      title={picked.name}
      subtitle={picked.description}
      onSubmit={() => onAdd(taking.value, taken_for_condition.value?.record_id ?? null)}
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
      {forms.length === 1 && choices.value.form && <Implied label='Form' value={choices.value.form.name} />}
      {forms.length > 1 && (
        <Select
          name={null}
          label='Form'
          onChange={(event) => {
            form.value = event.currentTarget.value || null
            route.value = null
            strength.value = null
          }}
        >
          <option value=''>Select form</option>
          {forms.map((option) => <option key={option.name} value={option.name} selected={form.value === option.name}>{option.name}</option>)}
        </Select>
      )}

      {routes.length === 1 && choices.value.route && <Implied label='Route' value={choices.value.route.name} />}
      {routes.length > 1 && (
        <Select
          name={null}
          label='Route'
          onChange={(event) => {
            route.value = event.currentTarget.value || null
            strength.value = null
          }}
        >
          <option value=''>Select route</option>
          {routes.map((option) => <option key={option.name} value={option.name} selected={route.value === option.name}>{option.name}</option>)}
        </Select>
      )}

      {strengths.length === 1 && choices.value.strength && <Implied label='Strength' value={strengthDisplay(options.value ?? [], choices.value.strength)} />}
      {strengths.length > 1 && (
        <Select
          name={null}
          label='Strength'
          onChange={(event) => strength.value = event.currentTarget.value || null}
        >
          <option value=''>Select strength</option>
          {strengths.map((option_strengths) => {
            const key = strengthsKey(option_strengths)
            return <option key={key} value={key} selected={strength.value === key}>{strengthDisplay(options.value ?? [], option_strengths)}</option>
          })}
        </Select>
      )}

      {schedules.value.map((entry, index) => (
        <ScheduleFields
          key={entry.key}
          entry={entry}
          index={index}
          default_dosage_units={default_dosage_units.value}
          onRemove={schedules.value.length > 1 ? () => schedules.value = schedules.value.filter((other) => other !== entry) : null}
        />
      ))}
      <div>
        <Button
          id='medication-modal-add-schedule'
          type='button'
          variant='ghostlink'
          size='sm'
          left_icon={<PlusIcon className='h-4 w-4' />}
          onClick={() => schedules.value = [...schedules.value, newScheduleEntry()]}
        >
          Add schedule
        </Button>
      </div>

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

      <TextArea name={null} label='Notes' signal={notes} rows={2} />
    </StandardModalForm>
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
export function MedicationsSelfReported({ existing_medications, existing_conditions, common_condition_record_ids, organization_id }: {
  existing_medications: RenderedPatientMedication[]
  // The additional chronic conditions already on record, which a medication may be taken for
  existing_conditions: ExistingCondition[]
  // The record of each common condition whose most recent answer is Yes
  common_condition_record_ids: Partial<Record<CommonConditionKey, string>>
  organization_id: string
}) {
  const items = useSignal<SearchItem[]>([])
  console.log({ x: items.value })
  // Kept while the modal animates closed, so its contents don't vanish first
  const picked = useSignal<Picked | null>(null)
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
      <StandardModal
        open={modal_open.value}
        afterLeave={() => {
          if (!modal_open.value) picked.value = null
        }}
      >
        {picked.value && (
          <MedicationModalContents
            // Contents per pick, so picking another medication starts from blank
            key={`${picked.value.medicinal_product_name}:${picked.value.medication_id}`}
            picked={picked.value}
            existing_conditions={existing_conditions}
            common_condition_record_ids={common_condition_record_ids}
            onAdd={(taking, taken_for_record_id) => {
              const medicinal_product_name = picked.value!.medicinal_product_name
              items.value = [
                ...items.value,
                { id: crypto.randomUUID(), name: medicationDisplay(taking).short, taking, taken_for_record_id, medicinal_product_name },
              ]
              modal_open.value = false
            }}
            onCancel={() => modal_open.value = false}
          />
        )}
      </StandardModal>
      {existing_medications.length > 0 && (
        <div class='pt-2 flex flex-col gap-1'>
          {existing_medications.map((medication) => <MedicationListItem key={medication.id} medication={medication} organization_id={organization_id} />)}
        </div>
      )}
    </div>
  )
}
