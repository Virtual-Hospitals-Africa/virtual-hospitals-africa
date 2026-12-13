import { afterAll } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import {
  active,
  altered,
  DIABETES,
  diagnosis,
  Entry,
  GLUCOSE_METABOLISM_DISORDER,
  historyFinding,
  inError,
  no,
  NO_SECOND_ENCOUNTER,
  noActive,
  Scenario,
  statusYes,
  together,
  TYPE_2_DIABETES,
  yes,
} from 'test/_helpers/active_condition_scenarios.ts'
import { OBSOLETE, RESOLVED } from '../../shared/snomed_concepts.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { markEnteredInError } from '../../db/models/patient_records_base.ts'
import { parseWithSchema } from '../../shared/s_expression.ts'
import { insertable_finding_base } from '../../shared/s_expression_schemas.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'

/*
  The later of two contradicting answers supersedes the earlier one. A Yes and a No contradict each
  other when the Yes is on the No's concept or a narrower one and satisfies the No's positive form
  (its qualifiers):
    - a Yes (a finding, a status attribute, or a probable or definite diagnosis) marks an earlier
      No OBSOLETE: it no longer counts for anything;
    - a No marks an earlier Yes (a finding, a status attribute, or a diagnosis of any certainty)
      RESOLVED: it no longer counts for an active condition, but still for its history.
  A No on a narrower concept than the Yes contradicts neither way. The marker is an evaluation of
  the earlier record with the later one as its evidence (DUE_TO), and it is undone with it.

  Each test reads: what was recorded in the first encounter, then in the second, then which records
  stand marked, as "<existence> <its concept> by <the later record's concept>".
*/

const COUGH = '(snomed_concept "Cough" "finding")'
const RECURRENT = '(qualifier (snomed_concept "Recurrent" "qualifier value"))'
const YES_RECURRENT_COUGH = `(clinical_finding ${COUGH} ${RECURRENT})`
const NO_RECURRENT_COUGH = `(no (clinical_finding ${COUGH} ${RECURRENT}))`

const MARKERS = { OBSOLETE, RESOLVED }

// The patient's records still-validly marked `marker`, as "<existence> <its concept> by <the later record's concept>"
async function marked(patient_id: string, marker: keyof typeof MARKERS): Promise<string[]> {
  const rows = await db.selectFrom('patient_records as markers')
    .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'markers.id')
    .innerJoin('patient_evaluations', 'patient_evaluations.id', 'markers.id')
    .innerJoin('patient_records_aggregated as earlier', 'earlier.id', 'patient_evaluations.evaluates_record_id')
    .leftJoin('patient_record_relations', 'patient_record_relations.source_id', 'markers.id')
    .leftJoin('patient_records_aggregated as later', 'later.id', 'patient_record_relations.destination_id')
    .where('markers.patient_id', '=', patient_id)
    .where('markers.specific_snomed_concept_id', '=', MARKERS[marker].id)
    .select(['earlier.specific_snomed_concept_name as earlier', 'earlier.existence', 'later.specific_snomed_concept_name as later'])
    .execute()
  return rows.map((row) => `${row.existence} ${row.earlier} by ${row.later}`).sort()
}

function marks(marker: keyof typeof MARKERS) {
  return (first: Entry[], second: Entry[], expected: string[]) =>
    itParallel(`first ${JSON.stringify(first)}, second ${JSON.stringify(second)} => ${JSON.stringify(expected)}`, async () => {
      const scenario = await Scenario.create(first, second)
      assertEquals(await marked(scenario.patient_id, marker), expected)
    })
}

const obsoletes = marks('OBSOLETE')
const resolves = marks('RESOLVED')

describeParallel('markers written when a later answer contradicts an earlier one', () => {
  afterAll(() => db.destroy())

  describeParallel('OBSOLETE, when a Yes contradicts an earlier No', () => {
    describeParallel('by concept', () => {
      obsoletes([no(DIABETES)], [yes(DIABETES)], ['No Diabetes mellitus by Diabetes mellitus'])
      obsoletes([no(GLUCOSE_METABOLISM_DISORDER)], [yes(DIABETES)], ['No Disorder of glucose metabolism by Diabetes mellitus'])
      obsoletes([no(TYPE_2_DIABETES)], [yes(DIABETES)], [])
      obsoletes([no(DIABETES)], [], [])
      obsoletes([yes(DIABETES)], [no(DIABETES)], [])
    })

    describeParallel('by qualifiers', () => {
      obsoletes([no(COUGH)], [YES_RECURRENT_COUGH], ['No Cough by Cough'])
      obsoletes([NO_RECURRENT_COUGH], [yes(COUGH)], [])
      obsoletes([NO_RECURRENT_COUGH], [YES_RECURRENT_COUGH], ['No Cough by Cough'])
    })

    describeParallel('by what kind of Yes', () => {
      obsoletes([no(DIABETES)], [statusYes(DIABETES)], ['No Diabetes mellitus by Diabetes mellitus'])
      obsoletes([no(DIABETES)], [diagnosis(DIABETES, 'probable')], ['No Diabetes mellitus by Diabetes mellitus'])
      obsoletes([no(DIABETES)], [diagnosis(DIABETES, 'definite')], ['No Diabetes mellitus by Diabetes mellitus'])
      obsoletes([no(DIABETES)], [diagnosis(DIABETES, 'possible')], [])
    })

    describeParallel('in one encounter, or one submission', () => {
      obsoletes([no(DIABETES), yes(DIABETES)], [], ['No Diabetes mellitus by Diabetes mellitus'])
      obsoletes([together(yes(DIABETES), no(DIABETES))], [], ['No Diabetes mellitus by Diabetes mellitus'])
    })

    describeParallel('undone with the Yes', () => {
      obsoletes([no(DIABETES)], [inError(yes(DIABETES))], [])
      obsoletes([no(DIABETES)], [altered(yes(DIABETES))], [])
    })

    // As a finding altered with a replacement is: the replacement is recorded before the original is retracted
    itParallel('stays obsolete when the Yes that made it so is retracted after another Yes to it', async () => {
      const scenario = await Scenario.create([no(DIABETES), statusYes(DIABETES)], [yes(DIABETES)])
      const status_yes = await db.selectFrom('patient_findings')
        .where('id', '=', scenario.idOf(statusYes(DIABETES)))
        .select(['id', 'procedure_id'])
        .executeTakeFirstOrThrow()
      await markEnteredInError(db, {
        patient_id: scenario.patient_id,
        patient_encounter_id: scenario.current.patient_encounter_id,
        employment_id: scenario.current.employee.employee_id,
        procedure_id: status_yes.procedure_id,
        altered_record_ids: [status_yes.id],
      })
      assertEquals(await marked(scenario.patient_id, 'OBSOLETE'), ['No Diabetes mellitus by Diabetes mellitus'])
      assertEquals((await scenario.satisfies(noActive(DIABETES))).satisfied, false)
    })

    itParallel('a contradicted No no longer satisfies (no (clinical_finding X)) either', async () => {
      const scenario = await Scenario.create([no(COUGH), yes(COUGH)], NO_SECOND_ENCOUNTER)
      assertEquals((await scenario.satisfies(`(no (clinical_finding ${COUGH}))`)).satisfied, false)
    })

    itParallel('a contradicted No no longer satisfies (no (active (condition X)))', async () => {
      const scenario = await Scenario.create([no(DIABETES)], [yes(DIABETES)])
      assertEquals((await scenario.satisfies(noActive(DIABETES))).satisfied, false)
    })
  })

  describeParallel('RESOLVED, when a No contradicts an earlier Yes', () => {
    describeParallel('by concept', () => {
      resolves([yes(DIABETES)], [no(DIABETES)], ['Yes Diabetes mellitus by Diabetes mellitus'])
      resolves([yes(TYPE_2_DIABETES)], [no(DIABETES)], ['Yes Diabetes mellitus type 2 by Diabetes mellitus'])
      resolves([yes(DIABETES)], [no(TYPE_2_DIABETES)], [])
      resolves([no(DIABETES)], [yes(DIABETES)], [])
    })

    describeParallel('by qualifiers', () => {
      resolves([YES_RECURRENT_COUGH], [no(COUGH)], ['Yes Cough by Cough'])
      resolves([yes(COUGH)], [NO_RECURRENT_COUGH], [])
      resolves([YES_RECURRENT_COUGH], [NO_RECURRENT_COUGH], ['Yes Cough by Cough'])
    })

    describeParallel('by what kind of Yes', () => {
      resolves([statusYes(DIABETES)], [no(DIABETES)], ['Yes Diabetes mellitus by Diabetes mellitus'])
      resolves([diagnosis(DIABETES, 'probable')], [no(DIABETES)], ['Yes Diabetes mellitus by Diabetes mellitus'])
      resolves([diagnosis(DIABETES, 'possible')], [no(DIABETES)], ['Yes Diabetes mellitus by Diabetes mellitus'])
    })

    describeParallel('undone with the No', () => {
      resolves([yes(DIABETES)], [inError(no(DIABETES))], [])
    })

    describeParallel('patient_findings.recordResolved, the nurse saying an earlier Yes is no longer present', () => {
      // As the page would send it: the record's id and what it was recorded as
      async function recordResolved(scenario: Scenario, record_id: string, s_expression: string) {
        const { current } = scenario
        return await patient_findings.recordResolved(db, {
          patient_id: scenario.patient_id,
          patient_encounter_id: current.patient_encounter_id,
          patient_encounter_employee_id: current.employee.patient_encounter_employee_id,
          employment_id: current.employee.employee_id,
          patient_age_determination: 'adult',
          procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id },
          record_id,
          s_expression: parseWithSchema(s_expression, insertable_finding_base),
        })
      }

      itParallel('records its No in this encounter, which resolves it', async () => {
        const scenario = await Scenario.create([YES_RECURRENT_COUGH], [])
        const result = await recordResolved(scenario, scenario.idOf(YES_RECURRENT_COUGH), YES_RECURRENT_COUGH)
        assertEquals(result.resolved, true)
        assertEquals(await marked(scenario.patient_id, 'RESOLVED'), ['Yes Cough by Cough'])
        const no_records = await db.selectFrom('patient_records_aggregated').where('id', 'in', result.records.map((r) => r.id))
          .select(['patient_encounter_id', 'existence', 'specific_snomed_concept_name']).execute()
        assertEquals(no_records, [{ patient_encounter_id: scenario.current.patient_encounter_id, existence: 'No', specific_snomed_concept_name: 'Cough' }])
      })

      itParallel('does not resolve a record that is not what was sent, a No, or a record entered in error', async () => {
        const not_what_was_sent = await Scenario.create([yes(COUGH)], [])
        const a_no = await Scenario.create([no(COUGH)], [])
        const in_error = await Scenario.create([inError(yes(COUGH))], [])
        assertEquals({
          not_what_was_sent: (await recordResolved(not_what_was_sent, not_what_was_sent.idOf(yes(COUGH)), yes(DIABETES))).resolved,
          a_no: (await recordResolved(a_no, a_no.idOf(no(COUGH)), yes(COUGH))).resolved,
          in_error: (await recordResolved(in_error, in_error.idOf(yes(COUGH)), yes(COUGH))).resolved,
        }, { not_what_was_sent: false, a_no: false, in_error: false })
      })
    })

    itParallel('a resolved Yes no longer satisfies (active (condition X)) but still satisfies (history (clinical_finding X))', async () => {
      const scenario = await Scenario.create([yes(DIABETES)], [no(DIABETES)])
      assertEquals({
        active: (await scenario.satisfies(active(DIABETES))).satisfied,
        history: (await scenario.satisfies(historyFinding(DIABETES))).satisfied,
      }, { active: false, history: true })
    })
  })
})
