import db from '../../db/db.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'

// Findings that read naturally as @mentions in a message about the patient
const FINDINGS = [
  'Cough',
  'Headache',
  'Dizziness',
  'Muscle weakness',
  'Swelling',
  'Itching',
  'Nasal discharge',
  'Difficulty swallowing',
  'Pain of ear',
  'Constipation',
]

const FINDINGS_PER_PATIENT = 3

/**
 * Gives each patient with an open encounter a few findings in it, as recorded by someone seeing them,
 * so the patient drawer and @mentions in messages have something to show. Encounters that already
 * have findings are left alone, so this can be run again after adding patients.
 */
async function addFindingsToPatients() {
  const open_encounters = await db.selectFrom('patient_encounters')
    .where('patient_encounters.closed_at', 'is', null)
    .innerJoin('patient_encounter_employees', 'patient_encounter_employees.patient_encounter_id', 'patient_encounters.id')
    .select([
      'patient_encounters.id as patient_encounter_id',
      'patient_encounters.patient_id',
      'patient_encounter_employees.id as patient_encounter_employee_id',
      'patient_encounter_employees.employment_id',
    ])
    .distinctOn('patient_encounters.id')
    .orderBy('patient_encounters.id')
    .orderBy('patient_encounter_employees.created_at')
    .execute()

  let added = 0
  let skipped = 0
  for (const [i, encounter] of open_encounters.entries()) {
    const existing = await patient_findings.findAll(db, {
      patient_id: encounter.patient_id,
      patient_encounter_id: encounter.patient_encounter_id,
    })
    if (existing.length) {
      skipped++
      continue
    }

    // Each patient gets a different few, rotating through the list
    const start = (i * FINDINGS_PER_PATIENT) % FINDINGS.length
    const names = [...FINDINGS.slice(start), ...FINDINGS.slice(0, start)].slice(0, FINDINGS_PER_PATIENT)
    await patient_findings.insertMany(db, {
      ...encounter,
      // TODO: derive from the patient's age; adult only affects which due-tos the findings satisfy
      patient_age_determination: 'adult',
      procedure: {
        create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
      },
      findings: names.map((name) => `(clinical_finding (snomed_concept "${name}" "finding"))`),
    })
    added++
  }

  const { count: without_open_encounter } = await db.selectFrom('patients')
    .where((eb) =>
      eb.not(eb.exists(
        eb.selectFrom('patient_encounters')
          .whereRef('patient_encounters.patient_id', '=', 'patients.id')
          .where('patient_encounters.closed_at', 'is', null),
      ))
    )
    .select((eb) => eb.fn.countAll<number>().as('count'))
    .executeTakeFirstOrThrow()

  console.log(`Added findings to ${added} open encounters`)
  console.log(`Skipped ${skipped} open encounters that already had findings`)
  console.log(`${without_open_encounter} patients have no open encounter, so got no findings`)
}

if (import.meta.main) {
  await addFindingsToPatients()
  await db.destroy()
}
