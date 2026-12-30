import { CONSULTATION } from '../../shared/snomed_concepts.ts'
import { VITAL_MEASUREMENTS_SNOMED_CONCEPTS } from '../../shared/vitals.ts'
import { RenderedFindingRelativeToHealthWorker, RenderedPatientEncounter, TrxOrDbOrQueryCreator } from '../../types.ts'
import { assertOr403, assertOr404 } from '../../util/assertOr.ts'
import { exists } from '../../util/exists.ts'
import { patient_findings } from './patient_findings.ts'
import { patient_record_providers } from './patient_record_providers.ts'
import { takenTogether } from './this_visit_findings.ts'

type RecordSearch = {
  encounter: RenderedPatientEncounter
  health_worker_id: string
  record_id: string
}

// Findings are edited by whoever recorded them, during the consultation they recorded them in
export function canEditDuringConsultation(
  record: RenderedFindingRelativeToHealthWorker,
  encounter: RenderedPatientEncounter,
) {
  return !!record.provider.is_me &&
    record.patient_encounter_id === encounter.patient_encounter_id &&
    record.as_part_of_procedure.specific_snomed_concept_id === CONSULTATION.id
}

// A finding is of the patient, so whoever sees it was entered in error can remove it, unlike an evaluation
export function canRemoveDuringConsultation(
  record: RenderedFindingRelativeToHealthWorker,
  encounter: RenderedPatientEncounter,
) {
  return record.patient_encounter_id === encounter.patient_encounter_id
}

type FindingWithDiastolic = {
  finding: RenderedFindingRelativeToHealthWorker
  diastolic: RenderedFindingRelativeToHealthWorker | null
}

// A blood pressure is known by its systolic half, so comes with its diastolic
async function withDiastolic(
  trx: TrxOrDbOrQueryCreator,
  { encounter }: RecordSearch,
  finding: RenderedFindingRelativeToHealthWorker,
): Promise<FindingWithDiastolic> {
  if (finding.specific_snomed_concept_id !== VITAL_MEASUREMENTS_SNOMED_CONCEPTS.blood_pressure_systolic.id) {
    return { finding, diastolic: null }
  }

  const diastolics = await patient_findings.findAll(trx, {
    patient_id: encounter.patient.id,
    patient_encounter_id: encounter.patient_encounter_id,
    specific_snomed_concept_id: VITAL_MEASUREMENTS_SNOMED_CONCEPTS.blood_pressure_diastolic.id,
  })
  const diastolic = diastolics.find((diastolic) => takenTogether(finding, diastolic))
  assertOr404(diastolic, `No diastolic blood pressure was recorded with ${finding.id}`)
  return { finding, diastolic: { ...diastolic, provider: finding.provider } }
}

export const consultation_findings = {
  // Those recorded absent this encounter
  async negatives(
    trx: TrxOrDbOrQueryCreator,
    { encounter, health_worker_id }: Omit<RecordSearch, 'record_id'>,
  ): Promise<RenderedFindingRelativeToHealthWorker[]> {
    const findings = await patient_findings.findAll(trx, {
      patient_id: encounter.patient.id,
      patient_encounter_id: encounter.patient_encounter_id,
      include_negative: true,
    })
    return patient_record_providers.hydrateIntermediateRecords(trx, {
      records: findings.filter((finding) => finding.existence === 'No'),
      encounter,
      health_worker_id,
    })
  },
  async get(
    trx: TrxOrDbOrQueryCreator,
    { encounter, health_worker_id, record_id }: RecordSearch,
  ): Promise<RenderedFindingRelativeToHealthWorker> {
    const finding = await patient_findings.getById(trx, record_id, {
      patient_id: encounter.patient.id,
      include_negative: true,
    })
    const [hydrated] = await patient_record_providers.hydrateIntermediateRecords(trx, { records: [finding], health_worker_id })
    return exists(hydrated)
  },
  async getEditable(trx: TrxOrDbOrQueryCreator, search: RecordSearch): Promise<FindingWithDiastolic> {
    const finding = await consultation_findings.get(trx, search)
    assertOr403(canEditDuringConsultation(finding, search.encounter), 'Only a finding you recorded during this consultation can be edited')
    return withDiastolic(trx, search, finding)
  },
  async getRemovable(trx: TrxOrDbOrQueryCreator, search: RecordSearch): Promise<FindingWithDiastolic> {
    const finding = await consultation_findings.get(trx, search)
    assertOr403(canRemoveDuringConsultation(finding, search.encounter), 'Only a finding recorded during this visit can be removed')
    return withDiastolic(trx, search, finding)
  },
}
