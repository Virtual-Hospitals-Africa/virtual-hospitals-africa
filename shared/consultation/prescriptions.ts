import z from 'zod'
import type { RenderedPatientMedication } from '../../types.ts'
import compact from '../../util/compact.ts'
import { date_regex } from '../../util/date.ts'
import capitalize from '../../util/capitalize.ts'
import { isPrescriptionFrequency, PrescriptionFrequency, strengthsDisplay } from '../medications.ts'

export const DURATION_UNITS = ['days', 'weeks', 'months', 'indefinitely'] as const
export type DurationUnits = typeof DURATION_UNITS[number]

const PrescriptionScheduleSchema = z.object({
  dosage: z.coerce.number().positive(),
  dosage_units: z.string().min(1),
  frequency: z.custom<PrescriptionFrequency>((value) => typeof value === 'string' && isPrescriptionFrequency(value)),
  // Not given when it is taken indefinitely
  duration: z.coerce.number().int().positive().nullish(),
  duration_units: z.enum(DURATION_UNITS),
  start_date: z.string().regex(date_regex),
})

export const PrescriptionSchema = z.object({
  // One of these: the medication newly prescribed, or the entry in the patient's medications being edited
  medication_id: z.string().uuid().nullish(),
  patient_medication_id: z.string().uuid().nullish(),
  form: z.string().nullish(),
  strength: z.string().nullish(),
  schedules: PrescriptionScheduleSchema.array().min(1),
  taken_for: z.string().nullish(),
  notes: z.string().nullish(),
})

export type PrescriptionPostBody = z.infer<typeof PrescriptionSchema>

export type PrescriptionSchedule = PrescriptionPostBody['schedules'][number]

export const StopMedicationSchema = z.object({ patient_medication_id: z.string().uuid() })

export type MedicationForm = {
  form: string
  route: string | null
  strengths: string[]
  dosage_units: string
}

// What can be prescribed
export type PrescribableMedication = {
  id: string
  name: string
  description: string
  forms: MedicationForm[]
}

export type PrescriptionToEnter = {
  medication_id: string | null
  patient_medication_id: string | null
  name: string
  forms: MedicationForm[]
  form: string | null
  strength: string | null
  schedules: PrescriptionSchedule[]
  taken_for: string | null
  notes: string | null
}

// A medication the patient takes, prescribed or as they told us
export type ConsultationMedication = {
  id: string
  title: string
  schedule: string | null
  taken_for: string | null
  notes: string | null
  started: string | null
  stopped_at: string | null
  to_enter: PrescriptionToEnter
  // The record of the patient saying they take it, null when it is prescribed
  self_reported: RenderedPatientMedication | null
  prescribed: null | {
    by: string
    organization_name: string
    at: string
  }
}

export function toPrescribe({ id, name, forms }: PrescribableMedication): PrescriptionToEnter {
  return {
    medication_id: id,
    patient_medication_id: null,
    name,
    forms,
    form: null,
    strength: null,
    schedules: [],
    taken_for: null,
    notes: null,
  }
}

function durationUnits(units: string): DurationUnits {
  return DURATION_UNITS.find((duration_units) => duration_units === `${units}s`) ?? 'days'
}

function formOf({ in_full, taking_medication }: RenderedPatientMedication): MedicationForm | null {
  if (!in_full.form) return null
  const { doses } = in_full
  const dosage_units = taking_medication.schedules.flatMap(({ dosage }) => dosage ? [dosage.units] : []).at(0)
  return {
    form: capitalize(in_full.form, { just_first: true }),
    route: in_full.intended_site,
    strengths: doses && 'strengths' in doses ? [strengthsDisplay(doses)] : [],
    dosage_units: dosage_units ?? 'dose',
  }
}

export function selfReported(medication: RenderedPatientMedication): ConsultationMedication {
  const { id, displays, lines, in_full, taking_medication } = medication
  const { taken_for, notes, schedules } = taking_medication
  const form = formOf(medication)
  const taken_for_name = taken_for?.snomed_concept.name ?? null
  return {
    id,
    title: displays.full,
    schedule: lines.schedule.join('. ') || null,
    taken_for: taken_for_name,
    notes,
    started: schedules.at(0)?.start ?? null,
    stopped_at: null,
    self_reported: medication,
    prescribed: null,
    to_enter: {
      medication_id: null,
      patient_medication_id: id,
      name: in_full.brand?.name ?? lines.title,
      forms: compact([form]),
      form: form?.form ?? null,
      strength: form?.strengths.at(0) ?? null,
      schedules: schedules.flatMap(({ dosage, frequency, duration, start }) => {
        if (!dosage || typeof frequency !== 'string') return []
        return [{
          dosage: dosage.value,
          dosage_units: dosage.units,
          frequency,
          duration: duration?.value ?? null,
          duration_units: duration ? durationUnits(duration.units) : 'indefinitely' as const,
          start_date: start ?? '',
        }]
      }),
      taken_for: taken_for_name,
      notes,
    },
  }
}
