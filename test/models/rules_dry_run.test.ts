import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assertRejects } from 'std/assert/assert_rejects.ts'
import { AssertionError } from 'std/assert/assertion_error.ts'
import z from 'zod'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { rules_dry_run } from '../../db/models/rules_dry_run.ts'
import { rules_with_evidence } from '../../db/models/rules_with_evidence.ts'
import { additional_tasks, isCheckFor } from '../../db/models/additional_tasks.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { normalForm, parseWithSchema } from '../../shared/s_expression.ts'
import { insertable_finding_base } from '../../shared/s_expression_schemas.ts'
import { diagnosisToEvaluation } from '../../shared/diagnosis.ts'
import { getTaskById } from '../../shared/tasks.ts'
import { system_diagnosis_rules } from '../../db/models/system_diagnosis_rules.ts'
import { higherPriority, type Priority } from '../../shared/priorities.ts'
import { patient_evaluations } from '../../db/models/patient_evaluations.ts'
import { anySystemDiagnosisRuleId } from '../_helpers/system_diagnosis_rule.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { WARNING_SIGNS } from '../../shared/warning_signs.ts'
import { COMMON_SYMPTOMS } from '../../shared/common_symptoms.ts'
import { assertMatches } from '../../util/assertMatches.ts'
import isString from '../../util/isString.ts'
import sortBy from '../../util/sortBy.ts'
import uniq from '../../util/uniq.ts'
import { pMap } from '../../util/inParallel.ts'
import matching from '../../util/matching.ts'
import { NewRecordsToConsider, RulesDryRun } from '../../types.ts'

// The check_for findings of a task, read from its definition so the tests follow the rules as they are revised
function checkForsOf(task_id: string) {
  const { to_be_done } = getTaskById(task_id)
  assert(isCheckFor(to_be_done))
  // A task may list a finding twice; the dry run keys check_fors by s_expression
  return uniq(to_be_done.value.map((f) => inverseSExpression(f))).toSorted()
}

const URGENT_BITE_STING_CHECK_FORS = checkForsOf('Check for urgent bite/sting conditions')
const URGENT_NOSE_CHECK_FORS = checkForsOf('Check for urgent nose symptom conditions')

// A direct disjunct of "Diagnose possible anaphylaxis"
const ITCHING_SUDDEN_ONSET = '(clinical_finding (snomed_concept "Itching" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))'

const CHECK_FOR_ANAPHYLAXIS_CHECK_FORS = checkForsOf('Check for anaphylaxis')

function indicatedDiagnosis(result: RulesDryRun, name: string) {
  const entry = result.would_indicate_diagnoses.find((d) => d.diagnosis[0].snomed_concept.name === name)
  assert(
    entry,
    `Expected ${name} among ${JSON.stringify(result.would_indicate_diagnoses.map((d) => d.diagnosis.map((e) => `${e.snomed_concept.name} ${e.certainty}`)))}`,
  )
  return entry
}

function asFinding(s_expression: string) {
  return parseWithSchema(s_expression, insertable_finding_base)
}

type Encounter = Awaited<ReturnType<typeof insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest>>

// The dry run inserts the finding inside a savepoint, so it is handed a transaction, as the route does
async function dryRun({ patient_id, patient_encounter_id, employee }: Encounter, s_expression: string) {
  const result = await db.transaction().execute((trx) =>
    rules_dry_run.forHypotheticalFinding(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination: 'adult',
      employment_id: employee.employee_id,
      patient_encounter_employee_id: employee.patient_encounter_employee_id,
      finding: asFinding(s_expression),
    })
  )
  return { ...result, findings_to_check_for: sortBy(result.findings_to_check_for, 's_expression') }
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

// The check_for findings of a dry run, sorted by s_expression
async function checkFors(encounter: Encounter, s_expression: string) {
  const { findings_to_check_for } = await dryRun(encounter, s_expression)
  return findings_to_check_for
}

// insertMany tags the records, Yes and No alike, with the due_tos they satisfy as part of the insert
async function insertFindings(encounter: Encounter, findings: string[]) {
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
    findings,
  })
  const new_records: NewRecordsToConsider = {
    patient_id,
    patient_encounter_id,
    patient_age_determination: 'adult',
    records: inserted.findings,
  }
  return { inserted, new_records }
}

describeParallel('db/models/rules_dry_run.ts', () => {
  afterAll(() => db.destroy())

  itParallel('lists the check_for findings a matching task would prompt for, without inserting anything', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)

    const result = await checkFors(encounter, '(clinical_finding (snomed_concept "Insect bite - wound" "disorder"))')

    // An insect bite wound is also a wound and an injury, so tasks due to those prompt too
    for (const s_expression of URGENT_BITE_STING_CHECK_FORS) {
      assert(result.some(matching({ s_expression })), `Expected ${s_expression}`)
    }
    assert(result.every((r) => r.existing_record === null))

    const records = await patient_findings.findAll(db, {
      patient_id: encounter.patient_id,
      patient_encounter_id: encounter.patient_encounter_id,
      include_negative: true,
    })
    assertEquals(records, [], 'Dry run must not insert any records')
  })

  itParallel('matches a finding_site due_to via an explicit finding_site attribute', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)

    const without_site = await checkFors(encounter, '(clinical_finding (snomed_concept "Swelling" "finding"))')
    assert(!without_site.some((r) => r.task_ids.includes('Check for urgent nose symptom conditions')))

    const with_site = await checkFors(
      encounter,
      '(clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Nasal structure" "body structure")))',
    )
    for (const s_expression of URGENT_NOSE_CHECK_FORS) {
      assert(with_site.some(matching({ s_expression })), `Expected ${s_expression}`)
    }
  })

  itParallel('matches a finding_site due_to inferred from the SNOMED definition of the concept', async () => {
    // SNOMED defines Stenosis of nostril as having Finding site = a nasal structure, so it
    // satisfies the nasal finding_site due_to without any finding_site attribute being recorded
    const result = await checkFors(
      await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db),
      '(clinical_finding (snomed_concept "Stenosis of nostril" "disorder"))',
    )
    for (const s_expression of URGENT_NOSE_CHECK_FORS) {
      assert(result.some(matching({ s_expression })), `Expected ${s_expression}`)
    }
  })

  itParallel('reports an existing record for check_for findings already recorded in this encounter', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    await insertFindings(encounter, [
      '(no (clinical_finding (snomed_concept "Difficulty swallowing" "finding")))',
      '(clinical_finding (snomed_concept "Diplopia" "disorder"))',
    ])

    const result = await checkFors(encounter, '(clinical_finding (snomed_concept "Insect bite - wound" "disorder"))')

    assertMatches(
      result.filter((r) => r.existing_record),
      [
        {
          s_expression: normalForm('(clinical_finding (snomed_concept "Difficulty swallowing" "finding"))'),
          existing_record: {
            s_expression: inverseSExpression(asFinding('(no (clinical_finding (snomed_concept "Difficulty swallowing" "finding")))')),
            existence: 'No',
          },
        },
        {
          s_expression: normalForm('(clinical_finding (snomed_concept "Diplopia" "disorder"))'),
          existing_record: {
            s_expression: normalForm('(clinical_finding (snomed_concept "Diplopia" "disorder"))'),
            existence: 'Yes',
          },
        },
      ],
    )
  })

  itParallel('rejects a negative finding, as only positives are dry run', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    await assertRejects(
      () => checkFors(encounter, '(no (clinical_finding (snomed_concept "Insect bite - wound" "disorder")))'),
      AssertionError,
      'dry run only used to test against hypothetical positive findings',
    )
  })

  itParallel('returns nothing for a finding no task is due to', async () => {
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
    const result = await checkFors(encounter, '(clinical_finding (snomed_concept "Hiccoughs" "finding"))')
    assertEquals(result, [])
  })

  describeParallel('would_indicate_priority', () => {
    itParallel('reports the priority the finding would raise triage to', async () => {
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const muscle_weakness = '(clinical_finding (snomed_concept "Generalized muscle weakness" "finding"))'

      // 'Urgent: bite with danger signs' needs a bite on record alongside the danger sign
      assertEquals((await dryRun(encounter, muscle_weakness)).would_indicate_priority, null)

      await insertFindings(encounter, ['(clinical_finding (snomed_concept "Bite - wound" "disorder"))'])

      assertEquals((await dryRun(encounter, muscle_weakness)).would_indicate_priority, 'Urgent')
    })

    itParallel('is null, alongside no diagnoses, for a finding no rule is due to', async () => {
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const result = await dryRun(encounter, '(clinical_finding (snomed_concept "Hiccoughs" "finding"))')
      assertEquals(result, { findings_to_check_for: [], would_indicate_diagnoses: [], would_indicate_priority: null })
    })
  })

  describeParallel('would_indicate_diagnoses', () => {
    itParallel('groups the diagnosis rules a finding would satisfy by concept', async () => {
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const result = await dryRun(encounter, ITCHING_SUDDEN_ONSET)

      const anaphylaxis = indicatedDiagnosis(result, 'Anaphylaxis')
      assertMatches(anaphylaxis.diagnosis, [
        { type: 'system_diagnosis_rule', snomed_concept: { name: 'Anaphylaxis', category: 'disorder' }, certainty: 'possible' },
      ])

      // One entry per concept
      const names = result.would_indicate_diagnoses.map((d) => d.diagnosis[0].snomed_concept.name)
      assertEquals(names, uniq(names).toSorted())
      for (const entry of result.would_indicate_diagnoses) {
        assertEquals(uniq(entry.diagnosis.map((e) => e.snomed_concept.id)).length, 1, 'Every effect in an entry indicates the same concept')
      }
    })

    itParallel('lists the additional check_for findings the tasks due to the diagnosis would prompt for', async () => {
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const result = await dryRun(encounter, ITCHING_SUDDEN_ONSET)

      const anaphylaxis = indicatedDiagnosis(result, 'Anaphylaxis')
      assertEquals(
        sortBy(anaphylaxis.findings_to_check_for, 's_expression').map((f) => f.s_expression),
        CHECK_FOR_ANAPHYLAXIS_CHECK_FORS,
      )
      assert(anaphylaxis.findings_to_check_for.every((f) => f.task_ids.includes('Check for anaphylaxis')))
      assert(anaphylaxis.findings_to_check_for.every((f) => f.existing_record === null))

      // Check for anaphylaxis is due to the diagnosis, not the finding, so it is not among the finding's own prompts
      assert(!result.findings_to_check_for.some((f) => f.task_ids.includes('Check for anaphylaxis')))
    })

    itParallel('reports an existing record for check_for findings the diagnosis prompts for', async () => {
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      await insertFindings(encounter, ['(no (clinical_finding (snomed_concept "Insect sting" "disorder")))'])

      const anaphylaxis = indicatedDiagnosis(await dryRun(encounter, ITCHING_SUDDEN_ONSET), 'Anaphylaxis')
      assertMatches(
        anaphylaxis.findings_to_check_for.filter((f) => f.existing_record),
        [{
          s_expression: normalForm('(clinical_finding (snomed_concept "Insect sting" "disorder"))'),
          existing_record: { existence: 'No' },
        }],
      )
    })

    itParallel('does not raise the priority for a certainty the priority rule is not due to', async () => {
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      // Urgent: Anaphylaxis is due to (active_condition Anaphylaxis): probable or definite, not possible
      const anaphylaxis = indicatedDiagnosis(await dryRun(encounter, ITCHING_SUDDEN_ONSET), 'Anaphylaxis')
      assertMatches(anaphylaxis.diagnosis, [{ certainty: 'possible' }])
      assertEquals(anaphylaxis.would_indicate_priority, null)
    })

    itParallel('raises the priority a probable diagnosis is due to, combining the finding with recorded evidence', async () => {
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const drowsy = '(clinical_finding (snomed_concept "Drowsy" "finding"))'

      // Diagnose probable meningitis based on fever needs a stiff neck and nausea alongside drowsiness
      const before = await dryRun(encounter, drowsy)
      assert(!before.would_indicate_diagnoses.some((d) => d.diagnosis[0].snomed_concept.name === 'Meningitis'))

      await insertFindings(encounter, [
        '(clinical_finding (snomed_concept "Stiff neck" "finding"))',
        '(clinical_finding (snomed_concept "Nausea" "finding"))',
      ])

      const meningitis = indicatedDiagnosis(await dryRun(encounter, drowsy), 'Meningitis')
      assertMatches(meningitis.diagnosis, [{ certainty: 'probable' }])
      // Urgent: probable meningitis is due to (active_condition Meningitis)
      assertEquals(meningitis.would_indicate_priority, 'Urgent')
    })

    itParallel('matches what the real pipeline does once the diagnosis is recorded', async () => {
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const { patient_id, patient_encounter_id } = encounter

      const dry_run = indicatedDiagnosis(await dryRun(encounter, ITCHING_SUDDEN_ONSET), 'Anaphylaxis')

      const { new_records } = await insertFindings(encounter, [ITCHING_SUDDEN_ONSET])
      const diagnoses_result = await system_diagnosis_rules.insertSystemDiagnosesIfNotAlreadyIdentified(db, {
        ...new_records,
        listener_id: 'test',
        listener_name: 'test',
      })
      assert(diagnoses_result.startsWith('Inserted '), diagnoses_result)
      const recorded = await patient_evaluations.findOne(db, {
        patient_id,
        s_expression: '(diagnosis (snomed_concept "Anaphylaxis" "disorder") possible)',
      })
      const from_diagnosis: NewRecordsToConsider = {
        patient_id,
        patient_encounter_id,
        patient_age_determination: 'adult',
        records: [{ id: recorded.id, existence: 'Yes' }],
      }

      // What EvaluationAdded's insertTasksIfNotAlreadyIdentified would insert
      const tasks_to_insert = await additional_tasks.getTasksToInsertUsingPreComputedTables(db, from_diagnosis)
      assert(!isString(tasks_to_insert))
      const actual_check_fors = uniq(
        tasks_to_insert.flatMap((task) => isCheckFor(task.to_be_done) ? task.to_be_done.value.map((f) => inverseSExpression(f)) : []),
      ).toSorted()
      assertEquals(sortBy(dry_run.findings_to_check_for, 's_expression').map((f) => f.s_expression), actual_check_fors)

      // What EvaluationAdded's insertSystemPriorityEvaluationsIfNotAlreadyIdentified would raise triage to
      const priority_rules = await rules_with_evidence.getApplicableBasedOnNewRecords(db, from_diagnosis, 'system_priority_evaluation')
      assert(!isString(priority_rules))
      const actual_priority = priority_rules.reduce<null | Priority>((acc, rule) => {
        assert(rule.rule_effect.type === 'system_priority_evaluation')
        return higherPriority(rule.rule_effect.priority, acc) ?? null
      }, null)
      assertEquals(dry_run.would_indicate_priority, actual_priority)
    })
  })

  describeParallel('what the finding causes', () => {
    // Urgent: bite/sting with muscle weakness is (and (or Bite - wound Venomous sting) Muscle weakness)
    const MUSCLE_WEAKNESS = '(clinical_finding (snomed_concept "Muscle weakness" "finding"))'
    const VENOMOUS_STING = '(clinical_finding (snomed_concept "Venomous sting" "disorder"))'

    itParallel('reports a rule the finding makes apply', async () => {
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      assertEquals((await dryRun(encounter, VENOMOUS_STING)).would_indicate_priority, null)

      await insertFindings(encounter, [MUSCLE_WEAKNESS])

      assertEquals((await dryRun(encounter, VENOMOUS_STING)).would_indicate_priority, 'Urgent')
    })

    itParallel("does not report a rule the patient's records already satisfied without the finding", async () => {
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      await insertFindings(encounter, [
        MUSCLE_WEAKNESS,
        '(clinical_finding (snomed_concept "Bite - wound" "disorder"))',
      ])

      // The rule applies with the sting too, but the bite already made it apply
      assertEquals((await dryRun(encounter, VENOMOUS_STING)).would_indicate_priority, null)
    })

    /*
      What the rule would do is already present (rule_effects.alreadyPresent, as the listeners
      use): here a diagnosis of the concept at a certainty the rule would not replace, made by
      whatever means.
    */
    itParallel('does not report a rule whose effect the patient already has', async () => {
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
      const { patient_id, patient_encounter_id } = encounter
      indicatedDiagnosis(await dryRun(encounter, ITCHING_SUDDEN_ONSET), 'Anaphylaxis')

      await system_diagnosis_rules.insertOne(db, {
        patient_id,
        patient_encounter_id,
        patient_age_determination: 'adult',
        matching_finding_ids: [],
        diagnosis_node: diagnosisToEvaluation({
          snomed_concept: { atom: 'snomed_concept', name: 'Anaphylaxis', category: 'disorder' },
          certainty_qualifier: 'possible',
        }),
        rule_id: await anySystemDiagnosisRuleId(db),
      })

      const result = await dryRun(encounter, ITCHING_SUDDEN_ONSET)
      assert(!result.would_indicate_diagnoses.some((d) => d.diagnosis[0].snomed_concept.name === 'Anaphylaxis'))
    })

    describeParallel('a No the finding contradicts', () => {
      /*
        Diagnose probable acute bronchitis needs a cough with onset in the last 2 weeks, a common cold,
        a No to recurrent cough, to crackles and to bronchial breathing, and one of tight chest, chest
        pain or productive cough
      */
      async function encounterOneSymptomFromAcuteBronchitis() {
        const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)
        await insertFindings(encounter, [
          `(clinical_finding (snomed_concept "Cough" "finding") (event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(24 * 7)}"))`,
          '(clinical_finding (snomed_concept "Common cold" "disorder"))',
        ])
        await insertFindings(encounter, [
          '(no (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))',
        ])
        await insertFindings(encounter, ['(no (clinical_finding (snomed_concept "Respiratory crackles" "finding")))'])
        await insertFindings(encounter, ['(no (clinical_finding (snomed_concept "Bronchial breathing" "finding")))'])
        return encounter
      }

      const indicatesAcuteBronchitis = (result: RulesDryRun) =>
        result.would_indicate_diagnoses.some((d) => d.diagnosis[0].snomed_concept.name === 'Acute bronchitis')

      itParallel('still counts when the finding does not contradict it', async () => {
        const encounter = await encounterOneSymptomFromAcuteBronchitis()
        const result = await dryRun(encounter, '(clinical_finding (snomed_concept "Productive cough" "finding"))')
        assert(indicatesAcuteBronchitis(result))
      })

      itParallel('no longer counts once the finding contradicts it', async () => {
        const encounter = await encounterOneSymptomFromAcuteBronchitis()
        // A recurrent productive cough is a recurrent cough, so the No to one is no longer true
        const result = await dryRun(
          encounter,
          '(clinical_finding (snomed_concept "Productive cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))',
        )
        assert(!indicatesAcuteBronchitis(result))
      })
    })
  })

  describeParallel('parity with the real pipeline', () => {
    const s_expressions = uniq([
      ...WARNING_SIGNS.adult.map((sign) => sign.clinical_finding_s_expression),
      ...COMMON_SYMPTOMS.map((symptom) => symptom.clinical_finding_s_expression),
    ])

    itParallel('produces the same check_for findings as actually inserting the finding', async () => {
      const mismatches = await pMap(s_expressions, async (s_expression) => {
        const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db)

        const dry_run = await checkFors(encounter, s_expression)

        const { new_records } = await insertFindings(encounter, [s_expression])
        const tasks_to_insert = await additional_tasks.getTasksToInsertUsingPreComputedTables(db, new_records)
        assert(!isString(tasks_to_insert))

        const actual = uniq(tasks_to_insert.flatMap((task) => isCheckFor(task.to_be_done) ? task.to_be_done.value.map((f) => inverseSExpression(f)) : []))
          .toSorted()

        const expected = dry_run.map((r) => r.s_expression)
        if (JSON.stringify(actual) === JSON.stringify(expected)) return null
        return { s_expression, dry_run: expected, actual }
      }, { concurrency: 4 })

      assertEquals(mismatches.filter(Boolean), [])
    })

    itParallel('exercises at least one warning sign with a qualifier', () => {
      assertMatches(s_expressions.filter((s) => s.includes('(qualifier')), z.array(z.string()).min(1))
    })
  })
})
