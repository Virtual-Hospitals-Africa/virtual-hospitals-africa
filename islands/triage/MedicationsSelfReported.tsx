import { Signal, signal, useComputed, useSignal, useSignalEffect } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'
import z from 'zod'
import AsyncSearch from '../AsyncSearch.tsx'
import { MostRecentRecord } from '../MostRecentRecord.tsx'
import { Button } from '../../components/library/Button.tsx'
import { HiddenInput } from '../../components/library/HiddenInput.tsx'
import { Label } from '../../components/library/Label.tsx'
import { PlusIcon, XMarkIcon } from '../../components/library/icons/heroicons/mini.tsx'
import { medicationFormIcon } from '../../components/library/icons/medication_forms.tsx'
import { Select } from '../form/inputs/select.tsx'
import { TextInput } from '../form/inputs/text.tsx'
import { DateInput } from '../form/inputs/date.tsx'
import { TextArea } from '../form/inputs/textarea.tsx'
import type { MedicinalProductOption, RenderedFindingRelativeToHealthWorker } from '../../types.ts'
import type { MedicationSearchOption } from '../../routes/app/snomed/medicinal-product.ts'
import type { Lang, SnomedConcept } from '../../shared/s_expression_schemas.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { DURATION_UNITS, medicationDisplay } from '../../shared/medications.ts'
import {
  DurationUnit,
  enteredSchedule,
  MEDICATION_FREQUENCIES,
  medicationChoices,
  mostSpecificMedication,
  strengthsKey,
  withImplied,
} from '../../shared/medication_options.ts'
import { COMMON_CONDITIONS } from '../../shared/brief_history.ts'
import { DOSAGES } from '../../shared/prescription.ts'
import { snomed_category } from '../../util/validators.ts'
import capitalize from '../../util/capitalize.ts'
import cls from '../../util/cls.ts'
import compact from '../../util/compact.ts'

const search_route = '/app/snomed/medicinal-product'
const options_route = '/app/snomed/medicinal-product-options'

// How long the panel takes to collapse into its pill once added
const COLLAPSE_MILLISECONDS = 200

/*
  The forms, strengths and routes a medicinal product comes in, fetched once per product for
  as long as the page lives. Both the panel (to know what to ask) and the pill (to describe what
  the product implies) want them.
*/
const options_by_product_name = new Map<string, Promise<MedicinalProductOption[]>>()

function fetchOptions(medicinal_product_name: string): Promise<MedicinalProductOption[]> {
  const cached = options_by_product_name.get(medicinal_product_name)
  if (cached) return cached
  const fetching = fetch(`${options_route}?${new URLSearchParams({ name: medicinal_product_name })}`, {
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
      options_by_product_name.delete(medicinal_product_name)
      return []
    })
  options_by_product_name.set(medicinal_product_name, fetching)
  return fetching
}

function useOptions(medicinal_product_name: string): Signal<MedicinalProductOption[] | null> {
  const options = useSignal<MedicinalProductOption[] | null>(null)
  useEffect(() => {
    let current = true
    options.value = null
    fetchOptions(medicinal_product_name).then((fetched) => {
      if (current) options.value = fetched
    })
    return () => {
      current = false
    }
  }, [medicinal_product_name])
  return options
}

/*
  A condition the patient has, which a medication may be taken for. A medication can only be
  for a condition on record, so these are the conditions the brief history page is recording:
  the common conditions answered Yes, and the additional chronic conditions, whether recorded
  before or selected just now. Those live in other inputs of the page's form, so they are read
  from it.
*/
type TakenForOption = SnomedConcept & { label: string }

const SelectedConditions = z.array(z.object({ name: z.string(), category: snomed_category }))

function conditionsOnPage(existing_conditions: SnomedConcept[]): TakenForOption[] {
  if (typeof document === 'undefined') return []

  const common: TakenForOption[] = COMMON_CONDITIONS
    .filter((condition) => document.querySelector<HTMLInputElement>(`input[name="common_conditions.${condition.key}.existence"][value="Yes"]`)?.checked)
    .map((condition) => ({ name: condition.name, category: condition.category, label: condition.label }))

  // The multi select writes what is selected into one hidden input as a JSON array
  const selected_json = document.querySelector<HTMLInputElement>('input[type="hidden"][name="additional_chronic_conditions"]')?.value
  const selected = SelectedConditions.safeParse(selected_json?.startsWith('[') ? JSON.parse(selected_json) : [])
  const additional = [...existing_conditions, ...(selected.success ? selected.data : [])]
    .map(({ name, category }) => ({ name, category, label: name }))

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
  worker enters in the panel makes it one.
*/
type AddedMedication = {
  id: string
  name: string
  taking: Lang['taking_medication']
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
  const options = useOptions(added.medicinal_product_name)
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
  // Only added medications stay selected: a pick is taken straight back out and opened in the panel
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
  frequency: Signal<string>
  duration: Signal<string | number>
  duration_units: Signal<DurationUnit>
  start: Signal<string>
}

function newScheduleEntry(): ScheduleEntry {
  return {
    key: crypto.randomUUID(),
    dosage: signal(''),
    dosage_units: signal<string | null>(null),
    frequency: signal(''),
    duration: signal(''),
    duration_units: signal('day'),
    start: signal(''),
  }
}

function ScheduleFields({ entry, index, default_dosage_units, onRemove }: {
  entry: ScheduleEntry
  index: number
  default_dosage_units: string
  onRemove: (() => void) | null
}) {
  const id = `medication-panel-schedule-${index}`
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
        <TextInput
          id={`${id}-dosage-units`}
          name={null}
          label={null}
          placeholder='Units'
          value={entry.dosage_units.value ?? default_dosage_units}
          onInput={(event) => entry.dosage_units.value = event.currentTarget.value}
        />
        <Select
          id={`${id}-frequency`}
          name={null}
          label='Frequency'
          onChange={(event) => entry.frequency.value = event.currentTarget.value}
        >
          <option value=''>Select</option>
          {MEDICATION_FREQUENCIES.map((concept) => (
            <option key={concept.id} value={concept.name} selected={entry.frequency.value === concept.name}>{concept.name}</option>
          ))}
        </Select>
      </div>
      <div className='flex items-end gap-3'>
        <TextInput id={`${id}-duration`} name={null} label='Duration' signal={entry.duration} inputmode='numeric' min={1} />
        <Select
          id={`${id}-duration-units`}
          name={null}
          label={null}
          onChange={(event) => entry.duration_units.value = event.currentTarget.value as DurationUnit}
        >
          {DURATION_UNITS.map((units) => (
            <option key={units} value={units} selected={entry.duration_units.value === units}>
              {capitalize(String(entry.duration.value).trim() === '1' ? units : `${units}s`)}
            </option>
          ))}
        </Select>
        <DateInput id={`${id}-start`} name={null} label='Start date' signal={entry.start} max={new Date().toISOString().slice(0, 10)} />
      </div>
    </div>
  )
}

/*
  The details of a picked medication. A detail the medicinal product leaves no choice about
  (its only form, say) is shown, not asked. Everything asked is optional. The medication is
  recorded as the most specific concept what is chosen pins down, see mostSpecificMedication.
*/
function MedicationPanel({ picked, existing_conditions, onChange, onAdd, onRemove }: {
  picked: Picked
  existing_conditions: SnomedConcept[]
  // Called with the medication as currently entered: once shown and again on every edit
  onChange(taking: Lang['taking_medication']): void
  onAdd(taking: Lang['taking_medication']): void
  onRemove(): void
}) {
  const options = useOptions(picked.medicinal_product_name)
  const form = useSignal<string | null>(null)
  const strength = useSignal<string | null>(null)
  const route = useSignal<string | null>(null)
  const schedules = useSignal<ScheduleEntry[]>([newScheduleEntry()])
  const taken_for = useSignal('')
  const notes = useSignal('')
  const collapsing = useSignal(false)

  // The conditions are in other inputs of the form, so they are read again whenever one changes
  const conditions = useSignal<TakenForOption[]>([])
  const readConditions = () => conditions.value = conditionsOnPage(existing_conditions)
  useEffect(() => {
    readConditions()
    document.addEventListener('change', readConditions)
    return () => document.removeEventListener('change', readConditions)
  }, [])

  const choices = useComputed(() => medicationChoices(options.value ?? [], { form: form.value, strength: strength.value, route: route.value }))
  const default_dosage_units = useComputed(() => choices.value.dosage_units ?? 'dose')

  const taking = useComputed((): Lang['taking_medication'] => {
    // A condition since answered No or removed is no longer one the medication can be taken for
    const taken_for_condition = conditions.value.find((condition) => condition.name === taken_for.value)
    return {
      atom: 'taking_medication',
      medication: mostSpecificMedication(options.value ?? [], {
        medicinal_product_name: picked.medicinal_product_name,
        medication_id: picked.medication_id,
        form: choices.value.form,
        route: choices.value.route,
        strengths: choices.value.strength ?? [],
      }),
      taken_for: taken_for_condition
        ? {
          atom: 'condition',
          snomed_concept: { atom: 'snomed_concept', name: taken_for_condition.name, category: taken_for_condition.category },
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
          duration: String(entry.duration.value),
          duration_units: entry.duration_units.value,
          start: entry.start.value,
        })
      )),
      notes: notes.value.trim() || null,
    }
  })

  useSignalEffect(() => {
    onChange(taking.value)
  })

  // Brought into view when picked, as it may open below the fold
  const panel_ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    panel_ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [])

  function add() {
    collapsing.value = true
    const added = taking.value
    setTimeout(() => onAdd(added), COLLAPSE_MILLISECONDS)
  }

  const { forms, strengths, routes } = choices.value

  return (
    <div
      ref={panel_ref}
      id='medication-panel'
      className={cls(
        'mt-2 flex flex-col gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 origin-top transition-all ease-in',
        collapsing.value ? 'max-h-0 scale-y-0 opacity-0 overflow-hidden !p-0 !border-0' : 'max-h-[160rem] opacity-100',
      )}
      style={{ transitionDuration: `${COLLAPSE_MILLISECONDS}ms` }}
    >
      <div className='flex items-start gap-2'>
        <div className='flex-1 min-w-0'>
          <p className='text-sm font-semibold text-gray-900'>{picked.name}</p>
          {picked.description && <p className='text-xs text-gray-500'>{picked.description}</p>}
        </div>
        <button
          type='button'
          title={`Remove ${picked.name}`}
          className='rounded-md p-0.5 text-gray-400 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500'
          onClick={onRemove}
        >
          <XMarkIcon className='h-5 w-5' />
        </button>
      </div>

      {forms.length === 1 && choices.value.form && <Implied label='Form' value={choices.value.form.name} />}
      {forms.length > 1 && (
        <Select
          name={null}
          label='Form'
          onChange={(event) => {
            form.value = event.currentTarget.value || null
            strength.value = null
            route.value = null
          }}
        >
          <option value=''>Select form</option>
          {forms.map((option) => <option key={option.name} value={option.name} selected={form.value === option.name}>{option.name}</option>)}
        </Select>
      )}

      {strengths.length === 1 && choices.value.strength && <Implied label='Strength' value={strengthsKey(choices.value.strength)} />}
      {strengths.length > 1 && (
        <Select
          name={null}
          label='Strength'
          onChange={(event) => {
            strength.value = event.currentTarget.value || null
            route.value = null
          }}
        >
          <option value=''>Select strength</option>
          {strengths.map(strengthsKey).map((key) => <option key={key} value={key} selected={strength.value === key}>{key}</option>)}
        </Select>
      )}

      {routes.length === 1 && choices.value.route && <Implied label='Route' value={choices.value.route.name} />}
      {routes.length > 1 && (
        <Select
          name={null}
          label='Route'
          onChange={(event) => route.value = event.currentTarget.value || null}
        >
          <option value=''>Select route</option>
          {routes.map((option) => <option key={option.name} value={option.name} selected={route.value === option.name}>{option.name}</option>)}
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
          id='medication-panel-add-schedule'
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
        id='medication-panel-taken-for'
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

      <div className='flex justify-end'>
        <Button
          id='medication-panel-add'
          type='button'
          variant='primary'
          left_icon={<PlusIcon className='h-4 w-4' />}
          onClick={add}
        >
          Add
        </Button>
      </div>
    </div>
  )
}

/*
  The medications a patient says they are taking. Searching picks a medication (a medicinal
  product, or one of its brands), opening a panel below the search box for its details; adding
  it collapses the panel into a pill in the search box, where more can be searched for. A
  medication still in the panel when the page is submitted is submitted as entered so far: the
  health worker picked it, so it is not dropped.

  Submitted as taking_medications, a JSON array of (taking_medication ...) s-expressions, see
  shared/s_expression_schemas.ts. Medications recorded before are listed, not resubmitted.
*/
export function MedicationsSelfReported({ existing_medications, existing_conditions, organization_id }: {
  existing_medications: RenderedFindingRelativeToHealthWorker[]
  // The additional chronic conditions already on record, which a medication may be taken for
  existing_conditions: SnomedConcept[]
  organization_id: string
}) {
  const items = useSignal<SearchItem[]>([])
  const picked = useSignal<Picked | null>(null)
  const in_panel = useSignal<Lang['taking_medication'] | null>(null)

  // The search adds what is selected straight to its pills. A selection is not a medication
  // until its details are entered, so it is taken back out and opened in the panel.
  useSignalEffect(() => {
    const selection = items.value.find((item) => !isAdded(item))
    if (!selection || isAdded(selection)) return
    items.value = items.value.filter(isAdded)
    picked.value = asPicked(selection)
    in_panel.value = null
  })

  const taking_medications = useComputed(() => {
    const added = items.value.filter(isAdded).map((item) => item.taking)
    return compact([...added, in_panel.value]).map(inverseSExpression)
  })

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
      {picked.value && (
        <MedicationPanel
          // A panel per pick, so picking another medication starts from blank
          key={`${picked.value.medicinal_product_name}:${picked.value.medication_id}`}
          picked={picked.value}
          existing_conditions={existing_conditions}
          onChange={(taking) => in_panel.value = taking}
          onAdd={(taking) => {
            const medicinal_product_name = picked.value!.medicinal_product_name
            items.value = [
              ...items.value,
              { id: crypto.randomUUID(), name: medicationDisplay(taking).short, taking, medicinal_product_name },
            ]
            picked.value = null
            in_panel.value = null
          }}
          onRemove={() => {
            picked.value = null
            in_panel.value = null
          }}
        />
      )}
      {existing_medications.length > 0 && (
        <div class='pl-1 pt-2 flex flex-col gap-2'>
          {existing_medications.map((medication) => <MostRecentRecord key={medication.id} record={medication} organization_id={organization_id} />)}
        </div>
      )}
    </div>
  )
}
