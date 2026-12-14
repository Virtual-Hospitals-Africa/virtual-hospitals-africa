import { afterAll } from 'std/testing/bdd.ts'
import { HttpError } from 'fresh'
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
  resolving,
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
import { diagnosis as diagnosis_schema, insertable_finding_base } from '../../shared/s_expression_schemas.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'

/*
  The later of two contradicting answers supersedes the earlier one. A Yes and a No contradict each
  other when the Yes is on the No's concept or a narrower one and satisfies the No's positive form
  (its qualifiers):
    - a Yes (a finding, a status attribute, or a probable or definite diagnosis) marks an earlier
      No OBSOLETE: it no longer counts for anything;
    - a No given as the answer that earlier Yeses are no longer present (the resolve route, brief
      history) marks an earlier Yes (a finding, a status attribute, or a diagnosis of any certainty)
      RESOLVED: it no longer counts for an active condition, but still for its history. Any other
      No marks nothing.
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

  /*
    RESOLVED is an explicit answer that an earlier Yes is no longer present: the resolve route (the
    "Since the last visit" panel's No) or a brief-history No. Only such a No marks the Yeses it
    contradicts. Any other No (an unchecked warning sign, none of the above, a vitals answer) resolves
    nothing, so a known condition is never retired by a routine answer (decided 2026-12-12).
  */
  describeParallel('RESOLVED, when a No resolving earlier Yeses contradicts one', () => {
    describeParallel('not by a No that resolves nothing', () => {
      resolves([yes(DIABETES)], [no(DIABETES)], [])
      resolves([statusYes(DIABETES)], [no(DIABETES)], [])
      resolves([diagnosis(DIABETES, 'probable')], [no(DIABETES)], [])
      resolves([yes(TYPE_2_DIABETES)], [no(DIABETES)], [])

      itParallel('a known condition stays active after a No to it that resolves nothing', async () => {
        const scenario = await Scenario.create([statusYes(DIABETES)], [no(DIABETES)])
        assertEquals({
          active: (await scenario.satisfies(active(DIABETES))).satisfied,
          no_active: (await scenario.satisfies(noActive(DIABETES))).satisfied,
        }, { active: true, no_active: false })
      })
    })

    describeParallel('by concept', () => {
      resolves([yes(DIABETES)], [resolving(no(DIABETES))], ['Yes Diabetes mellitus by Diabetes mellitus'])
      // Each record is resolved as it was recorded, so by its own No
      resolves([yes(TYPE_2_DIABETES)], [resolving(no(DIABETES))], ['Yes Diabetes mellitus type 2 by Diabetes mellitus type 2'])
      resolves([yes(DIABETES)], [resolving(no(TYPE_2_DIABETES))], [])
      resolves([no(DIABETES)], [yes(DIABETES)], [])
    })

    describeParallel('by qualifiers', () => {
      resolves([YES_RECURRENT_COUGH], [resolving(no(COUGH))], ['Yes Cough by Cough'])
      resolves([yes(COUGH)], [resolving(NO_RECURRENT_COUGH)], [])
      resolves([YES_RECURRENT_COUGH], [resolving(NO_RECURRENT_COUGH)], ['Yes Cough by Cough'])
    })

    describeParallel('by what kind of Yes', () => {
      resolves([statusYes(DIABETES)], [resolving(no(DIABETES))], ['Yes Diabetes mellitus by Diabetes mellitus'])
      // A diagnosis has no No: it is only marked, with nothing as the marker's evidence
      resolves([diagnosis(DIABETES, 'probable')], [resolving(no(DIABETES))], ['Yes Diabetes mellitus by null'])
      resolves([diagnosis(DIABETES, 'possible')], [resolving(no(DIABETES))], ['Yes Diabetes mellitus by null'])
    })

    itParallel('is undone with the No', async () => {
      const scenario = await Scenario.create([yes(DIABETES)], [resolving(no(DIABETES))])
      const resolving_no = await db.selectFrom('patient_findings')
        .where('id', '=', scenario.idOf(`resolving ${yes(DIABETES)}`))
        .select(['id', 'procedure_id'])
        .executeTakeFirstOrThrow()
      await markEnteredInError(db, {
        patient_id: scenario.patient_id,
        patient_encounter_id: scenario.current.patient_encounter_id,
        employment_id: scenario.current.employee.employee_id,
        procedure_id: resolving_no.procedure_id,
        altered_record_ids: [resolving_no.id],
      })
      assertEquals(await marked(scenario.patient_id, 'RESOLVED'), [])
      assertEquals((await scenario.satisfies(active(DIABETES))).satisfied, true)
    })

    itParallel('the resolving No satisfies (no (active (condition X)))', async () => {
      const scenario = await Scenario.create([yes(DIABETES)], [resolving(no(DIABETES))])
      assertEquals((await scenario.satisfies(noActive(DIABETES))).satisfied, true)
    })

    describeParallel('patient_findings.recordResolved, the nurse saying an earlier Yes is no longer present', () => {
      // As the route uses it: what the page sent and the record it asked about; a 409 comes back as not resolved
      async function recordResolved(scenario: Scenario, record_id: string, s_expression: string) {
        const { current } = scenario
        try {
          const result = await patient_findings.recordResolved(db, {
            patient_id: scenario.patient_id,
            patient_encounter_id: current.patient_encounter_id,
            patient_encounter_employee_id: current.employee.patient_encounter_employee_id,
            employment_id: current.employee.employee_id,
            patient_age_determination: 'adult',
            procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id },
            s_expression: s_expression.startsWith('(diagnosis ')
              ? parseWithSchema(s_expression, diagnosis_schema)
              : parseWithSchema(s_expression, insertable_finding_base),
            record_id,
          })
          return { ...result, resolved: true }
        } catch (error) {
          if (error instanceof HttpError && error.status === 409) return { records: [], resolved: false }
          throw error
        }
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

      itParallel('only marks a diagnosis resolved, recording no No', async () => {
        const probable = diagnosis(DIABETES, 'probable')
        const scenario = await Scenario.create([probable], [])
        const result = await recordResolved(scenario, scenario.idOf(probable), probable)
        assertEquals({
          resolved: result.resolved,
          records: result.records,
          marked: await marked(scenario.patient_id, 'RESOLVED'),
          active: (await scenario.satisfies(active(DIABETES))).satisfied,
        }, { resolved: true, records: [], marked: ['Yes Diabetes mellitus by null'], active: false })
      })

      itParallel('refuses a diagnosis sent with another certainty than it was made with', async () => {
        const scenario = await Scenario.create([diagnosis(DIABETES, 'probable')], [])
        const result = await recordResolved(scenario, scenario.idOf(diagnosis(DIABETES, 'probable')), diagnosis(DIABETES, 'definite'))
        assertEquals(result.resolved, false)
      })

      itParallel('refuses, writing nothing, a record that is not what was sent, a No, or a record entered in error', async () => {
        const not_what_was_sent = await Scenario.create([yes(COUGH)], [])
        const a_no = await Scenario.create([no(COUGH)], [])
        const in_error = await Scenario.create([inError(yes(COUGH))], [])
        const attempts = {
          not_what_was_sent: await recordResolved(not_what_was_sent, not_what_was_sent.idOf(yes(COUGH)), yes(DIABETES)),
          a_no: await recordResolved(a_no, a_no.idOf(no(COUGH)), yes(COUGH)),
          in_error: await recordResolved(in_error, in_error.idOf(yes(COUGH)), yes(COUGH)),
        }
        assertEquals(
          Object.fromEntries(Object.entries(attempts).map(([key, attempt]) => [key, attempt.resolved])),
          { not_what_was_sent: false, a_no: false, in_error: false },
        )
        const nos_written = await db.selectFrom('patient_records_aggregated')
          .where('patient_encounter_id', 'in', [not_what_was_sent, a_no, in_error].map((scenario) => scenario.current.patient_encounter_id))
          .where('existence', '=', 'No')
          .select('id')
          .execute()
        assertEquals(nos_written, [])
      })

      // The record looked up is the one asked about, not any record of the patient matching what was sent
      itParallel('refuses when the record asked about is another record, even if one matching what was sent exists', async () => {
        const scenario = await Scenario.create([yes(COUGH), no(DIABETES)], [])
        const result = await recordResolved(scenario, scenario.idOf(no(DIABETES)), yes(COUGH))
        assertEquals({
          resolved: result.resolved,
          marked: await marked(scenario.patient_id, 'RESOLVED'),
        }, { resolved: false, marked: [] })
      })
    })

    itParallel('a resolved Yes no longer satisfies (active (condition X)) but still satisfies (history (clinical_finding X))', async () => {
      const scenario = await Scenario.create([yes(DIABETES)], [resolving(no(DIABETES))])
      assertEquals({
        active: (await scenario.satisfies(active(DIABETES))).satisfied,
        history: (await scenario.satisfies(historyFinding(DIABETES))).satisfied,
      }, { active: false, history: true })
    })
  })
})
