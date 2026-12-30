import { z } from 'zod'
import { positive_decimal } from '../../util/validators.ts'
import { VITAL_MEASUREMENTS_UNITS, VitalMeasurement } from '../vitals.ts'

/*
  What can be measured during a consultation, under the names the records then display. Blood
  pressure is one measurement here though it makes a record for each of its halves.
*/
export const CONSULTATION_MEASUREMENTS = [
  { vital: 'temperature' as const, name: 'Temperature', also_known_as: ['fever'] },
  { vital: 'heart_rate' as const, name: 'Pulse', also_known_as: ['heart rate'] },
  { vital: 'respiratory_rate' as const, name: 'Respiratory rate', also_known_as: ['breathing rate'] },
  { vital: 'blood_pressure' as const, name: 'Blood pressure', also_known_as: ['bp', 'systolic', 'diastolic'] },
  { vital: 'blood_oxygen_saturation' as const, name: 'Hemoglobin saturation with oxygen', also_known_as: ['spo2', 'oxygen saturation'] },
  { vital: 'blood_glucose' as const, name: 'Blood glucose status', also_known_as: ['blood sugar'] },
  { vital: 'height' as const, name: 'Height', also_known_as: [] },
  { vital: 'weight' as const, name: 'Weight', also_known_as: [] },
  { vital: 'midarm_circumference' as const, name: 'Mid upper arm circumference', also_known_as: ['muac'] },
  { vital: 'triceps_skinfold' as const, name: 'Triceps skin fold thickness', also_known_as: [] },
  { vital: 'head_circumference' as const, name: 'Head circumference', also_known_as: [] },
]

export type ConsultationMeasurement = typeof CONSULTATION_MEASUREMENTS[number]['vital']

export type ConsultationMeasurementSearchResult = {
  name: string
  description: 'observable entity'
  vital: ConsultationMeasurement
}

export function searchConsultationMeasurements(search: string): ConsultationMeasurementSearchResult[] {
  const query = search.trim().toLowerCase()
  if (!query) return []
  return CONSULTATION_MEASUREMENTS
    .filter(({ name, also_known_as }) => [name, ...also_known_as].some((term) => term.toLowerCase().includes(query)))
    .map(({ vital, name }) => ({ vital, name, description: 'observable entity' as const }))
}

export function consultationMeasurementUnits(vital: ConsultationMeasurement) {
  return VITAL_MEASUREMENTS_UNITS[vital === 'blood_pressure' ? 'blood_pressure_systolic' : vital]
}

export type ConsultationMeasurementPostBody = z.input<typeof ConsultationMeasurementSchema>

export const ConsultationMeasurementSchema = z.object({
  vital: z.enum(CONSULTATION_MEASUREMENTS.map(({ vital }) => vital)),
  value: positive_decimal.optional(),
  systolic: positive_decimal.optional(),
  diastolic: positive_decimal.optional(),
  altered_record_id: z.string().uuid().optional(),
})

// The records a measurement makes, an absent value being one that was needed but not given
export function measurementsPosted(
  { vital, value, systolic, diastolic }: z.output<typeof ConsultationMeasurementSchema>,
) {
  const measured: { vital: VitalMeasurement; value: typeof value }[] = vital === 'blood_pressure'
    ? [{ vital: 'blood_pressure_systolic', value: systolic }, { vital: 'blood_pressure_diastolic', value: diastolic }]
    : [{ vital, value }]
  return measured
}
