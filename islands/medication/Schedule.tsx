import { ReadonlySignal, Signal, signal, useComputed, useSignal } from '@preact/signals'
import { useEffect, useMemo, useRef } from 'preact/hooks'
import { Button } from '../../components/library/Button.tsx'
import { PlusIcon, XMarkIcon } from '../../components/library/icons/heroicons/mini.tsx'
import { Reveal } from '../../components/library/Reveal.tsx'
import { CheckboxInput } from '../form/inputs/checkbox.tsx'
import { DateInput } from '../form/inputs/date.tsx'
import { NoLabelButSpaceAsPlaceholder } from '../form/inputs/labelled.tsx'
import { Select } from '../form/inputs/select.tsx'
import { TextInput } from '../form/inputs/text.tsx'
import type { MedicationContainer, PackDoseWithDetail } from '../../types.ts'
import type { TakingMedicationSchedule } from '../../shared/s_expression_schemas.ts'
import {
  containersVolumeDisplay,
  type DosageOf,
  DOSAGES,
  dosageTotalDisplay,
  FREQUENCY_UNITS,
  isMeasuredDosage,
  PrescriptionFrequencies,
} from '../../shared/medications.ts'
import { asEntered, CUSTOM_FREQUENCY, dosageUnitsInEffect, enteredSchedule, FrequencyUnit } from '../../shared/medication_options.ts'
import capitalize from '../../util/capitalize.ts'
import cls from '../../util/cls.ts'
import compact from '../../util/compact.ts'
import entries from '../../util/entries.ts'

// One way the medication is taken, as entered so far
type ScheduleEntry = {
  key: string
  // Which dose of a pack, null when the medication is not one
  dose_description: Signal<string | null>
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

const BLANK_SCHEDULE: TakingMedicationSchedule = { dose_description: null, dosage: null, frequency: null, duration: null, start: null }

function newScheduleEntry(schedule = BLANK_SCHEDULE): ScheduleEntry {
  const entered = asEntered(schedule)
  return {
    key: crypto.randomUUID(),
    dose_description: signal(entered.dose_description),
    dosage: signal(entered.dosage),
    dosage_units: signal(entered.dosage_units),
    frequency: signal(entered.frequency),
    frequency_every: signal<string | number>(entered.frequency_every),
    frequency_every_units: signal(entered.frequency_every_units),
    start: signal(entered.start),
    indefinitely: signal(!entered.end),
    end: signal(entered.end),
  }
}

// The schedule entered, or null when nothing was
function asSchedule(entry: ScheduleEntry, dosage_units: string[], container: MedicationContainer | null): TakingMedicationSchedule | null {
  return enteredSchedule({
    dose_description: entry.dose_description.value,
    dosage: entry.dosage.value,
    dosage_units: dosageUnitsInEffect(dosage_units, entry.dosage_units.value, container?.units),
    frequency: entry.frequency.value,
    frequency_every: String(entry.frequency_every.value),
    frequency_every_units: entry.frequency_every_units.value,
    start: entry.start.value,
    end: entry.indefinitely.value ? '' : entry.end.value,
  })
}

// A pack is taken on a schedule for each of its doses, whichever are already there being kept as the first of them
function forEachDose(
  pack_doses: PackDoseWithDetail[],
  entries: ScheduleEntry[],
  isFilledIn: (entry: ScheduleEntry) => boolean,
): ScheduleEntry[] {
  const beyond_doses = entries.slice(pack_doses.length).filter(isFilledIn)
  const of_doses = pack_doses.map((_dose, index) => entries[index] ?? newScheduleEntry())
  return [...of_doses, ...beyond_doses].map((entry, index) => {
    entry.dose_description.value = pack_doses[index % pack_doses.length].description
    return entry
  })
}

// Without a pack no schedule is of any one dose, nor is there a need for more than the first unless they are filled in
function ofNoDose(entries: ScheduleEntry[], isFilledIn: (entry: ScheduleEntry) => boolean): ScheduleEntry[] {
  for (const entry of entries) entry.dose_description.value = null
  return entries.filter((entry, index) => !index || isFilledIn(entry))
}

/*
  The schedules a medication is taken on, one after another, starting with those entered before, or
  else a blank one to fill in, or one for each dose of a pack. The dosage units are those the
  medication may be dosed in, with those of its container, when it comes in one of known volume, in
  effect until others are chosen.
*/
export function useSchedules({ dosage_units, container, pack_doses, entered_before = [] }: {
  dosage_units: ReadonlySignal<string[]>
  container: ReadonlySignal<MedicationContainer | null>
  // The doses of the pack chosen, none when it is not a pack
  pack_doses: ReadonlySignal<PackDoseWithDetail[]>
  entered_before?: TakingMedicationSchedule[]
}) {
  const isFilledIn = (entry: ScheduleEntry) => {
    const schedule = asSchedule(entry, dosage_units.value, container.value)
    return !!schedule && !!(schedule.dosage || schedule.frequency || schedule.duration || schedule.start)
  }
  const schedule_entries = useSignal<ScheduleEntry[]>(useMemo(() => {
    if (entered_before.length) return entered_before.map((schedule) => newScheduleEntry(schedule))
    return pack_doses.value.length ? forEachDose(pack_doses.value, [], isFilledIn) : [newScheduleEntry()]
  }, []))

  const descriptions = pack_doses.value.map(({ description }) => description).join()
  const descriptions_before = useRef(descriptions)
  useEffect(() => {
    if (descriptions === descriptions_before.current) return
    descriptions_before.current = descriptions
    const doses = pack_doses.value
    const entries = schedule_entries.value
    schedule_entries.value = doses.length ? forEachDose(doses, entries, isFilledIn) : ofNoDose(entries, isFilledIn)
  }, [descriptions])

  // Those with anything entered
  const schedules = useComputed(() => compact(schedule_entries.value.map((entry) => asSchedule(entry, dosage_units.value, container.value))))
  return { schedule_entries, schedules }
}

/*
  Fields of the modal's FormGrid. The first schedule's frequency sits beside what the medication is
  taken for. Those after it have a row for what they are instead, and their frequency one to itself.
  Of a pack, the frequency of each sits beside which dose it is.
*/
export function ScheduleFields({ schedule_entries, pack_doses, dosage_units, doses, container }: {
  schedule_entries: Signal<ScheduleEntry[]>
  pack_doses: PackDoseWithDetail[]
  // The units the medication may be dosed in
  dosage_units: string[]
  // The strengths of the medication, as far as they are known, for what a dosage comes to
  doses: DosageOf['doses']
  // The container of known volume it comes in, if any. Its units are preselected.
  container: MedicationContainer | null
}) {
  return (
    <>
      {schedule_entries.value.map((entry, index) => (
        <ScheduleEntryFields
          key={entry.key}
          entry={entry}
          index={index}
          pack_doses={pack_doses}
          dosage_units={dosage_units}
          doses={doses}
          container={container}
          onRemove={() => schedule_entries.value = schedule_entries.value.filter((other) => other !== entry)}
        />
      ))}
    </>
  )
}

function ScheduleEntryFields({ entry, index, pack_doses, dosage_units, doses, container, onRemove }: {
  entry: ScheduleEntry
  index: number
  pack_doses: PackDoseWithDetail[]
  dosage_units: string[]
  doses: DosageOf['doses']
  container: MedicationContainer | null
  onRemove(): void
}) {
  const id = `medication-modal-schedule-${index}`
  const schedule = asSchedule(entry, dosage_units, container)
  const dosage_total = schedule && dosageTotalDisplay(schedule, { doses, container })
  const units_in_effect = dosageUnitsInEffect(dosage_units, entry.dosage_units.value, container?.units)
  // Measured out (5 mL, 2.5 mL) rather than counted (½ tablet, 2 tablets)
  const measured = units_in_effect ? isMeasuredDosage(units_in_effect) : dosage_units.every(isMeasuredDosage)
  const before = useRef({ units_in_effect, container })
  // An input already rendered goes on showing what was typed when its value becomes blank, so it is rendered anew
  const times_cleared = useSignal(0)

  useEffect(() => {
    const { units_in_effect: units_before, container: container_before } = before.current
    before.current = { units_in_effect, container }
    // A measured amount the counted dosages don't include would otherwise be kept, unseen
    const unseen = !measured && !DOSAGES.some(([, value]) => value === entry.dosage.value)
    // Nor is an amount the same dose in a container as in mL: 3 mL is not 3 vials
    const in_other_units = !!units_before && units_before !== units_in_effect && !!(container_before ?? container)
    if (!unseen && !in_other_units) return
    entry.dosage.value = ''
    times_cleared.value++
  }, [measured, units_in_effect, container])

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
      {pack_doses.length > 0 && (
        <Select
          id={`${id}-dose`}
          name={null}
          label='Dose'
          onChange={(event) => entry.dose_description.value = event.currentTarget.value}
        >
          {pack_doses.map(({ description, detail }) => (
            <option key={description} value={description} selected={entry.dose_description.value === description}>{detail}</option>
          ))}
        </Select>
      )}
      <Select
        id={`${id}-frequency`}
        name={null}
        label='Frequency'
        className={cls(index > 0 && !pack_doses.length && 'col-span-full')}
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
            key={`dosage-${times_cleared.value}`}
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
            <option value=''>Select dosage</option>
            {DOSAGES.map(([dosage_text, dosage_value]) => (
              <option key={dosage_value} value={dosage_value} selected={entry.dosage.value === dosage_value}>
                {container && units_in_effect === container.units
                  ? `${dosage_text} (${containersVolumeDisplay(Number(dosage_value), container)})`
                  : dosage_text}
              </option>
            ))}
          </Select>
        )}
      {dosage_units.length > 1
        ? (
          <Select
            id={`${id}-dosage-units`}
            name={null}
            label='Units'
            required={!!entry.dosage.value}
            onChange={(event) => entry.dosage_units.value = event.currentTarget.value || null}
          >
            {/* With units preselected there are always some in effect */}
            {!container && <option value='' selected={!units_in_effect}>Select units</option>}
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
      {dosage_total && (
        <p id={`${id}-dosage-total`} role='status' className='col-span-full -mt-2 text-sm text-gray-600'>
          {dosage_total}
        </p>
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
          label='Taken indefinitely'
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

export function AddSchedule({ schedule_entries, pack_doses }: { schedule_entries: Signal<ScheduleEntry[]>; pack_doses: PackDoseWithDetail[] }) {
  function add() {
    const entries = schedule_entries.value
    const dose_description = pack_doses[entries.length % pack_doses.length]?.description ?? null
    schedule_entries.value = [...entries, newScheduleEntry({ ...BLANK_SCHEDULE, dose_description })]
  }

  return (
    <div>
      <Button
        id='medication-modal-add-schedule'
        type='button'
        variant='ghostlink'
        size='sm'
        left_icon={<PlusIcon className='h-4 w-4' />}
        onClick={add}
      >
        Add schedule
      </Button>
    </div>
  )
}
