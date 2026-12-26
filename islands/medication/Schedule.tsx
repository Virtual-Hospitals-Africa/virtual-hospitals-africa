import { ReadonlySignal, Signal, signal, useComputed, useSignal } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import { Button } from '../../components/library/Button.tsx'
import { PlusIcon, XMarkIcon } from '../../components/library/icons/heroicons/mini.tsx'
import { Reveal } from '../../components/library/Reveal.tsx'
import { CheckboxInput } from '../form/inputs/checkbox.tsx'
import { DateInput } from '../form/inputs/date.tsx'
import { NoLabelButSpaceAsPlaceholder } from '../form/inputs/labelled.tsx'
import { Select } from '../form/inputs/select.tsx'
import { TextInput } from '../form/inputs/text.tsx'
import type { TakingMedicationSchedule } from '../../shared/s_expression_schemas.ts'
import { DOSAGES, FREQUENCY_UNITS, isMeasuredDosage, PrescriptionFrequencies } from '../../shared/medications.ts'
import { CUSTOM_FREQUENCY, dosageUnitsInEffect, enteredSchedule, FrequencyUnit } from '../../shared/medication_options.ts'
import capitalize from '../../util/capitalize.ts'
import cls from '../../util/cls.ts'
import compact from '../../util/compact.ts'
import entries from '../../util/entries.ts'

// One way the medication is taken, as entered so far
type ScheduleEntry = {
  key: string
  dosage: Signal<string>
  // The units chosen where the medication may be dosed in several, see dosageUnitsInEffect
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

// The schedule entered, or null when nothing was
function asSchedule(entry: ScheduleEntry, dosage_units: string[] | null): TakingMedicationSchedule | null {
  return enteredSchedule({
    dosage: entry.dosage.value,
    dosage_units: dosageUnitsInEffect(dosage_units ?? [], entry.dosage_units.value),
    frequency: entry.frequency.value,
    frequency_every: String(entry.frequency_every.value),
    frequency_every_units: entry.frequency_every_units.value,
    start: entry.start.value,
    end: entry.indefinitely.value ? '' : entry.end.value,
  })
}

/*
  The schedules a medication is taken on, one after another, starting with a blank one to fill in.
  The dosage units are those the medication may be dosed in, null while not known.
*/
export function useSchedules(dosage_units: ReadonlySignal<string[] | null>) {
  const schedule_entries = useSignal<ScheduleEntry[]>([newScheduleEntry()])
  // Those with anything entered
  const schedules = useComputed(() => compact(schedule_entries.value.map((entry) => asSchedule(entry, dosage_units.value))))
  return { schedule_entries, schedules }
}

/*
  Fields of the modal's FormGrid. The first schedule's frequency sits beside what the medication is
  taken for. Those after it have a row for what they are instead, and their frequency one to itself.
*/
export function ScheduleFields({ schedule_entries, dosage_units }: {
  schedule_entries: Signal<ScheduleEntry[]>
  // The units the medication may be dosed in, null while not known
  dosage_units: string[] | null
}) {
  return (
    <>
      {schedule_entries.value.map((entry, index) => (
        <ScheduleEntryFields
          key={entry.key}
          entry={entry}
          index={index}
          dosage_units={dosage_units}
          onRemove={() => schedule_entries.value = schedule_entries.value.filter((other) => other !== entry)}
        />
      ))}
    </>
  )
}

function ScheduleEntryFields({ entry, index, dosage_units, onRemove }: {
  entry: ScheduleEntry
  index: number
  dosage_units: string[] | null
  onRemove(): void
}) {
  const id = `medication-modal-schedule-${index}`
  const units_in_effect = dosageUnitsInEffect(dosage_units ?? [], entry.dosage_units.value)
  // Measured out (5 mL, 2.5 mL) rather than counted (½ tablet, 2 tablets)
  const measured = units_in_effect ? isMeasuredDosage(units_in_effect) : !!dosage_units?.every(isMeasuredDosage)

  // A measured amount the counted dosages don't include would otherwise be kept, unseen
  useEffect(() => {
    if (!measured && !DOSAGES.some(([, value]) => value === entry.dosage.value)) entry.dosage.value = ''
  }, [measured])

  return (
    <>
      {index > 0 && (
        <div className='col-span-full flex items-center justify-between pt-3'>
          <span className='text-sm font-semibold text-gray-900'>Then</span>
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
      <Select
        id={`${id}-frequency`}
        name={null}
        label='Frequency'
        className={cls(index > 0 && 'col-span-full')}
        onChange={(event) => entry.frequency.value = event.currentTarget.value}
      >
        <option value=''>Select frequency</option>
        {entries(PrescriptionFrequencies).map(([frequency, display]) => (
          <option key={frequency} value={frequency} selected={entry.frequency.value === frequency}>{display}</option>
        ))}
        <option value={CUSTOM_FREQUENCY} selected={entry.frequency.value === CUSTOM_FREQUENCY}>Custom frequency</option>
      </Select>
      {entry.frequency.value === CUSTOM_FREQUENCY && (
        <>
          <TextInput id={`${id}-frequency-every`} name={null} label='Every' signal={entry.frequency_every} inputmode='numeric' min={1} />
          <Select
            id={`${id}-frequency-every-units`}
            name={null}
            label={NoLabelButSpaceAsPlaceholder}
            onChange={(event) => entry.frequency_every_units.value = event.currentTarget.value as FrequencyUnit}
          >
            {FREQUENCY_UNITS.map((units) => (
              <option key={units} value={units} selected={entry.frequency_every_units.value === units}>
                {capitalize(String(entry.frequency_every.value).trim() === '1' ? units : `${units}s`)}
              </option>
            ))}
          </Select>
        </>
      )}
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
            disabled={!dosage_units}
            onChange={(event) => entry.dosage.value = event.currentTarget.value}
          >
            <option value=''>Select dosage</option>
            {DOSAGES.map(([dosage_text, dosage_value]) => (
              <option key={dosage_value} value={dosage_value} selected={entry.dosage.value === dosage_value}>{dosage_text}</option>
            ))}
          </Select>
        )}
      {dosage_units && dosage_units.length > 1
        ? (
          <Select
            id={`${id}-dosage-units`}
            name={null}
            label='Units'
            required={!!entry.dosage.value}
            onChange={(event) => entry.dosage_units.value = event.currentTarget.value || null}
          >
            <option value=''>Select units</option>
            {dosage_units.map((units) => <option key={units} value={units} selected={units_in_effect === units}>{units}</option>)}
          </Select>
        )
        : (
          <TextInput
            id={`${id}-dosage-units`}
            name={null}
            label='Units'
            value={units_in_effect ?? ''}
            readonly
          />
        )}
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
      </div>
      {/* The end only applies once it isn't taken indefinitely */}
      <Reveal id={`${id}-end-field`} shown={!entry.indefinitely.value} right_column>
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
      </Reveal>
    </>
  )
}

export function AddSchedule({ schedule_entries }: { schedule_entries: Signal<ScheduleEntry[]> }) {
  return (
    <div>
      <Button
        id='medication-modal-add-schedule'
        type='button'
        variant='ghostlink'
        size='sm'
        left_icon={<PlusIcon className='h-4 w-4' />}
        onClick={() => schedule_entries.value = [...schedule_entries.value, newScheduleEntry()]}
      >
        Add schedule
      </Button>
    </div>
  )
}
