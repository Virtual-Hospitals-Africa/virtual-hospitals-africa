import { useSignal } from '@preact/signals'
import { Button } from '../../components/library/Button.tsx'
import { CancelSave } from '../../components/library/modals/CancelSave.tsx'
import { isPrescriptionFrequency, PrescriptionFrequencies } from '../../shared/medications.ts'
import {
  DURATION_UNITS,
  DurationUnits,
  PrescribableMedication,
  PrescriptionPostBody,
  PrescriptionSchedule,
  PrescriptionToEnter,
  toPrescribe,
} from '../../shared/consultation/prescriptions.ts'
import capitalize from '../../util/capitalize.ts'
import entries from '../../util/entries.ts'
import { DateInput } from '../form/inputs/date.tsx'
import { Select } from '../form/inputs/select.tsx'
import { TextInput } from '../form/inputs/text.tsx'
import { TextArea } from '../form/inputs/textarea.tsx'
import { StandardModal, StandardModalForm } from '../StandardModal.tsx'
import { SearchModal } from './SearchModal.tsx'
import { useSave } from './useSave.ts'

type AddPrescriptionProps = {
  search_route: string
  prescriptions_route: string
  save_route: string
  today: string
  editing: PrescriptionToEnter | null
}

type ScheduleEntry = {
  dosage: string
  frequency: string
  duration: string
  duration_units: DurationUnits
  start_date: string
}

function asEntry({ dosage, frequency, duration, duration_units, start_date }: PrescriptionSchedule): ScheduleEntry {
  return { dosage: String(dosage), frequency, duration: duration ? String(duration) : '', duration_units, start_date }
}

function ScheduleFields({ index, entry, dosage_units, onChange }: {
  index: number
  entry: ScheduleEntry
  dosage_units: string
  onChange(changed: Partial<ScheduleEntry>): void
}) {
  const id = `prescription-schedule-${index}`
  const indefinitely = entry.duration_units === 'indefinitely'
  return (
    <fieldset id={id} className='flex flex-col gap-3 rounded-md border border-gray-200 p-3'>
      <legend className='sr-only'>Schedule</legend>
      <h3 className='text-sm font-semibold leading-5 text-gray-900'>Schedule</h3>
      <TextInput
        name={null}
        id={`${id}-dosage`}
        label='Dosage'
        inputmode='decimal'
        pattern='\d*(\.\d+)?'
        suffix={dosage_units}
        value={entry.dosage}
        required
        onInput={(event) => onChange({ dosage: event.currentTarget.value })}
      />
      <Select
        name={null}
        id={`${id}-frequency`}
        label='Frequency'
        required
        onChange={(event) => onChange({ frequency: event.currentTarget.value })}
      >
        <option value=''>Select</option>
        {entries(PrescriptionFrequencies).map(([frequency, label]) => (
          <option key={frequency} value={frequency} selected={frequency === entry.frequency}>{capitalize(label, { just_first: true })}</option>
        ))}
      </Select>
      <div className='flex gap-2'>
        {!indefinitely && (
          <TextInput
            name={null}
            id={`${id}-duration`}
            label='Duration'
            inputmode='numeric'
            pattern='\d+'
            value={entry.duration}
            required
            onInput={(event) => onChange({ duration: event.currentTarget.value })}
          />
        )}
        <Select
          name={null}
          id={`${id}-duration-units`}
          label={indefinitely ? 'Duration' : 'Unit'}
          required
          onChange={(event) => {
            const { value } = event.currentTarget
            onChange({ duration_units: DURATION_UNITS.find((units) => units === value) ?? 'days' })
          }}
        >
          {DURATION_UNITS.map((units) => <option key={units} value={units} selected={units === entry.duration_units}>{units}</option>)}
        </Select>
      </div>
      <DateInput
        name={null}
        id={`${id}-start-date`}
        label='Start date'
        value={entry.start_date}
        required
        onInput={(event) => onChange({ start_date: event.currentTarget.value })}
      />
    </fieldset>
  )
}

function PrescriptionModalContents({ prescription, today, onSave, onCancel }: {
  prescription: PrescriptionToEnter
  today: string
  onSave(body: PrescriptionPostBody): void
  onCancel(): void
}) {
  const { medication_id, patient_medication_id, name, forms } = prescription
  const blank_schedule: ScheduleEntry = { dosage: '', frequency: '', duration: '', duration_units: 'days', start_date: today }
  const form = useSignal(prescription.form ?? (forms.length === 1 ? forms.at(0)?.form ?? '' : ''))
  const strength = useSignal(prescription.strength ?? '')
  const schedules = useSignal(prescription.schedules.length ? prescription.schedules.map(asEntry) : [blank_schedule])
  const taken_for = useSignal(prescription.taken_for ?? '')
  const notes = useSignal(prescription.notes ?? '')
  const chosen_form = forms.find((option) => option.form === form.value)
  const dosage_units = chosen_form?.dosage_units ?? 'dose'

  function changeSchedule(changed_index: number, changed: Partial<ScheduleEntry>) {
    schedules.value = schedules.value.map((entry, index) => index === changed_index ? { ...entry, ...changed } : entry)
  }

  return (
    <StandardModalForm
      id='prescription-form'
      title={`${patient_medication_id ? 'Edit' : 'Prescribe'} ${name}`}
      onSubmit={() =>
        onSave({
          medication_id,
          patient_medication_id,
          form: form.value || null,
          strength: strength.value || null,
          schedules: schedules.value.flatMap(({ dosage, frequency, duration, duration_units, start_date }) =>
            isPrescriptionFrequency(frequency)
              ? [{
                dosage: Number(dosage),
                dosage_units,
                frequency,
                duration: duration_units === 'indefinitely' ? null : Number(duration),
                duration_units,
                start_date,
              }]
              : []
          ),
          taken_for: taken_for.value || null,
          notes: notes.value || null,
        })}
      footer={<CancelSave save_id='prescription-modal-save' onCancel={onCancel} />}
    >
      {!!forms.length && (
        <Select
          name={null}
          id='prescription-form-form'
          label='Form'
          required
          onChange={(event) => {
            form.value = event.currentTarget.value
            strength.value = ''
          }}
        >
          <option value=''>Select</option>
          {forms.map((option) => <option key={option.form} value={option.form} selected={option.form === form.value}>{option.form}</option>)}
        </Select>
      )}
      {chosen_form?.route && (
        <p className='flex justify-between text-sm leading-5'>
          <span className='text-gray-400'>Route</span>
          <span className='font-medium text-gray-800'>{chosen_form.route}</span>
        </p>
      )}
      {!!chosen_form?.strengths.length && (
        <Select
          name={null}
          id='prescription-form-strength'
          label='Strength'
          required
          onChange={(event) => strength.value = event.currentTarget.value}
        >
          <option value=''>Select</option>
          {chosen_form.strengths.map((option) => <option key={option} value={option} selected={option === strength.value}>{option}</option>)}
        </Select>
      )}
      {schedules.value.map((entry, index) => (
        <ScheduleFields
          key={index}
          index={index}
          entry={entry}
          dosage_units={dosage_units}
          onChange={(changed) => changeSchedule(index, changed)}
        />
      ))}
      <button
        type='button'
        id='prescription-add-schedule'
        className='w-max text-sm font-medium leading-5 text-gray-600 hover:text-gray-800'
        onClick={() => schedules.value = [...schedules.value, blank_schedule]}
      >
        + Add schedule
      </button>
      <TextInput
        name={null}
        id='prescription-form-taken-for'
        label='Taken for'
        value={taken_for.value}
        onInput={(event) => taken_for.value = event.currentTarget.value}
      />
      <TextArea name={null} label='Notes' value={notes.value} onInput={(event) => notes.value = event.currentTarget.value} />
    </StandardModalForm>
  )
}

export default function AddPrescription({ search_route, prescriptions_route, save_route, today, editing }: AddPrescriptionProps) {
  const searching = useSignal(false)
  const prescription = useSignal(editing)
  const save = useSave({
    then_visit: prescriptions_route,
    onFailure() {
      prescription.value = null
    },
  })

  return (
    <>
      <Button id='add-prescription' type='button' size='sm' className='px-4!' onClick={() => searching.value = true}>+ Add</Button>
      <SearchModal<PrescribableMedication>
        open={searching.value}
        title='Prescribe medication'
        placeholder='Search medications'
        search_route={search_route}
        onClose={() => searching.value = false}
        onSelect={(medication) => {
          searching.value = false
          prescription.value = toPrescribe(medication)
        }}
      />
      <StandardModal open={!!prescription.value} onClose={() => prescription.value = null}>
        {prescription.value && (
          <PrescriptionModalContents
            prescription={prescription.value}
            today={today}
            onSave={(body) => save(save_route, body)}
            onCancel={() => prescription.value = null}
          />
        )}
      </StandardModal>
    </>
  )
}
