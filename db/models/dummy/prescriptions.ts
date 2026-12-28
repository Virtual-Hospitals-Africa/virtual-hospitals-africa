import type { ConsultationMedication, MedicationForm, PrescribableMedication } from '../../../shared/consultation/prescriptions.ts'
import type { TrxOrDb } from '../../../types.ts'
import { exists } from '../../../util/exists.ts'
import { todayISOInJohannesburg } from '../../../util/date.ts'
import { searchDummy } from './_search.ts'

const CAPSULE: MedicationForm = { form: 'Capsule', route: 'Oral', strengths: ['250 mg', '500 mg'], dosage_units: 'capsule' }
const TABLET: MedicationForm = { form: 'Tablet', route: 'Oral', strengths: ['200 mg', '400 mg'], dosage_units: 'tablet' }

const PRESCRIBABLE: PrescribableMedication[] = [
  {
    id: 'a0000000-0000-4000-8000-000000000001',
    name: 'Amoxicillin',
    description: 'Generic',
    forms: [CAPSULE, { form: 'Suspension', route: 'Oral', strengths: ['125 mg/5 mL', '250 mg/5 mL'], dosage_units: 'mL' }],
  },
  { id: 'a0000000-0000-4000-8000-000000000002', name: 'Amoxil', description: 'Amoxicillin', forms: [CAPSULE] },
  { id: 'a0000000-0000-4000-8000-000000000003', name: 'Moxypen', description: 'Amoxicillin', forms: [CAPSULE] },
  {
    id: 'a0000000-0000-4000-8000-000000000004',
    name: 'Augmentin',
    description: 'Amoxicillin + clavulanic acid',
    forms: [{ form: 'Tablet', route: 'Oral', strengths: ['500 mg + 125 mg', '875 mg + 125 mg'], dosage_units: 'tablet' }],
  },
  { id: 'a0000000-0000-4000-8000-000000000005', name: 'Ibuprofen', description: 'Generic', forms: [TABLET] },
  {
    id: 'a0000000-0000-4000-8000-000000000006',
    name: 'Metformin',
    description: 'Generic',
    forms: [{ ...TABLET, strengths: ['500 mg', '850 mg'] }],
  },
  {
    id: 'a0000000-0000-4000-8000-000000000007',
    name: 'Paracetamol',
    description: 'Generic',
    forms: [{ ...TABLET, strengths: ['500 mg'] }],
  },
]

function prescribable(name: string) {
  return exists(PRESCRIBABLE.find((medication) => medication.name === name))
}

function prescribedNow() {
  return { by: 'Sister Jane Smith', organization_name: 'Hillbrow Community Clinic', at: new Date().toISOString() }
}

function amoxicillin(): ConsultationMedication {
  const id = 'b0000000-0000-4000-8000-000000000001'
  const { name, forms } = prescribable('Amoxicillin')
  return {
    id,
    title: 'Amoxicillin 500 mg capsule',
    schedule: '1 capsule three times daily for 5 days',
    taken_for: 'Lower respiratory tract infection',
    notes: 'Take with food',
    started: null,
    stopped_at: null,
    self_reported: null,
    prescribed: prescribedNow(),
    to_enter: {
      medication_id: null,
      patient_medication_id: id,
      name,
      forms,
      form: 'Capsule',
      strength: '500 mg',
      schedules: [{
        dosage: 1,
        dosage_units: 'capsule',
        frequency: 'tds',
        duration: 5,
        duration_units: 'days',
        start_date: todayISOInJohannesburg(),
      }],
      taken_for: 'Lower respiratory tract infection',
      notes: 'Take with food',
    },
  }
}

function ibuprofen(): ConsultationMedication {
  const id = 'b0000000-0000-4000-8000-000000000002'
  const { name, forms } = prescribable('Ibuprofen')
  const prescribed = prescribedNow()
  return {
    id,
    title: 'Ibuprofen 400 mg tablet',
    schedule: '1 tablet twice daily for 3 days',
    taken_for: 'Fever',
    notes: null,
    started: null,
    stopped_at: prescribed.at,
    self_reported: null,
    prescribed,
    to_enter: {
      medication_id: null,
      patient_medication_id: id,
      name,
      forms,
      form: 'Tablet',
      strength: '400 mg',
      schedules: [{
        dosage: 1,
        dosage_units: 'tablet',
        frequency: 'bd',
        duration: 3,
        duration_units: 'days',
        start_date: todayISOInJohannesburg(),
      }],
      taken_for: 'Fever',
      notes: null,
    },
  }
}

// Stands in for prescriptions until there is a model of them. Every patient has the same ones and none can be added.
export const prescriptions = {
  findAll(_trx: TrxOrDb, _search: { patient_id: string }): Promise<ConsultationMedication[]> {
    return Promise.resolve([amoxicillin(), ibuprofen()])
  },
  getPrescribable(_trx: TrxOrDb, { id }: { id: string }): Promise<PrescribableMedication | null> {
    return Promise.resolve(PRESCRIBABLE.find((medication) => medication.id === id) ?? null)
  },
  search(_trx: TrxOrDb, search_terms: { search?: string }) {
    return searchDummy(PRESCRIBABLE, search_terms)
  },
}
