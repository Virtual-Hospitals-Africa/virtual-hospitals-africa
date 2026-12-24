import { assert } from 'std/assert/assert.ts'
import { TrxOrDb } from '../../types.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { patient_triage } from '../../db/models/patient_triage.ts'
import { SATS_2023_RULE_NAME } from '../../shared/sats.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { TriageLevel } from '../../shared/priorities.ts'
import assertLength from '../../util/assertLength.ts'
import type { TestEncounterRelativeToHealthWorker } from './workflows.ts'

// Triages the encounter at the level, as the system does for a warning sign found.
// The level stands while the finding it evaluates is still valid.
export async function triageOn(
  trx: TrxOrDb,
  { patient_id, patient_encounter_id, employee }: TestEncounterRelativeToHealthWorker,
  triage_level: TriageLevel,
  finding: string,
) {
  const inserted = await patient_findings.insertMany(trx, {
    patient_id,
    patient_encounter_id,
    patient_encounter_employee_id: employee.patient_encounter_employee_id,
    employment_id: employee.employee_id,
    patient_age_determination: 'adult',
    procedure: {
      create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
    },
    findings: [finding],
  })
  const [record, ...others] = inserted.findings
  assert(record)
  assertLength(others, 0)
  await patient_triage.insertLevel(trx, {
    patient_id,
    patient_encounter_id,
    by_system: true,
    rule_id: SATS_2023_RULE_NAME,
    triage_level,
    evaluates_record_ids: [record.id],
  })
  return { record_id: record.id, procedure_id: inserted.procedure_id }
}
