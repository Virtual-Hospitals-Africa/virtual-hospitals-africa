import { afterAll } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import {
  active,
  activePossible,
  ACUTE_HYPERGLYCEMIA,
  altered,
  assertConceptHierarchy,
  BRITTLE_TYPE_2_DIABETES,
  describeCheck,
  describeEntries,
  DIABETES,
  diagnosis,
  Entry,
  FEVER,
  finding,
  GLUCOSE_METABOLISM_DISORDER,
  HEADACHE,
  historyFinding,
  inError,
  no,
  NO_SECOND_ENCOUNTER,
  noActive,
  noHistoryFinding,
  PatientIdentifiers,
  resolving,
  Scenario,
  statusNo,
  statusYes,
  together,
  TYPE_2_DIABETES,
  yes,
  yesResolved,
} from 'test/_helpers/active_condition_scenarios.ts'

/*
  The matrix of docs/superpowers/plans/2026-11-30-due-to-no-findings.md ("Planned test cases").

  Every test reads the same way: what was recorded in the first encounter (closed), what was recorded
  in the second one (open, "this encounter"), in order, then what is checked and what it should be.

    runTest([yes(DIABETES)], [no(DIABETES)], noActive(DIABETES), true)

  The thing checked is an s-expression evaluated live as evidence (s_expression_evidence): which records
  surface as positive or negative evidence. Mostly (no (active (condition X))) and (active (condition X));
  for the rows that need them also (active (condition X possible)), (clinical_finding X) and the "ever"
  pair (history (clinical_finding X)) / (no (history (clinical_finding X))). Whole rules (tagging, the due_to pipeline, dry runs) are tested elsewhere.

  Concepts: DIABETES is the rule's concept, TYPE_2_DIABETES is narrower, BRITTLE_TYPE_2_DIABETES is
  narrower still, GLUCOSE_METABOLISM_DISORDER is broader, ACUTE_HYPERGLYCEMIA is a sibling under the
  broader one, HEADACHE is unrelated.

  `[]` as the second encounter is a new encounter with nothing recorded yet. NO_SECOND_ENCOUNTER is no
  new encounter at all: the first one stays open and is "this encounter".

  Beyond plain strings an entry can be inError(...), altered(...), together(...) (recorded in one
  transaction, so with the same created_at) or resolving(...): a No recorded the way the resolve route
  and brief history record one, so it marks RESOLVED the earlier Yeses it contradicts.

  Decided 2026-12-12: only a resolving No clears a Yes. A plain No beside a Yes still active denies
  nothing, so (active (condition X)) stays satisfied and (no (active (condition X))) does not. Rows that
  used to rely on a plain No clearing keep their id with that meaning and gain an `r` row with a
  resolving No.

  A row passes `true`/`false`, or a function that is given what the records that satisfied the check
  were recorded as (null if it is not satisfied).

  In a runTests() row, whenever (no (active (condition X))) is checked, (active (condition X)) is also
  evaluated and the two are never both satisfied (X1 of the plan).
*/

const NO_ACTIVE_DIABETES = noActive(DIABETES)
const ACTIVE_DIABETES = active(DIABETES)
const HISTORY_DIABETES = historyFinding(DIABETES)
const NO_HISTORY_DIABETES = noHistoryFinding(DIABETES)
const NO_ACTIVE_FEVER = noActive(FEVER)
const ACTIVE_FEVER = active(FEVER)

type Expected = boolean | ((found_s_expression: string | null, patient_identifiers: PatientIdentifiers) => Promise<boolean>)

type Outcome = { satisfied: boolean; found: string[] }

function orError<T>(promise: Promise<T>) {
  return promise.catch((error: Error) => error)
}

function describeExpected(expected: Expected) {
  return typeof expected === 'function' ? 'is as expected' : expected ? 'is satisfied' : 'is not satisfied'
}

// The record(s) that satisfied a check, as the one s-expression a row's function is given
function foundBy(outcome: Outcome): string | null {
  if (outcome.found.length > 1) throw new Error(`Several different records satisfied the check: ${outcome.found.join(', ')}`)
  return outcome.found[0] ?? null
}

/*
  Several checks over the same records: the scenario is built once, each check is its own test.
  A check that cannot be evaluated (a parse error) is kept as its error, so the other checks still run.
*/
function runTests(
  first_encounter_s_expressions: Entry[],
  second_encounter_s_expressions: Entry[] | typeof NO_SECOND_ENCOUNTER,
  checks: Array<[string, Expected]>,
  id?: string,
) {
  let scenario: Promise<Scenario> | undefined
  const build = () => scenario ??= Scenario.create(first_encounter_s_expressions, second_encounter_s_expressions)

  const outcomes = new Map<string, Promise<Outcome | Error>>()
  const outcomeOf = (check: string) => {
    if (!outcomes.has(check)) outcomes.set(check, orError(build().then((s) => s.satisfies(check))))
    return outcomes.get(check)!
  }

  const label = `${id ? `${id}: ` : ''}first ${describeEntries(first_encounter_s_expressions)}, second ${describeEntries(second_encounter_s_expressions)}`

  for (const [check, expected] of checks) {
    itParallel(`${label} => ${describeCheck(check)} ${describeExpected(expected)}`, async () => {
      const outcome = await outcomeOf(check)
      if (outcome instanceof Error) throw outcome
      const s = await build()
      if (typeof expected === 'function') {
        assertEquals(await expected(foundBy(outcome), s.identifiers), true)
      } else {
        assertEquals(outcome.satisfied, expected)
      }
    })

    // X1: the two polarities are exact complements, so never both satisfied
    const negative = check.match(/^\(no \(active \(condition (.*)\)\)\)$/)
    if (negative) {
      const positive = active(negative[1])
      itParallel(`X1 ${label} => ${describeCheck(check)} and ${describeCheck(positive)} are never both satisfied`, async () => {
        const [A, P] = await Promise.all([outcomeOf(check), outcomeOf(positive)])
        if (A instanceof Error) throw A
        if (P instanceof Error) throw P
        assertEquals(A.satisfied && P.satisfied, false)
      })
    }
  }
}

function runTest(
  first_encounter_s_expressions: Entry[],
  second_encounter_s_expressions: Entry[] | typeof NO_SECOND_ENCOUNTER,
  check_for_s_expression: string,
  expected_result: Expected,
  id?: string,
) {
  runTests(first_encounter_s_expressions, second_encounter_s_expressions, [[check_for_s_expression, expected_result]], id)
}

describeParallel('(no (active (condition X))) and (active (condition X)) as evidence over the same records', () => {
  afterAll(() => db.destroy())

  itParallel('the concepts are related as the rows assume', assertConceptHierarchy)

  // ---- Same concept: order, encounters, errors ----
  runTests([], [no(DIABETES)], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M1')
  // an earlier encounter's No carries over
  runTests([no(DIABETES)], [], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M2')
  // nothing answered is not a No
  runTests([], [], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false]], 'M3')
  // a later No beside a Yes still active denies nothing: only a resolving No clears the Yes
  runTests([yes(DIABETES)], [no(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M4')
  runTests([yes(DIABETES)], [resolving(no(DIABETES))], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M4r')
  runTests([no(DIABETES)], [yes(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M5')
  runTests([], [yes(DIABETES), no(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M6')
  runTests([], [yes(DIABETES), resolving(no(DIABETES))], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M6r')
  // same created_at: the tie keeps the Yes
  runTests([], [together(yes(DIABETES), no(DIABETES))], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M6b')
  runTests([], [no(DIABETES), yes(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M7')
  // the warning-signs flip: the No is marked altered after the Yes
  runTests([], [altered(no(DIABETES)), yes(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M7b')
  // ... then the Yes is marked in error: the question is unanswered again
  runTests([], [altered(no(DIABETES)), inError(yes(DIABETES))], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false]], 'M7c')
  // ... then No again
  runTests(
    [],
    [altered(no(DIABETES)), inError(yes(DIABETES)), no(DIABETES)],
    [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]],
    'M7d',
  )
  runTests([yes(DIABETES), no(DIABETES)], [], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M8')
  runTests([yes(DIABETES), resolving(no(DIABETES))], [], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M8r')
  // the Yes makes the first No obsolete; the later No only clears the Yes if it resolves it
  runTests([no(DIABETES), yes(DIABETES)], [no(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M8b')
  runTests([no(DIABETES), yes(DIABETES)], [resolving(no(DIABETES))], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M8br')
  runTests([inError(yes(DIABETES))], [no(DIABETES)], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M9')
  runTests([inError(no(DIABETES))], [], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false]], 'M10')
  runTests([altered(no(DIABETES))], [], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false]], 'M10b')
  runTests([], [inError(yes(DIABETES))], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false]], 'M10c')
  // duplicates are harmless
  runTests([no(DIABETES)], [no(DIABETES)], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M11')
  runTests([], [inError(no(DIABETES)), no(DIABETES)], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M12')
  // no second encounter: the first stays open and is "this encounter"
  runTests([no(DIABETES)], NO_SECOND_ENCOUNTER, [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M1-single')

  // ---- A Yes resolved as recorded (its own Resolved event): resolved like a RESOLVED marker (record_resolutions) ----
  // no longer active, but nothing denies it either, and it still counts for its history
  runTests(
    [yesResolved(DIABETES)],
    [],
    [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false], [HISTORY_DIABETES, true]],
    'RA1',
  )
  runTests([], [yesResolved(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false]], 'RA2')
  // with the Yes resolved, a plain No stands
  runTests([yesResolved(DIABETES)], [no(DIABETES)], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'RA3')
  // a narrower Yes resolved the same way no longer makes the broader condition active
  runTests([yesResolved(TYPE_2_DIABETES)], [], [[ACTIVE_DIABETES, false]], 'RA4')
  // a resolved Yes still says there was diabetes, so it makes an earlier No obsolete: the No counts for nothing
  runTests(
    [no(DIABETES)],
    [yesResolved(DIABETES)],
    [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false], [HISTORY_DIABETES, true], [NO_HISTORY_DIABETES, false]],
    'RA5',
  )
  // a resolving No after a Yes resolved as recorded leaves it resolved, and the No stands
  runTests([yesResolved(DIABETES)], [resolving(no(DIABETES))], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'RA6')

  // ---- The earlier or later record is narrower (TYPE_2_DIABETES) or broader (GLUCOSE_METABOLISM_DISORDER) ----
  runTests([yes(TYPE_2_DIABETES)], [no(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M13')
  runTests([yes(TYPE_2_DIABETES)], [resolving(no(DIABETES))], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M13r')
  runTests(
    [yes(TYPE_2_DIABETES), no(DIABETES)],
    [yes(TYPE_2_DIABETES)],
    [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]],
    'M13b',
  )
  runTests([no(DIABETES)], [yes(TYPE_2_DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M14')
  runTests([], [no(DIABETES), yes(TYPE_2_DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M15')
  runTests([], [yes(TYPE_2_DIABETES), no(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M16')
  runTests([], [yes(TYPE_2_DIABETES), resolving(no(DIABETES))], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M16r')
  // a broader Yes does not make X active
  runTests([yes(GLUCOSE_METABOLISM_DISORDER)], [no(DIABETES)], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M17')
  runTests([no(DIABETES)], [yes(GLUCOSE_METABOLISM_DISORDER)], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M18')
  runTests([], [no(DIABETES), yes(GLUCOSE_METABOLISM_DISORDER)], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M19')
  // a No on a narrower concept is not a No on X
  runTests([], [no(TYPE_2_DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false]], 'M20')
  runTests([no(TYPE_2_DIABETES)], [], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false]], 'M21')
  // a No on a broader concept is not a No on X either: a No matches exactly (decided 2026-12-12, see the
  // top of test/models/no_finding_tagging.test.ts; it was "a No on a broader concept is a No on X")
  runTests([], [no(GLUCOSE_METABOLISM_DISORDER)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false]], 'M22')
  runTests([no(GLUCOSE_METABOLISM_DISORDER)], [], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false]], 'M22b')
  // never stands in for X
  runTests([], [yes(TYPE_2_DIABETES), no(TYPE_2_DIABETES)], [[NO_ACTIVE_DIABETES, false]], 'M23a')
  runTests([], [no(TYPE_2_DIABETES), yes(TYPE_2_DIABETES)], [[NO_ACTIVE_DIABETES, false]], 'M23b')
  runTests([], [yes(GLUCOSE_METABOLISM_DISORDER), no(TYPE_2_DIABETES)], [[NO_ACTIVE_DIABETES, false]], 'M23c')
  runTests([], [no(TYPE_2_DIABETES), yes(GLUCOSE_METABOLISM_DISORDER)], [[NO_ACTIVE_DIABETES, false]], 'M23d')
  // a resolving broader No resolves a narrower Yes (RESOLVED), though it is still not a No on X (exact match)
  runTests(
    [yes(TYPE_2_DIABETES)],
    [no(GLUCOSE_METABOLISM_DISORDER)],
    [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]],
    'M24',
  )
  runTests(
    [yes(TYPE_2_DIABETES)],
    [resolving(no(GLUCOSE_METABOLISM_DISORDER))],
    [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, false]],
    'M24r',
  )
  runTests(
    [no(GLUCOSE_METABOLISM_DISORDER)],
    [yes(TYPE_2_DIABETES)],
    [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]],
    'M24b',
  )
  runTests([yes(GLUCOSE_METABOLISM_DISORDER)], [no(GLUCOSE_METABOLISM_DISORDER)], [[NO_ACTIVE_DIABETES, false], [
    ACTIVE_DIABETES,
    false,
  ]], 'M25')
  // a Yes on the broader concept, or on a sibling, is not a sign of X; nor, matching exactly, is the broader No a No on X
  runTests(
    [],
    [no(GLUCOSE_METABOLISM_DISORDER), yes(GLUCOSE_METABOLISM_DISORDER)],
    [[NO_ACTIVE_DIABETES, false]],
    'M25b-a',
  )
  runTests([], [no(GLUCOSE_METABOLISM_DISORDER), yes(ACUTE_HYPERGLYCEMIA)], [[NO_ACTIVE_DIABETES, false]], 'M25b-b')

  // ---- Other things that make X active (a diagnosis, the brief-history status) ----
  // The function form: what satisfied (active (condition X)) was the diagnosis itself
  runTests([], [no(DIABETES), diagnosis(DIABETES, 'probable')], [
    [NO_ACTIVE_DIABETES, false],
    [ACTIVE_DIABETES, (found) => Promise.resolve(found === diagnosis(DIABETES, 'probable'))],
  ], 'M30')
  runTests([diagnosis(DIABETES, 'probable')], [no(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M30b')
  runTests([diagnosis(DIABETES, 'probable')], [resolving(no(DIABETES))], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M30br')
  runTests([], [no(DIABETES), diagnosis(DIABETES, 'definite')], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M31')
  runTests([diagnosis(DIABETES, 'definite')], [no(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M31b')
  runTests([diagnosis(DIABETES, 'definite')], [resolving(no(DIABETES))], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M31br')
  runTests([], [no(DIABETES), diagnosis(DIABETES, 'possible')], [[NO_ACTIVE_DIABETES, true]], 'M32a')
  runTests([], [no(DIABETES), diagnosis(DIABETES, 'equivocal')], [[NO_ACTIVE_DIABETES, true]], 'M32b')
  runTests([], [no(DIABETES), diagnosis(DIABETES, 'improbable')], [[NO_ACTIVE_DIABETES, true]], 'M33')
  runTests(
    [],
    [no(DIABETES), diagnosis(TYPE_2_DIABETES, 'probable')],
    [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]],
    'M34',
  )
  runTests(
    [diagnosis(TYPE_2_DIABETES, 'probable')],
    [no(DIABETES)],
    [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]],
    'M34b',
  )
  runTests(
    [diagnosis(TYPE_2_DIABETES, 'probable')],
    [resolving(no(DIABETES))],
    [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]],
    'M34br',
  )
  runTests([], [no(DIABETES), diagnosis(GLUCOSE_METABOLISM_DISORDER, 'probable')], [[NO_ACTIVE_DIABETES, true]], 'M35')
  runTests([], [no(DIABETES), statusYes(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M36')
  runTests([statusYes(DIABETES)], [no(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M36b')
  runTests([statusYes(DIABETES)], [resolving(no(DIABETES))], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M36br')
  runTests([], [no(DIABETES), yes(HEADACHE)], [[NO_ACTIVE_DIABETES, true]], 'M37')

  // ---- The brief-history shape of the answers: a status attribute finding, Self-reported ----
  runTests([], [statusNo(DIABETES)], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M40')
  // brief history's No resolves the earlier Yes it contradicts (2026-12-12)
  runTests([statusYes(DIABETES)], [resolving(statusNo(DIABETES))], [[NO_ACTIVE_DIABETES, true], [ACTIVE_DIABETES, false]], 'M41')
  runTests([statusYes(DIABETES)], [statusNo(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M41-unresolving')
  runTests([statusNo(DIABETES)], [statusYes(DIABETES)], [[NO_ACTIVE_DIABETES, false], [ACTIVE_DIABETES, true]], 'M42')

  // ---- The positive form: only a resolving No clears (active (condition X)) ----
  runTests([yes(DIABETES)], [], [[ACTIVE_DIABETES, true], [NO_ACTIVE_DIABETES, false]], 'P1')
  // a No on a narrower concept does not clear X
  runTests([yes(DIABETES)], [no(TYPE_2_DIABETES)], [[ACTIVE_DIABETES, true], [NO_ACTIVE_DIABETES, false]], 'P6')
  // an invalid No supersedes nothing
  runTests([yes(DIABETES)], [inError(no(DIABETES))], [[ACTIVE_DIABETES, true], [NO_ACTIVE_DIABETES, false]], 'P7a')
  runTests([yes(DIABETES)], [altered(no(DIABETES))], [[ACTIVE_DIABETES, true], [NO_ACTIVE_DIABETES, false]], 'P7b')
  // the answer flips back
  runTests([yes(DIABETES)], [no(DIABETES), yes(DIABETES)], [[ACTIVE_DIABETES, true], [NO_ACTIVE_DIABETES, false]], 'P8')
  // a resolving No on a broader concept resolves a Yes on X or its descendants, but is not itself a No on X (exact match)
  runTests([yes(TYPE_2_DIABETES)], [no(GLUCOSE_METABOLISM_DISORDER)], [[ACTIVE_DIABETES, true], [NO_ACTIVE_DIABETES, false]], 'P5b')
  runTests([yes(TYPE_2_DIABETES)], [resolving(no(GLUCOSE_METABOLISM_DISORDER))], [[ACTIVE_DIABETES, false], [NO_ACTIVE_DIABETES, false]], 'P5br')
  // (active (condition X possible)). A possible diagnosis does not make X active, so it does not stop the No
  runTests([diagnosis(DIABETES, 'possible')], [no(DIABETES)], [[activePossible(DIABETES), true], [NO_ACTIVE_DIABETES, true]], 'P10a')
  runTests([diagnosis(DIABETES, 'equivocal')], [no(DIABETES)], [[activePossible(DIABETES), true], [NO_ACTIVE_DIABETES, true]], 'P10b')
  runTests([diagnosis(DIABETES, 'possible')], [resolving(no(DIABETES))], [[activePossible(DIABETES), false], [NO_ACTIVE_DIABETES, true]], 'P10ar')
  runTests([diagnosis(DIABETES, 'equivocal')], [resolving(no(DIABETES))], [[activePossible(DIABETES), false], [NO_ACTIVE_DIABETES, true]], 'P10br')
  // a resolving No resolves a Yes written the other way
  runTests([yes(DIABETES)], [resolving(statusNo(DIABETES))], [[ACTIVE_DIABETES, false], [NO_ACTIVE_DIABETES, true]], 'P12a')
  runTests([statusYes(DIABETES)], [resolving(no(DIABETES))], [[ACTIVE_DIABETES, false], [NO_ACTIVE_DIABETES, true]], 'P12b')
  // that No (on TYPE_2_DIABETES) is not a No on X, but resolving, it does resolve the Yes on BRITTLE_TYPE_2_DIABETES,
  // a narrower concept, as a resolving No resolves a Yes on its concept or a narrower one. So nothing makes X active.
  // DECIDE (was: X stays active, the brittle Yes unaffected by a No on its broader concept)
  runTests([yes(BRITTLE_TYPE_2_DIABETES)], [resolving(no(TYPE_2_DIABETES))], [[ACTIVE_DIABETES, false], [NO_ACTIVE_DIABETES, false]], 'P13 [DECIDE]')
  runTests([yes(BRITTLE_TYPE_2_DIABETES)], [no(TYPE_2_DIABETES)], [[ACTIVE_DIABETES, true], [NO_ACTIVE_DIABETES, false]], 'P13-unresolving')
  // "this encounter" is unchanged by a later No
  runTest([], [yes(DIABETES), no(DIABETES)], finding(DIABETES), true, 'P15')

  // ---- "Ever": (history (clinical_finding X)) and (no (history (clinical_finding X))) ----
  // Raw: any valid record in any encounter counts, and a later answer the other way supersedes nothing.
  // (no (history …)) is what (no (active (condition X))) is made of, minus the supersession.
  runTests([yes(DIABETES)], [], [[HISTORY_DIABETES, true], [NO_HISTORY_DIABETES, false]], 'H1')
  runTests([], [yes(DIABETES)], [[HISTORY_DIABETES, true], [NO_HISTORY_DIABETES, false]], 'H2')
  runTests([no(DIABETES)], [], [[HISTORY_DIABETES, false], [NO_HISTORY_DIABETES, true]], 'H3')
  runTests([], [no(DIABETES)], [[HISTORY_DIABETES, false], [NO_HISTORY_DIABETES, true]], 'H4')
  runTests([], [], [[HISTORY_DIABETES, false], [NO_HISTORY_DIABETES, false]], 'H5')
  // a later No does not clear an "ever" Yes (P14: RESOLVED only ends what is active), but a later
  // Yes does clear an "ever" No (H6: the No is OBSOLETE, which counts for no history; 2026-12-12)
  runTests([yes(DIABETES)], [no(DIABETES)], [[HISTORY_DIABETES, true], [NO_HISTORY_DIABETES, true]], 'P14')
  runTests([no(DIABETES)], [yes(DIABETES)], [[HISTORY_DIABETES, true], [NO_HISTORY_DIABETES, false]], 'H6')
  // invalid records are not history
  runTests([inError(yes(DIABETES))], [], [[HISTORY_DIABETES, false]], 'H7a')
  runTests([inError(no(DIABETES))], [], [[NO_HISTORY_DIABETES, false]], 'H7b')
  runTests([altered(no(DIABETES))], [], [[NO_HISTORY_DIABETES, false]], 'H7c')
  // hierarchy: a Yes on a narrower concept is a Yes on X; a No matches exactly, so a No on a broader concept is not a No on X
  runTests([yes(TYPE_2_DIABETES)], [], [[HISTORY_DIABETES, true]], 'H8a')
  runTests([yes(GLUCOSE_METABOLISM_DISORDER)], [], [[HISTORY_DIABETES, false]], 'H8b')
  runTests([no(TYPE_2_DIABETES)], [], [[NO_HISTORY_DIABETES, false]], 'H9a')
  runTests([no(GLUCOSE_METABOLISM_DISORDER)], [], [[NO_HISTORY_DIABETES, false]], 'H9b')
  // the brief-history No is a status attribute finding, not a clinical_finding
  runTests([statusNo(DIABETES)], [], [[NO_HISTORY_DIABETES, false]], 'H10')

  // ---- Fever: a diagnosis and a finding have different roots, a resolving No still resolves ----
  runTests([diagnosis(FEVER, 'probable')], [no(FEVER)], [[NO_ACTIVE_FEVER, false], [ACTIVE_FEVER, true]], 'F1')
  runTests([diagnosis(FEVER, 'probable')], [resolving(no(FEVER))], [[NO_ACTIVE_FEVER, true], [ACTIVE_FEVER, false]], 'F1r')
  runTests([diagnosis(FEVER, 'definite')], [no(FEVER)], [[NO_ACTIVE_FEVER, false], [ACTIVE_FEVER, true]], 'F1b')
  runTests([diagnosis(FEVER, 'definite')], [resolving(no(FEVER))], [[NO_ACTIVE_FEVER, true], [ACTIVE_FEVER, false]], 'F1br')
  // the pipeline re-derives the diagnosis after the No: fever is active again
  runTests([], [no(FEVER), diagnosis(FEVER, 'definite')], [[NO_ACTIVE_FEVER, false], [ACTIVE_FEVER, true]], 'F2')
})
