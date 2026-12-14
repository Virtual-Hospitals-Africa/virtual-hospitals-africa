import { afterAll } from 'std/testing/bdd.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { system_diagnosis_rules } from '../../db/models/system_diagnosis_rules.ts'
import { assert } from 'std/assert/assert.ts'
import { InsertedRecord, patient_findings } from '../../db/models/patient_findings.ts'
import { RuleRunnerInput } from '../../types.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { parseWithSchema } from '../../shared/s_expression.ts'
import { insertable_finding_base, measurement_comparator } from '../../shared/s_expression_schemas.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { patient_evaluations } from '../../db/models/patient_evaluations.ts'
import { assertMatches } from '../../util/assertMatches.ts'
import { assertArrayEmpty } from '../../util/arraySize.ts'
import { additional_tasks } from '../../db/models/additional_tasks.ts'
import { patient_encounters } from '../../db/models/patient_encounters.ts'
import assertLength from '../../util/assertLength.ts'
import { check_for } from '../../db/models/check_for.ts'
import { exists } from '../../util/exists.ts'

/*
  The records were tagged with the due_tos they satisfy as they were inserted, so the rule
  runners need only be told which records are new.
*/
function asRuleRunnerInput(
  { patient_id, patient_encounter_id, procedure_id, records, task_description_completed }: {
    patient_id: string
    patient_encounter_id: string
    procedure_id?: string
    records: InsertedRecord[]
    task_description_completed?: string
  },
): RuleRunnerInput & { procedure_id?: string } {
  return {
    listener_id: 'test',
    listener_name: 'test',
    patient_id,
    patient_encounter_id,
    patient_age_determination: 'adult',
    procedure_id,
    records,
    task_description_completed,
  }
}

function latestAnaphylaxisDiagnosisId(patient_id: string): Promise<string> {
  return patient_evaluations.findOne(db, {
    patient_id,
    s_expression: `(diagnosis (snomed_concept "Anaphylaxis" "disorder") improbable)`,
  }).then((evaluation) => evaluation.id)
}

describeParallel('db/models/system_diagnosis_rules.ts', () => {
  /*
    Answering "None of the above" only rules a possible diagnosis out when the task tests the
    diagnosis itself, as "Check for anaphylaxis" does. A task checking a possible diagnosis for
    urgent signs, like malaria's, says nothing about whether the patient has it.
  */
  itParallel('does not rule out a possible diagnosis from a task that only checks for its urgent signs', async () => {
    const input = { task_description_completed: 'Check for urgent signs in suspected malaria' } as RuleRunnerInput
    assertEquals(
      await system_diagnosis_rules.insertImprobable(db, input, []),
      'Task "Check for urgent signs in suspected malaria" does not rule out a diagnosis',
    )
  })
  afterAll(() => db.destroy())

  itParallel(
    'yields a possible anaphylaxis diagnosis for an insect bite + low blood pressure',
    async () => {
      const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const inserted_findings = await patient_findings.insertMany(
        db,
        {
          patient_id,
          patient_encounter_id,
          patient_encounter_employee_id: employee.patient_encounter_employee_id,
          employment_id: employee.employee_id,
          patient_age_determination: 'adult',
          procedure: {
            create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
          },
          findings: [
            `(clinical_finding (snomed_concept "Insect bite - wound" "disorder"))`,
          ],
          measurements: [
            parseWithSchema(`(= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 85)`, measurement_comparator),
          ],
        },
      )

      assert(inserted_findings.findings[0])
      const diagnoses_result = await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          procedure_id: inserted_findings.procedure_id,
          records: [...inserted_findings.findings, ...inserted_findings.measurements],
        }),
      )
      // Low blood pressure is diagnosed too, by "Diagnose low blood pressure"
      assert(diagnoses_result.startsWith('Inserted 2 diagnosis(es): '), diagnoses_result)
      const evaluation = await patient_evaluations.findOne(db, {
        patient_id,
        s_expression: `(diagnosis (snomed_concept "Anaphylaxis" "disorder") possible)`,
      })
      assertMatches(evaluation, {
        'root_snomed_concept_name': 'Diagnosis',
        'root_snomed_concept_category': 'observable entity',
        'specific_snomed_concept_name': 'Anaphylaxis',
        'specific_snomed_concept_category': 'disorder',
        'existence': 'Yes',
        'value': {
          'name': 'Possible diagnosis (contextual qualifier)',
        },
        'type': 'evaluation',
        'employment_id': null,
        'by_system': true,
        'evaluates_record_id': null,
        'as_part_of_procedure': null,
        'attributes': [],
        'displays': {
          'finding': 'Anaphylaxis Diagnosis',
          'value': 'Possible diagnosis',
          'full': 'Anaphylaxis Diagnosis: Possible diagnosis',
        },
        'modifiers': [],
      })

      // A diagnosis made by the system is attributed to the rule that made it
      const rule = await db.selectFrom('patient_evaluations')
        .innerJoin('system_diagnosis_rules', 'system_diagnosis_rules.id', 'patient_evaluations.rule_id')
        .where('patient_evaluations.id', '=', evaluation.id)
        .select('system_diagnosis_rules.certainty')
        .executeTakeFirst()
      assertEquals(rule?.certainty, 'possible')

      // The evidence comes back in no particular order, so sort it
      const sorted_evidence = [...evaluation.destination_relations]
        .sort((a, b) => a.specific_snomed_concept_name.localeCompare(b.specific_snomed_concept_name))
      assertMatches(sorted_evidence, [
        {
          'root_snomed_concept_name': 'Clinical finding',
          'root_snomed_concept_category': 'finding',
          'specific_snomed_concept_name': 'Insect bite - wound',
          'specific_snomed_concept_category': 'disorder',
          'existence': 'Yes',
          'value': null,
          'relation_name': 'Evidence of',
        },
        {
          'root_snomed_concept_name': 'Measurement finding',
          'root_snomed_concept_category': 'finding',
          'specific_snomed_concept_name': 'Systolic blood pressure',
          'specific_snomed_concept_category': 'observable entity',
          'existence': 'Yes',
          'value': { 'type': 'measurement', 'units': 'mmHg', 'value': '85' },
          'relation_name': 'Evidence of',
        },
      ])
    },
  )

  itParallel(
    'yields a possible anaphylaxis diagnosis for an Fly bite + _later_ low blood pressure',
    async () => {
      const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const inserted_warning_signs = await patient_findings.insertMany(
        db,
        {
          patient_id,
          patient_encounter_id,
          patient_encounter_employee_id: employee.patient_encounter_employee_id,
          employment_id: employee.employee_id,
          patient_age_determination: 'adult',
          procedure: {
            create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
          },
          findings: [
            `(clinical_finding (snomed_concept "Fly bite" "disorder"))`,
          ],
        },
      )

      assert(inserted_warning_signs.findings[0])
      const warning_signs_diagnoses_result = await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          procedure_id: inserted_warning_signs.procedure_id,
          records: inserted_warning_signs.findings,
        }),
      )
      assertEquals(warning_signs_diagnoses_result, 'No new system diagnoses to insert')

      const inserted_vitals = await patient_findings.insertMany(
        db,
        {
          patient_id,
          patient_encounter_id,
          patient_encounter_employee_id: employee.patient_encounter_employee_id,
          employment_id: employee.employee_id,
          patient_age_determination: 'adult',
          procedure: {
            create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.measure_vitals.snomed_concept_id,
          },
          findings: [],
          measurements: [
            parseWithSchema(`(= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 85)`, measurement_comparator),
          ],
        },
      )

      const vitals_diagnoses_result = await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          procedure_id: inserted_vitals.procedure_id,
          records: inserted_vitals.measurements,
        }),
      )
      // Low blood pressure is diagnosed too, by "Diagnose low blood pressure"
      assert(vitals_diagnoses_result.startsWith('Inserted 2 diagnosis(es): '), vitals_diagnoses_result)

      const evaluation = await patient_evaluations.findOne(db, {
        patient_id,
        s_expression: `(diagnosis (snomed_concept "Anaphylaxis" "disorder") possible)`,
      })
      assertMatches(evaluation, {
        'root_snomed_concept_name': 'Diagnosis',
        'root_snomed_concept_category': 'observable entity',
        'specific_snomed_concept_name': 'Anaphylaxis',
        'specific_snomed_concept_category': 'disorder',
        'existence': 'Yes',
        'value': {
          'name': 'Possible diagnosis (contextual qualifier)',
        },
        'type': 'evaluation',
        'employment_id': null,
        'by_system': true,
        'evaluates_record_id': null,
        'as_part_of_procedure': null,
        'attributes': [],
        'displays': {
          'finding': 'Anaphylaxis Diagnosis',
          'value': 'Possible diagnosis',
          'full': 'Anaphylaxis Diagnosis: Possible diagnosis',
        },
        'modifiers': [],
      })

      // The evidence comes back in no particular order, so sort it
      const sorted_evidence = [...evaluation.destination_relations]
        .sort((a, b) => a.specific_snomed_concept_name.localeCompare(b.specific_snomed_concept_name))
      assertMatches(sorted_evidence, [
        {
          'root_snomed_concept_name': 'Clinical finding',
          'root_snomed_concept_category': 'finding',
          'specific_snomed_concept_name': 'Fly bite',
          'specific_snomed_concept_category': 'disorder',
          'existence': 'Yes',
          'value': null,
          'relation_name': 'Evidence of',
        },
        {
          'root_snomed_concept_name': 'Measurement finding',
          'root_snomed_concept_category': 'finding',
          'specific_snomed_concept_name': 'Systolic blood pressure',
          'specific_snomed_concept_category': 'observable entity',
          'existence': 'Yes',
          'value': { 'type': 'measurement', 'units': 'mmHg', 'value': '85' },
          'relation_name': 'Evidence of',
        },
      ])
    },
  )

  itParallel(
    'low blood pressure alone diagnoses low blood pressure, not possible anaphylaxis',
    async () => {
      const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const inserted_findings = await patient_findings.insertMany(
        db,
        {
          patient_id,
          patient_encounter_id,
          patient_encounter_employee_id: employee.patient_encounter_employee_id,
          employment_id: employee.employee_id,
          patient_age_determination: 'adult',
          procedure: {
            create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
          },
          findings: [],
          measurements: [
            parseWithSchema(`(= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 85)`, measurement_comparator),
            parseWithSchema(`(= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 55)`, measurement_comparator),
          ],
        },
      )

      assert(inserted_findings.measurements[0])
      assert(inserted_findings.measurements[1])

      const diagnoses_result = await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          procedure_id: inserted_findings.procedure_id,
          records: [...inserted_findings.findings, ...inserted_findings.measurements],
        }),
      )

      assert(diagnoses_result.startsWith('Inserted 1 diagnosis(es): '), diagnoses_result)
      const diagnoses = await patient_evaluations.findAll(db, { patient_id })
      assertEquals(diagnoses.map((diagnosis) => diagnosis.specific_snomed_concept_name), ['Low blood pressure'])
    },
  )

  itParallel(
    'can diagnose probable tension pneumothorax',
    async () => {
      const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const inserted_findings = await patient_findings.insertMany(
        db,
        {
          patient_id,
          patient_encounter_id,
          patient_encounter_employee_id: employee.patient_encounter_employee_id,
          employment_id: employee.employee_id,
          patient_age_determination: 'adult',
          procedure: {
            create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
          },
          findings: [
            '(clinical_finding (snomed_concept "Dyspnea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))',
            '(clinical_finding (snomed_concept "Finding of chest resonance to percussion" "finding"))',
            '(clinical_finding (snomed_concept "Decreased breath sounds" "finding"))',
            '(clinical_finding (snomed_concept "Trachea displaced" "disorder"))',
            '(clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))',
          ],
          measurements: [
            parseWithSchema(`(= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 85)`, measurement_comparator),
            parseWithSchema(`(= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 55)`, measurement_comparator),
          ],
        },
      )

      assert(inserted_findings.measurements[0])
      assert(inserted_findings.measurements[1])

      await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          procedure_id: inserted_findings.procedure_id,
          records: [...inserted_findings.findings, ...inserted_findings.measurements],
        }),
      )

      const evaluations = await patient_evaluations.findAll(db, { patient_id })
      const tension_pneumothorax = evaluations.find((evaluation) => evaluation.specific_snomed_concept_name === 'Tension pneumothorax')
      assertMatches(tension_pneumothorax, {
        'root_snomed_concept_name': 'Diagnosis',
        'root_snomed_concept_category': 'observable entity',
        'specific_snomed_concept_name': 'Tension pneumothorax',
        'specific_snomed_concept_category': 'disorder',
        'existence': 'Yes',
        'value': {
          'name': 'Probable diagnosis (contextual qualifier)',
        },
        'displays': {
          'finding': 'Tension pneumothorax Diagnosis',
          'value': 'Probable diagnosis',
          'full': 'Tension pneumothorax Diagnosis: Probable diagnosis',
        },
        'modifiers': [],
      })
    },
  )

  itParallel(
    'a definite fever diagnosis from temperature feeds into the probable meningitis rule',
    async () => {
      const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)

      // Insert temperature alone so only the fever rule fires, not the direct stiff-neck+temp meningitis rule
      const inserted_temp = await patient_findings.insertMany(
        db,
        {
          patient_id,
          patient_encounter_id,
          patient_encounter_employee_id: employee.patient_encounter_employee_id,
          employment_id: employee.employee_id,
          patient_age_determination: 'adult',
          procedure: {
            create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
          },
          findings: [],
          measurements: [
            parseWithSchema(`(= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38.5)`, measurement_comparator),
          ],
        },
      )

      assert(inserted_temp.measurements[0])

      // First call: temperature triggers the "Diagnose fever" rule only
      const fever_result = await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          procedure_id: inserted_temp.procedure_id,
          records: inserted_temp.measurements,
        }),
      )
      assert(fever_result.startsWith('Inserted 1 diagnosis(es): '), `Expected fever diagnosis, got: ${fever_result}`)

      // The diagnosis was tagged with the due_tos it satisfies as it was inserted
      const fever_evaluation = await patient_evaluations.findOne(db, { patient_id })
      assertMatches(fever_evaluation, { specific_snomed_concept_name: 'Fever' })

      // Insert stiff neck + drowsy in a second batch
      const inserted_neuro = await patient_findings.insertMany(
        db,
        {
          patient_id,
          patient_encounter_id,
          patient_encounter_employee_id: employee.patient_encounter_employee_id,
          employment_id: employee.employee_id,
          patient_age_determination: 'adult',
          procedure: {
            procedure_id: inserted_temp.procedure_id,
          },
          findings: [
            `(clinical_finding (snomed_concept "Stiff neck" "finding"))`,
            `(clinical_finding (snomed_concept "Drowsy" "finding"))`,
          ],
        },
      )

      assert(inserted_neuro.findings[0])
      assert(inserted_neuro.findings[1])

      // Second call: stiff neck + drowsy trigger the meningitis rule, which resolves
      // fever via active_condition — matching the definite fever diagnosis already in the DB
      const meningitis_result = await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          procedure_id: inserted_neuro.procedure_id,
          records: inserted_neuro.findings,
        }),
      )
      assert(meningitis_result.startsWith('Inserted '), `Expected meningitis diagnosis, got: ${meningitis_result}`)

      const evaluations = await patient_evaluations.findAll(db, { patient_id })
      const [meningitis, ...others] = evaluations.filter((e) => e.specific_snomed_concept_name === 'Meningitis')
      assertArrayEmpty(others)
      assertMatches(meningitis, {
        'specific_snomed_concept_name': 'Meningitis',
        'specific_snomed_concept_category': 'disorder',
        'existence': 'Yes',
        'value': { 'name': 'Probable diagnosis (contextual qualifier)' },
        'displays': {
          'finding': 'Meningitis Diagnosis',
          'value': 'Probable diagnosis',
          'full': 'Meningitis Diagnosis: Probable diagnosis',
        },
      })

      // Evidence of combines findings from both the fever-chain rule and the direct rule.
      // Sort for deterministic ordering.
      const sorted_evidence = [...meningitis.destination_relations]
        .sort((a, b) => a.specific_snomed_concept_name.localeCompare(b.specific_snomed_concept_name))
      assertMatches(sorted_evidence, [
        {
          // The temperature itself, which the "from fever page" rule takes as an alternative to fever
          'root_snomed_concept_name': 'Measurement finding',
          'specific_snomed_concept_name': 'Body temperature',
          'relation_name': 'Evidence of',
        },
        {
          'root_snomed_concept_name': 'Clinical finding',
          'specific_snomed_concept_name': 'Drowsy',
          'specific_snomed_concept_category': 'finding',
          'value': null,
          'relation_name': 'Evidence of',
        },
        {
          // The prior definite Fever diagnosis feeds in via active_condition
          'root_snomed_concept_name': 'Diagnosis',
          'specific_snomed_concept_name': 'Fever',
          'specific_snomed_concept_category': 'finding',
          'existence': 'Yes',
          'value': { 'name': 'Definite' },
          'relation_name': 'Evidence of',
        },
        {
          'root_snomed_concept_name': 'Clinical finding',
          'specific_snomed_concept_name': 'Stiff neck',
          'specific_snomed_concept_category': 'finding',
          'value': null,
          'relation_name': 'Evidence of',
        },
      ])
    },
  )

  itParallel(
    'no probable tension pneumothorax diagnosis if one of the findings is not present',
    async () => {
      const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const inserted_findings = await patient_findings.insertMany(
        db,
        {
          patient_id,
          patient_encounter_id,
          patient_encounter_employee_id: employee.patient_encounter_employee_id,
          employment_id: employee.employee_id,
          patient_age_determination: 'adult',
          procedure: {
            create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
          },
          findings: [
            // Everything the cough/difficulty breathing rule needs but a displaced trachea
            '(clinical_finding (snomed_concept "Dyspnea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))',
            '(clinical_finding (snomed_concept "Decreased breath sounds" "finding"))',
            '(clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))',
          ],
          measurements: [
            parseWithSchema(`(= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 85)`, measurement_comparator),
            parseWithSchema(`(= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 55)`, measurement_comparator),
          ],
        },
      )

      assert(inserted_findings.measurements[0])
      assert(inserted_findings.measurements[1])

      await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          procedure_id: inserted_findings.procedure_id,
          records: [...inserted_findings.findings, ...inserted_findings.measurements],
        }),
      )

      // Sudden breathlessness alone makes tension pneumothorax possible (page 23's gate for the
      // "Check for tension pneumothorax" follow-up), but without a displaced trachea it is not probable
      const evaluations = await patient_evaluations.findAll(db, { patient_id })
      const tension_pneumothorax = evaluations.filter((evaluation) => evaluation.specific_snomed_concept_name === 'Tension pneumothorax')
      assertEquals(tension_pneumothorax.map((evaluation) => evaluation.displays.value), ['Possible diagnosis'])
    },
  )

  itParallel(
    'downgrades a possible anaphylaxis to improbable when what you were prompted to check for comes back negative',
    async () => {
      const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const inserted_findings = await patient_findings.insertMany(
        db,
        {
          patient_id,
          patient_encounter_id,
          patient_encounter_employee_id: employee.patient_encounter_employee_id,
          employment_id: employee.employee_id,
          patient_age_determination: 'adult',
          procedure: {
            create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
          },
          findings: [
            `(clinical_finding (snomed_concept "Insect bite - wound" "disorder"))`,
          ],
          measurements: [
            parseWithSchema(`(= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 85)`, measurement_comparator),
          ],
        },
      )

      assert(inserted_findings.findings[0])
      await additional_tasks.insertTasksIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          records: [...inserted_findings.findings, ...inserted_findings.measurements],
        }),
      )
      const diagnoses_result = await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          procedure_id: inserted_findings.procedure_id,
          records: [...inserted_findings.findings, ...inserted_findings.measurements],
        }),
      )
      assert(diagnoses_result.startsWith('Inserted 2 diagnosis(es): '), diagnoses_result)
      const possible_diagnosis_evaluation = await patient_evaluations.findOne(db, {
        patient_id,
        s_expression: `(diagnosis (snomed_concept "Anaphylaxis" "disorder") possible)`,
      })
      assertMatches(possible_diagnosis_evaluation, {
        'root_snomed_concept_name': 'Diagnosis',
        'specific_snomed_concept_name': 'Anaphylaxis',
        'value': {
          'name': 'Possible diagnosis (contextual qualifier)',
        },
      })

      await additional_tasks.insertTasksIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          records: [
            { id: possible_diagnosis_evaluation.id, existence: 'Yes' },
          ],
        }),
      )

      const encounter = await patient_encounters.getById(db, patient_encounter_id)

      const task_groups = await additional_tasks.getTasksGroups(db, {
        health_worker_id: employee.health_worker_id,
        encounter,
      })

      assertLength(task_groups.task_groups, 2)
      const due_to_possible_anaphylaxis_diagnosis = exists(
        task_groups.task_groups.find((task_group) => task_group.due_to[0].specific_snomed_concept_name === 'Anaphylaxis'),
      )
      exists(task_groups.task_groups.find((task_group) => task_group.due_to[0].specific_snomed_concept_name === 'Insect bite - wound'))

      const all_no_insertable_possible_anaphylaxis_findings = check_for.asInsertableFindings(
        due_to_possible_anaphylaxis_diagnosis
          .tasks
          .filter(check_for.isCheckFor)
          .map((task) =>
            check_for.Schema.parse({
              ...task,
              existence: 'No' as const,
            })
          ),
      )

      const random_finding = check_for.asInsertableFindings([
        {
          s_expression: parseWithSchema(`(clinical_finding (snomed_concept "Weight reduction diet" "finding"))`, insertable_finding_base),
          existence: 'No' as const,
        },
      ])

      const inserted_additional_task_findings = await patient_findings.insertMany(
        db,
        {
          patient_id,
          patient_encounter_id,
          patient_encounter_employee_id: employee.patient_encounter_employee_id,
          employment_id: employee.employee_id,
          patient_age_determination: 'adult',
          procedure: {
            create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.additional_tasks_and_investigations.snomed_concept_id,
          },
          findings: [
            ...all_no_insertable_possible_anaphylaxis_findings,
            ...random_finding,
          ],
        },
      )
      // The submission that recorded the negatives names the task it answered
      const improbable_diagnoses_result = await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          procedure_id: inserted_additional_task_findings.procedure_id,
          records: inserted_additional_task_findings.findings,
          task_description_completed: 'Check for anaphylaxis',
        }),
      )
      assert(
        improbable_diagnoses_result.endsWith(`Inserted 1 improbable diagnosis(es): ${await latestAnaphylaxisDiagnosisId(patient_id)}`),
        improbable_diagnoses_result,
      )

      // Answering the task again rules nothing out anew
      const repeated_result = await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(
        db,
        asRuleRunnerInput({
          patient_id,
          patient_encounter_id,
          procedure_id: inserted_additional_task_findings.procedure_id,
          records: [],
          task_description_completed: 'Check for anaphylaxis',
        }),
      )
      assert(repeated_result.endsWith('Anaphylaxis is improbable, so not ruled out by task "Check for anaphylaxis"'), repeated_result)

      const improbable_diagnosis_evaluation = await patient_evaluations.findOne(db, {
        patient_id,
        s_expression: `(diagnosis (snomed_concept "Anaphylaxis" "disorder") improbable)`,
      })

      assert(improbable_diagnosis_evaluation.destination_relations.some((relation) =>
        relation.relation_name === 'Evidence of' &&
        relation.displays.full === 'Sudden onset Eruption: No'
      ))

      assert(
        !improbable_diagnosis_evaluation.destination_relations.some((relation) =>
          relation.relation_name === 'Evidence of' &&
          relation.displays.full === 'Weight reduction diet: No'
        ),
      )
    },
  )
})
