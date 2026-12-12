import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from 'test/_helpers/workflows.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { patient_evaluations } from '../../db/models/patient_evaluations.ts'
import { patient_record_satisfying_due_tos } from '../../db/models/patient_record_satisfying_due_tos.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { parseWithSchema } from '../../shared/s_expression.ts'
import { insertable_finding_base, measurement_comparator } from '../../shared/s_expression_schemas.ts'
import { anySystemDiagnosisRuleId } from 'test/_helpers/system_diagnosis_rule.ts'
import { AgeDetermination, TrxOrDb } from '../../types.ts'
import { sql } from 'kysely'
import { asResult, asResultAsync } from '../../util/asResult.ts'

/*
  Positive records are tagged with the due_tos live evaluation (buildExpression) confirms for them,
  from candidates read off the due_to pointer tables (patient_record_satisfying_due_tos.afterInsert).
  One test per kind of due_to, then a drift check over every seeded due_to that can be inserted as a
  record: the candidate query must never leave out a due_to live evaluation would confirm.
*/

const WARNING_SIGNS_STEP = WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs

async function setup(trx: TrxOrDb = db) {
  const { employee, patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(trx)
  return {
    patient_id,
    patient_encounter_id,
    patient_encounter_employee_id: employee.patient_encounter_employee_id,
    employment_id: employee.employee_id,
    patient_age_determination: 'adult' as const,
    procedure: { create_with_specific_snomed_concept_id: WARNING_SIGNS_STEP.snomed_concept_id },
  }
}

type Setup = Awaited<ReturnType<typeof setup>>

async function tagsOf(trx: TrxOrDb, patient_record_id: string) {
  const rows = await trx.selectFrom('patient_record_satisfying_due_tos')
    .innerJoin('due_to', 'due_to.id', 'patient_record_satisfying_due_tos.due_to_id')
    .where('patient_record_satisfying_due_tos.patient_record_id', '=', patient_record_id)
    .select('due_to.s_expression')
    .execute()
  return new Set(rows.map((row) => row.s_expression))
}

async function insertFinding(trx: TrxOrDb, s: Setup, finding: string) {
  const { records } = await patient_findings.insertOnePositive(trx, { ...s, finding: parseWithSchema(finding, insertable_finding_base) })
  const [record] = records
  assert(record)
  return record.id
}

async function insertMeasurement(trx: TrxOrDb, s: Setup, measurement: string) {
  const { records } = await patient_findings.insertMeasurements(trx, { ...s, measurements: [parseWithSchema(measurement, measurement_comparator)] })
  const [record] = records
  assert(record)
  return record.id
}

function hoursAgo(hours: number) {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

const HEADACHE = '(snomed_concept "Headache" "finding")'

describeParallel('tagging positive records through live evaluation', () => {
  afterAll(() => db.destroy())

  itParallel('a finding is tagged with the finding due_to of its concept and of its ancestors', async () => {
    const s = await setup()
    const tags = await tagsOf(db, await insertFinding(db, s, '(clinical_finding (snomed_concept "Bite - wound" "disorder"))'))
    assert(tags.has('(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Bite - wound" "disorder"))'), [...tags].join('\n'))
    assert(tags.has('(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Wound" "disorder"))'), [...tags].join('\n'))
  })

  itParallel('a qualified due_to needs the qualifier on the record', async () => {
    const s = await setup()
    const severe_qualifier = '(qualifier (snomed_concept "Severe (severity modifier)" "qualifier value"))'
    const qualified = `(finding (snomed_concept "Clinical finding" "finding") ${HEADACHE} ${severe_qualifier})`
    const bare = await tagsOf(db, await insertFinding(db, s, `(clinical_finding ${HEADACHE})`))
    const severe = await tagsOf(db, await insertFinding(db, s, `(clinical_finding ${HEADACHE} ${severe_qualifier})`))
    assertEquals({ bare: bare.has(qualified), severe: severe.has(qualified) }, { bare: false, severe: true })
  })

  itParallel('a finding is tagged with (active (condition X)) for its concept', async () => {
    const s = await setup()
    const tags = await tagsOf(db, await insertFinding(db, s, '(clinical_finding (snomed_concept "Diabetes mellitus" "disorder"))'))
    assert(tags.has('(active (condition (snomed_concept "Diabetes mellitus" "disorder")))'), [...tags].join('\n'))
  })

  itParallel('a finding is tagged with a finding_site due_to its concept is defined by SNOMED to have', async () => {
    const s = await setup()
    const tags = await tagsOf(db, await insertFinding(db, s, '(clinical_finding (snomed_concept "Abnormal prominence of acromion" "finding"))'))
    assert(
      tags.has(
        '(finding (snomed_concept "Clinical finding" "finding") (attribute (snomed_concept "Finding site" "attribute") (snomed_concept "Upper limb structure" "body structure")))',
      ),
      [...tags].join('\n'),
    )
  })

  itParallel('a measurement is tagged with the comparison it satisfies and not the one it does not', async () => {
    const s = await setup()
    const tags = await tagsOf(db, await insertMeasurement(db, s, '(= (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 8)'))
    assert(tags.has('(< (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 9)'), [...tags].join('\n'))
    assert(![...tags].some((tag) => tag.startsWith('(> (measurement (snomed_concept "Respiratory rate"')), [...tags].join('\n'))
  })

  itParallel('a finding whose onset is long enough ago is tagged with the event time comparison', async () => {
    const s = await setup()
    const onset = '(>= (onset (finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Constipation" "finding"))) (time_ago 24 hours))'
    const long_ago = await tagsOf(
      db,
      await insertFinding(
        db,
        s,
        `(clinical_finding (snomed_concept "Constipation" "finding") (event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(48)}"))`,
      ),
    )
    const recent = await tagsOf(
      db,
      await insertFinding(
        db,
        s,
        `(clinical_finding (snomed_concept "Constipation" "finding") (event (snomed_concept "Time of onset" "observable entity") "${hoursAgo(2)}"))`,
      ),
    )
    assertEquals({ long_ago: long_ago.has(onset), recent: recent.has(onset) }, { long_ago: true, recent: false })
  })

  itParallel('a probable diagnosis is tagged with (active (condition X)), a possible one only with the possible condition', async () => {
    const s = await setup()
    async function diagnose(certainty: 'probable' | 'possible') {
      const rule_id = await anySystemDiagnosisRuleId(db)
      const inserted = await patient_evaluations.insertOneNested(db, {
        patient_id: s.patient_id,
        patient_encounter_id: s.patient_encounter_id,
        by_system: true,
        rule_id,
        evaluation: `(diagnosis (snomed_concept "Meningitis" "disorder") ${certainty})`,
      }).executeTakeFirstOrThrow()
      await patient_record_satisfying_due_tos.afterInsert(db, {
        ...s,
        existence: 'Yes',
        author: { by_system: true, rule_id },
        record_ids: [inserted.evaluation_id],
      })
      return tagsOf(db, inserted.evaluation_id)
    }
    const condition = '(active (condition (snomed_concept "Meningitis" "disorder")))'
    assertEquals({ probable: (await diagnose('probable')).has(condition), possible: (await diagnose('possible')).has(condition) }, {
      probable: true,
      possible: false,
    })
  })

  /*
    Every seeded positive due_to that can be inserted as a record (a finding, a finding site, a
    condition as its finding, a measurement comparison as a measurement that satisfies it) is
    inserted for one patient, inside a transaction that is rolled back, and must come back tagged
    with that due_to. A miss is a candidate query that left out a due_to live evaluation confirms.
    Exclusions, event times and evaluations are covered by the tests above.
  */
  itParallel('drift check: every insertable seeded due_to tags the record that spells it out', async () => {
    const due_tos = await db.selectFrom('due_to')
      .where('due_to.negative', '=', false)
      .where('due_to.age_determinations', '@>', sql<AgeDetermination[]>`ARRAY['adult']::age_determination[]`)
      .where('due_to.s_expression', 'not like', '%excluding%')
      .where('due_to.s_expression', 'not like', '%onset%')
      .select('due_to.s_expression')
      .orderBy('due_to.s_expression')
      .execute()

    const misses: string[] = []
    const skipped: string[] = []
    let checked = 0
    const rolled_back = await asResultAsync(() =>
      db.transaction().execute(async (trx) => {
        const s = await setup(trx)
        for (const { s_expression } of due_tos) {
          const insertion = asInsertion(s_expression)
          if (!insertion) {
            skipped.push(s_expression)
            continue
          }
          const record_id = insertion.kind === 'finding'
            ? await insertFinding(trx, s, insertion.s_expression)
            : await insertMeasurement(trx, s, insertion.s_expression)
          checked++
          if (!(await tagsOf(trx, record_id)).has(s_expression)) misses.push(s_expression)
        }
        throw new Error('roll back')
      })
    )
    assert(!rolled_back.success && rolled_back.error.message === 'roll back', String(!rolled_back.success && rolled_back.error))
    assert(checked > 1000, `only ${checked} due_tos could be inserted (skipped ${skipped.length}):\n${skipped.slice(0, 20).join('\n')}`)
    assertEquals(misses, [])
  })
})

// The record that spells out a due_to, or undefined for one that cannot be inserted as a record
function asInsertion(s_expression: string): { kind: 'finding' | 'measurement'; s_expression: string } | undefined {
  const condition = s_expression.match(/^\((?:active |history )?\(?condition (\(snomed_concept "[^"]+" "[^"]+"\))/)
  if (condition) return { kind: 'finding', s_expression: `(clinical_finding ${condition[1]})` }

  const comparison = s_expression.match(/^\((>=|<=|>|<|=) (\(measurement .+\)) (-?[0-9.]+)\)$/)
  if (comparison) {
    const [, comparator, measurement, value] = comparison
    const n = Number(value)
    const satisfying = comparator === '>' ? n + 1 : comparator === '<' ? n - 1 : n
    return { kind: 'measurement', s_expression: `(= ${measurement} ${satisfying})` }
  }

  if (!s_expression.startsWith('(finding ')) return
  const parsed = asResult(() => parseWithSchema(s_expression, insertable_finding_base))
  if (!parsed.success) return
  return { kind: 'finding', s_expression }
}
