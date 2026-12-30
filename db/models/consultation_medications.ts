import { ConsultationMedication, selfReported } from '../../shared/consultation/prescriptions.ts'
import type { TrxOrDb } from '../../types.ts'
import { prescriptions } from './dummy/prescriptions.ts'
import { patient_medications } from './patient_medications.ts'

type PatientSearch = { patient_id: string; health_worker_id: string }

// What the patient takes: what they are prescribed, then what they told us
export const consultation_medications = {
  async findAll(trx: TrxOrDb, { patient_id, health_worker_id }: PatientSearch): Promise<ConsultationMedication[]> {
    const [prescribed, self_reported] = await Promise.all([
      prescriptions.findAll(trx, { patient_id }),
      patient_medications.findAll(trx, { patient_id, health_worker_id }),
    ])
    return [...prescribed, ...self_reported.map(selfReported)]
  },
  async getById(trx: TrxOrDb, { id, ...search }: PatientSearch & { id: string }): Promise<ConsultationMedication | null> {
    const medications = await consultation_medications.findAll(trx, search)
    return medications.find((medication) => medication.id === id) ?? null
  },
}
