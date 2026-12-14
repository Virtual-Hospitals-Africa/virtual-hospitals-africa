import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { additional_tasks } from '../../db/models/additional_tasks.ts'
import { system_priority_evaluations } from '../../db/models/system_priority_evaluations.ts'
import { system_diagnosis_rules } from '../../db/models/system_diagnosis_rules.ts'
import { markFindingEnteredInError, RECORD_NOW_INVALID } from '../../db/models/patient_records_base.ts'
import { rule_reconciliation } from '../../db/models/rule_reconciliation.ts'
import { rules_with_evidence } from '../../db/models/rules_with_evidence.ts'
import { patient_triage } from '../../db/models/patient_triage.ts'
import { SATS_2023_RULE_NAME } from '../../shared/sats.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { RuleRunnerInput } from '../../types.ts'
import assertLength from '../../util/assertLength.ts'

/*
  What the system did by rule is done once, and reconciled with the rules when a record it
  stood on is retracted: kept while a rule still supports it, invalidated once none does, and
  what newly applies is done (rule_effects.alreadyPresent, rule_reconciliation).
*/

type Encounter = Awaited<ReturnType<typeof insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest>>

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

// Inserts one finding as the warning signs step does, returning its record and procedure
async function insertFinding(encounter: Encounter, s_expression: string) {
  const { employee, patient_id, patient_encounter_id } = encounter
  const inserted = await patient_findings.insertMany(db, {
    patient_id,
    patient_encounter_id,
    patient_encounter_employee_id: employee.patient_encounter_employee_id,
    employment_id: employee.employee_id,
    patient_age_determination: 'adult',
    procedure: {
      create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
    },
    findings: [s_expression],
  })
  assertLength(inserted.findings, 1)
  return { record: inserted.findings[0], procedure_id: inserted.procedure_id }
}

function ruleRunnerInput({ patient_id, patient_encounter_id }: Encounter, records: RuleRunnerInput['records']): RuleRunnerInput {
  return { listener_id: 'test', listener_name: 'test', patient_id, patient_encounter_id, patient_age_determination: 'adult', records }
}

// Enters the record in error as the mark_as_error route does, then reconciles
async function retract(encounter: Encounter, { record_id, procedure_id }: { record_id: string; procedure_id: string }) {
  const { employee, patient_id, patient_encounter_id } = encounter
  const marked = await markFindingEnteredInError(db, {
    patient_id,
    patient_encounter_id,
    employment_id: employee.employee_id,
    procedure_id,
    record_id,
  })
  assert(marked)
  return rule_reconciliation.reconcileAfterRetraction(db, {
    patient_id,
    patient_encounter_id,
    patient_age_determination: 'adult',
    retracted_record_ids: [record_id],
  })
}

/*
  The still-valid evaluations the rule made for the patient. Invalidating one is attributed to
  the same rule, so those evaluations are left out.
*/
async function effectsOf(patient_id: string, rule_id: string): Promise<string[]> {
  const rows = await db.selectFrom('patient_evaluations')
    .innerJoin('patient_records', 'patient_records.id', 'patient_evaluations.id')
    .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_evaluations.id')
    .where('patient_records.patient_id', '=', patient_id)
    .where('patient_evaluations.rule_id', '=', rule_id)
    .where('patient_records.specific_snomed_concept_id', 'not in', Object.values(RECORD_NOW_INVALID).map((concept) => concept.id))
    .select('patient_evaluations.id')
    .execute()
  return rows.map((row) => row.id)
}

async function isRelated(source_id: string, destination_id: string): Promise<boolean> {
  const row = await db.selectFrom('patient_record_relations')
    .where('source_id', '=', source_id)
    .where('destination_id', '=', destination_id)
    .select('id')
    .executeTakeFirst()
  return !!row
}

const DISPLAY_GUIDANCE_FOR_BITES = 'Display medical guidance for Bites'
const INSECT_BITE = '(clinical_finding (snomed_concept "Insect bite - wound" "disorder"))'

const URGENT_BITE_WITH_MUSCLE_WEAKNESS = 'Urgent: bite/sting with muscle weakness'
const BITE = '(clinical_finding (snomed_concept "Bite - wound" "disorder"))'
const MUSCLE_WEAKNESS = '(clinical_finding (snomed_concept "Muscle weakness" "finding"))'

/*
  Diagnose probable acute bronchitis needs a cough with onset in the last 2 weeks, a common cold,
  a No to recurrent cough, to crackles and to bronchial breathing, and one of tight chest, chest
  pain or productive cough
*/
const DIAGNOSE_ACUTE_BRONCHITIS = 'Diagnose probable acute bronchitis (short cough, recent cold)'
const PRODUCTIVE_COUGH = '(clinical_finding (snomed_concept "Productive cough" "finding"))'
const CHEST_PAIN = '(clinical_finding (snomed_concept "Chest pain" "finding"))'
const RECURRENT_COUGH = '(clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))'

// All of acute bronchitis but the chest symptom, returning the records inserted
function insertAllButTheChestSymptomOfAcuteBronchitis(encounter: Encounter) {
  return Promise.all([
    `(clinical_finding (snomed_concept "Cough" "finding") (event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(24 * 7)}"))`,
    '(clinical_finding (snomed_concept "Common cold" "disorder"))',
    `(no ${RECURRENT_COUGH})`,
    '(no (clinical_finding (snomed_concept "Respiratory crackles" "finding")))',
    '(no (clinical_finding (snomed_concept "Bronchial breathing" "finding")))',
  ].map((s_expression) => insertFinding(encounter, s_expression).then(({ record }) => record)))
}

const ANAPHYLAXIS_TASK = 'Check for anaphylaxis'
const ITCHING_SUDDEN_ONSET = '(clinical_finding (snomed_concept "Itching" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))'

describeParallel('reconciling what rules did', () => {
  afterAll(() => db.destroy())

  itParallel('does not insert a task again when another record touches the rule that made it', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const first = await insertFinding(encounter, INSECT_BITE)
    await additional_tasks.insertTasksIfNotAlreadyIdentified(db, ruleRunnerInput(encounter, [first.record]))
    assertLength(await effectsOf(encounter.patient_id, DISPLAY_GUIDANCE_FOR_BITES), 1)

    const second = await insertFinding(encounter, INSECT_BITE)
    await additional_tasks.insertTasksIfNotAlreadyIdentified(db, ruleRunnerInput(encounter, [second.record]))

    assertLength(await effectsOf(encounter.patient_id, DISPLAY_GUIDANCE_FOR_BITES), 1)
  })

  itParallel('invalidates a priority once the only record it stood on is entered in error', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const bite = await insertFinding(encounter, BITE)
    const weakness = await insertFinding(encounter, MUSCLE_WEAKNESS)
    await system_priority_evaluations.insertSystemPriorityEvaluationsIfNotAlreadyIdentified(db, ruleRunnerInput(encounter, [bite.record, weakness.record]))
    assertLength(await effectsOf(encounter.patient_id, URGENT_BITE_WITH_MUSCLE_WEAKNESS), 1)

    await retract(encounter, { record_id: weakness.record.id, procedure_id: weakness.procedure_id })

    assertEquals(await effectsOf(encounter.patient_id, URGENT_BITE_WITH_MUSCLE_WEAKNESS), [])
  })

  // How brief history retracts the records an answer replaces
  itParallel('invalidates a priority when records it stood on are entered in error together', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const bite = await insertFinding(encounter, BITE)
    const weakness = await insertFinding(encounter, MUSCLE_WEAKNESS)
    await system_priority_evaluations.insertSystemPriorityEvaluationsIfNotAlreadyIdentified(db, ruleRunnerInput(encounter, [bite.record, weakness.record]))
    assertLength(await effectsOf(encounter.patient_id, URGENT_BITE_WITH_MUSCLE_WEAKNESS), 1)

    await rule_reconciliation.enterInError(db, {
      patient_id: encounter.patient_id,
      patient_encounter_id: encounter.patient_encounter_id,
      patient_age_determination: 'adult',
      employment_id: encounter.employee.employee_id,
      procedure_id: weakness.procedure_id,
      altered_record_ids: [weakness.record.id],
    })

    assertEquals(await effectsOf(encounter.patient_id, URGENT_BITE_WITH_MUSCLE_WEAKNESS), [])
  })

  itParallel('keeps a diagnosis another record still supports, relating it to that record', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const records = await insertAllButTheChestSymptomOfAcuteBronchitis(encounter)
    const productive_cough = await insertFinding(encounter, PRODUCTIVE_COUGH)
    await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(db, ruleRunnerInput(encounter, [...records, productive_cough.record]))
    const [diagnosis_id, ...others] = await effectsOf(encounter.patient_id, DIAGNOSE_ACUTE_BRONCHITIS)
    assert(diagnosis_id, 'acute bronchitis was not diagnosed')
    assertEquals(others, [])

    // Recorded after the diagnosis, so not among its evidence yet
    const chest_pain = await insertFinding(encounter, CHEST_PAIN)
    assert(!await isRelated(diagnosis_id, chest_pain.record.id))

    await retract(encounter, { record_id: productive_cough.record.id, procedure_id: productive_cough.procedure_id })

    assertEquals(await effectsOf(encounter.patient_id, DIAGNOSE_ACUTE_BRONCHITIS), [diagnosis_id])
    assert(await isRelated(diagnosis_id, chest_pain.record.id), 'the kept diagnosis is not related to the chest pain supporting it')
  })

  itParallel('invalidates a diagnosis no rule supports once a record it stood on is entered in error', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const records = await insertAllButTheChestSymptomOfAcuteBronchitis(encounter)
    const productive_cough = await insertFinding(encounter, PRODUCTIVE_COUGH)
    await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(db, ruleRunnerInput(encounter, [...records, productive_cough.record]))
    assertLength(await effectsOf(encounter.patient_id, DIAGNOSE_ACUTE_BRONCHITIS), 1)

    await retract(encounter, { record_id: productive_cough.record.id, procedure_id: productive_cough.procedure_id })

    assertEquals(await effectsOf(encounter.patient_id, DIAGNOSE_ACUTE_BRONCHITIS), [])
  })

  itParallel('applies a rule needing a No once the Yes that made the No obsolete is entered in error', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const records = await insertAllButTheChestSymptomOfAcuteBronchitis(encounter)
    const productive_cough = await insertFinding(encounter, PRODUCTIVE_COUGH)
    // Recorded after the No to recurrent cough, so it makes that No obsolete
    const recurrent_cough = await insertFinding(encounter, RECURRENT_COUGH)
    await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
      db,
      ruleRunnerInput(encounter, [...records, productive_cough.record, recurrent_cough.record]),
    )
    assertEquals(await effectsOf(encounter.patient_id, DIAGNOSE_ACUTE_BRONCHITIS), [])

    await retract(encounter, { record_id: recurrent_cough.record.id, procedure_id: recurrent_cough.procedure_id })

    assertLength(await effectsOf(encounter.patient_id, DIAGNOSE_ACUTE_BRONCHITIS), 1)
  })

  // SATS 2023 sets triage levels in code, not as an s_expression rule, so there is nothing to re-run
  itParallel('leaves alone what a rule that is not an s_expression rule did', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const { patient_id, patient_encounter_id } = encounter
    const weakness = await insertFinding(encounter, MUSCLE_WEAKNESS)
    await patient_triage.insertLevel(db, {
      patient_id,
      patient_encounter_id,
      by_system: true,
      rule_id: SATS_2023_RULE_NAME,
      triage_level: 'Urgent',
      evaluates_record_ids: [weakness.record.id],
    })
    assertLength(await effectsOf(patient_id, SATS_2023_RULE_NAME), 1)

    await retract(encounter, { record_id: weakness.record.id, procedure_id: weakness.procedure_id })

    assertLength(await effectsOf(patient_id, SATS_2023_RULE_NAME), 1)
  })

  itParallel('invalidates a task due to a diagnosis that falls', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const itching = await insertFinding(encounter, ITCHING_SUDDEN_ONSET)
    const input = ruleRunnerInput(encounter, [itching.record])
    const [diagnosis] = await system_diagnosis_rules.insertPositiveDiagnoses(
      db,
      input,
      await rules_with_evidence.getApplicableBasedOnNewRecords(db, input, 'system_diagnosis_rule'),
    )
    assert(diagnosis?.result === 'inserted', 'no diagnosis inserted for sudden itching')
    await additional_tasks.insertTasksIfNotAlreadyIdentified(db, ruleRunnerInput(encounter, [{ id: diagnosis.record_id, existence: 'Yes' }]))
    assertLength(await effectsOf(encounter.patient_id, ANAPHYLAXIS_TASK), 1)

    await retract(encounter, { record_id: itching.record.id, procedure_id: itching.procedure_id })

    assertEquals(await effectsOf(encounter.patient_id, ANAPHYLAXIS_TASK), [])
  })
})
