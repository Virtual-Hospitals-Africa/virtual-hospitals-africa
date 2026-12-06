import { afterAll } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assert } from 'std/assert/assert.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { InsertedRecord, patient_findings } from '../../db/models/patient_findings.ts'
import { markEnteredInError } from '../../db/models/patient_records_base.ts'
import { rules } from '../../db/models/rules.ts'
import { system_priority_evaluations } from '../../db/models/system_priority_evaluations.ts'
import { parseWithSchema } from '../../shared/s_expression.ts'
import { measurement_comparator } from '../../shared/s_expression_schemas.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'

/*
  A rule can require that something was asked about and answered No: (no X). These tests use a
  real rule from APC 2026 page 48, whose red box includes "BP >= 180/110 and not pregnant".
*/
const EYE_BP_NOT_PREGNANT = 'Urgent: eye/vision symptoms with systolic blood pressure ≥ 180 mmHg or diastolic blood pressure ≥ 110 mmHg and no pregnancy'

const RED_EYE = '(clinical_finding (snomed_concept "Red eye" "finding"))'
const PREGNANT = '(clinical_finding (snomed_concept "Pregnancy" "finding"))'
const NOT_PREGNANT = `(no ${PREGNANT})`
// How brief history records the patient's answer to "Pregnancy?": a self-reported status
const selfReportedPregnancy = (answer: 'Yes' | 'No') =>
  `(finding (snomed_concept "Status" "attribute") (snomed_concept "Pregnancy" "finding") (snomed_concept "${answer}" "qualifier value") (qualifier (snomed_concept "Self reported" "qualifier value")))`
const SYSTOLIC_190 = parseWithSchema(
  '(= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 190)',
  measurement_comparator,
)

type Encounter = Awaited<ReturnType<typeof insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest>>

function newEncounter() {
  return insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
}

async function record(
  { patient_id, patient_encounter_id, employee }: Encounter,
  { findings = [], measurements = [], step = 'warning_signs' }: {
    findings?: string[]
    measurements?: (typeof SYSTOLIC_190)[]
    step?: 'warning_signs' | 'brief_history' | 'additional_tasks_and_investigations'
  },
) {
  const inserted = await patient_findings.insertMany(db, {
    patient_id,
    patient_encounter_id,
    patient_encounter_employee_id: employee.patient_encounter_employee_id,
    employment_id: employee.employee_id,
    patient_age_determination: 'adult',
    procedure: {
      create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage![step].snomed_concept_id,
    },
    findings,
    measurements,
  })
  return { procedure_id: inserted.procedure_id, records: [...inserted.findings, ...inserted.measurements] }
}

async function rulesFiring(
  { patient_id, patient_encounter_id }: Encounter,
  records: InsertedRecord[],
  type: 'system_priority_evaluation' | 'system_diagnosis_rule',
) {
  const applicable = await rules.getApplicableBasedOnNewRecords(db, {
    patient_id,
    patient_encounter_id,
    patient_age_determination: 'adult',
    records,
  }, type)
  return typeof applicable === 'string' ? [] : applicable.map((rule) => rule.description)
}

function urgentRulesFiring(encounter: Encounter, records: InsertedRecord[]) {
  return rulesFiring(encounter, records, 'system_priority_evaluation')
}

async function firesEyeBpRule(encounter: Encounter, records: InsertedRecord[]) {
  return (await urgentRulesFiring(encounter, records)).includes(EYE_BP_NOT_PREGNANT)
}

// A SNOMED descendant of Pregnancy, to check that "No" to it says nothing about Pregnancy itself
async function descendantOfPregnancy() {
  const row = await db.selectFrom('snomed_concept_active_descendants_realized as d')
    .innerJoin('snomed_inferred_canonical_name_and_category as ancestor', 'ancestor.id', 'd.ancestor_id')
    .innerJoin('snomed_inferred_canonical_name_and_category as descendant', 'descendant.id', 'd.descendant_id')
    .where('ancestor.name', '=', 'Pregnancy')
    .where('ancestor.category', '=', 'finding')
    .where('descendant.category', '=', 'finding')
    .whereRef('d.descendant_id', '!=', 'd.ancestor_id')
    .where('descendant.name', 'not like', '%"%')
    .orderBy('descendant.name')
    .select('descendant.name')
    .limit(1)
    .executeTakeFirst()
  assert(row, 'Pregnancy has no descendant with category finding')
  return `(no (clinical_finding (snomed_concept "${row.name}" "finding")))`
}

/*
  The warning signs page records each sign it lists that is left unticked as No. Those don't
  answer a (no X) clause, while a No to the same sign recorded elsewhere does. These tests use a
  real rule from APC 2026 page 86, one of whose No clauses, "Insect bite - wound", is a sign the
  warning signs page lists. Pregnancy, in the tests above, is not one, so a No to it recorded
  under the warning signs step still counts.
*/
const DRY_SKIN_IN_ITCH = 'Diagnose probable dry skin in itch with no rash'
const ITCH_AND_DRY_SKIN = [
  '(clinical_finding (snomed_concept "Itching" "finding"))',
  '(clinical_finding (snomed_concept "Severe dry skin" "disorder"))',
]
const NO_RASH_OR_INFESTATION = [
  '(no (clinical_finding (snomed_concept "Eruption" "morphologic abnormality")))',
  '(no (clinical_finding (snomed_concept "Infestation caused by Sarcoptes scabiei var hominis" "disorder")))',
  '(no (clinical_finding (snomed_concept "Louse infestation" "disorder")))',
]
const NO_INSECT_BITE = '(no (clinical_finding (snomed_concept "Insect bite - wound" "disorder")))'

async function firesDrySkinRule(encounter: Encounter, records: InsertedRecord[]) {
  return (await rulesFiring(encounter, records, 'system_diagnosis_rule')).includes(DRY_SKIN_IN_ITCH)
}

describeParallel('rules that require a recorded No', () => {
  afterAll(() => db.destroy())

  itParallel('fires when the No is recorded after the rest of the evidence', async () => {
    const encounter = await newEncounter()
    const first = await record(encounter, { findings: [RED_EYE], measurements: [SYSTOLIC_190] })
    assertEquals(await firesEyeBpRule(encounter, first.records), false)

    const no = await record(encounter, { findings: [NOT_PREGNANT] })
    assertEquals(await firesEyeBpRule(encounter, no.records), true)
  })

  itParallel('records the urgent priority when the No arrives', async () => {
    const encounter = await newEncounter()
    await record(encounter, { findings: [RED_EYE], measurements: [SYSTOLIC_190] })
    const no = await record(encounter, { findings: [NOT_PREGNANT] })
    const message = await system_priority_evaluations.insertSystemPriorityEvaluationsIfNotAlreadyIdentified(db, {
      listener_id: 'test',
      listener_name: 'test',
      patient_id: encounter.patient_id,
      patient_encounter_id: encounter.patient_encounter_id,
      patient_age_determination: 'adult',
      procedure_id: no.procedure_id,
      records: no.records,
    })
    assert(message.startsWith('Inserted'), message)
  })

  itParallel('fires when the No is recorded before the rest of the evidence', async () => {
    const encounter = await newEncounter()
    await record(encounter, { findings: [NOT_PREGNANT] })
    const rest = await record(encounter, { findings: [RED_EYE], measurements: [SYSTOLIC_190] })
    assertEquals(await firesEyeBpRule(encounter, rest.records), true)
  })

  itParallel('does not treat an unanswered question as No', async () => {
    const encounter = await newEncounter()
    const { records } = await record(encounter, { findings: [RED_EYE], measurements: [SYSTOLIC_190] })
    assertEquals(await firesEyeBpRule(encounter, records), false)
  })

  itParallel('does not fire when the answer is Yes', async () => {
    const encounter = await newEncounter()
    const { records } = await record(encounter, { findings: [RED_EYE, PREGNANT], measurements: [SYSTOLIC_190] })
    assertEquals(await firesEyeBpRule(encounter, records), false)
  })

  itParallel('does not fire when a Yes is also on record for the same thing', async () => {
    const encounter = await newEncounter()
    await record(encounter, { findings: [NOT_PREGNANT] })
    await record(encounter, { findings: [PREGNANT] })
    const { records } = await record(encounter, { findings: [RED_EYE], measurements: [SYSTOLIC_190] })
    assertEquals(await firesEyeBpRule(encounter, records), false)
  })

  itParallel('does not count a No that was entered in error', async () => {
    const encounter = await newEncounter()
    const no = await record(encounter, { findings: [NOT_PREGNANT] })
    await markEnteredInError(db, {
      patient_id: encounter.patient_id,
      patient_encounter_id: encounter.patient_encounter_id,
      employment_id: encounter.employee.employee_id,
      procedure_id: no.procedure_id,
      altered_record_ids: no.records.map(({ id }) => id),
    })
    const { records } = await record(encounter, { findings: [RED_EYE], measurements: [SYSTOLIC_190] })
    assertEquals(await firesEyeBpRule(encounter, records), false)
  })

  itParallel('does not read a No for a narrower concept as a No for the broader one', async () => {
    const encounter = await newEncounter()
    await record(encounter, { findings: [await descendantOfPregnancy()] })
    const { records } = await record(encounter, { findings: [RED_EYE], measurements: [SYSTOLIC_190] })
    assertEquals(await firesEyeBpRule(encounter, records), false)
  })

  itParallel('fires when brief history records Pregnancy: No before the rest of the evidence', async () => {
    const encounter = await newEncounter()
    await record(encounter, { findings: [selfReportedPregnancy('No')], step: 'brief_history' })
    const { records } = await record(encounter, { findings: [RED_EYE], measurements: [SYSTOLIC_190] })
    assertEquals(await firesEyeBpRule(encounter, records), true)
  })

  itParallel('fires when brief history records Pregnancy: No after the rest of the evidence', async () => {
    const encounter = await newEncounter()
    const first = await record(encounter, { findings: [RED_EYE], measurements: [SYSTOLIC_190] })
    assertEquals(await firesEyeBpRule(encounter, first.records), false)
    const no = await record(encounter, { findings: [selfReportedPregnancy('No')], step: 'brief_history' })
    assertEquals(await firesEyeBpRule(encounter, no.records), true)
  })

  itParallel('does not fire when brief history records Pregnancy: Yes alongside a No', async () => {
    const encounter = await newEncounter()
    await record(encounter, { findings: [NOT_PREGNANT] })
    await record(encounter, { findings: [selfReportedPregnancy('Yes')], step: 'brief_history' })
    const { records } = await record(encounter, { findings: [RED_EYE], measurements: [SYSTOLIC_190] })
    assertEquals(await firesEyeBpRule(encounter, records), false)
  })

  itParallel('a sign left unticked on the warning signs page: a No to it given as a direct answer counts', async () => {
    const encounter = await newEncounter()
    await record(encounter, { findings: [...NO_RASH_OR_INFESTATION, NO_INSECT_BITE], step: 'additional_tasks_and_investigations' })
    const { records } = await record(encounter, { findings: ITCH_AND_DRY_SKIN, step: 'additional_tasks_and_investigations' })
    assertEquals(await firesDrySkinRule(encounter, records), true)
  })

  itParallel('a sign left unticked on the warning signs page: a No to it recorded by the warning signs page does not count', async () => {
    const encounter = await newEncounter()
    await record(encounter, { findings: [NO_INSECT_BITE], step: 'warning_signs' })
    await record(encounter, { findings: NO_RASH_OR_INFESTATION, step: 'additional_tasks_and_investigations' })
    const { records } = await record(encounter, { findings: ITCH_AND_DRY_SKIN, step: 'additional_tasks_and_investigations' })
    assertEquals(await firesDrySkinRule(encounter, records), false)
  })

  itParallel(
    'a sign left unticked on the warning signs page: a No to it recorded by the warning signs page, then given as a direct answer, counts',
    async () => {
      const encounter = await newEncounter()
      await record(encounter, { findings: [NO_INSECT_BITE], step: 'warning_signs' })
      await record(encounter, { findings: [...NO_RASH_OR_INFESTATION, NO_INSECT_BITE], step: 'additional_tasks_and_investigations' })
      const { records } = await record(encounter, { findings: ITCH_AND_DRY_SKIN, step: 'additional_tasks_and_investigations' })
      assertEquals(await firesDrySkinRule(encounter, records), true)
    },
  )
})
