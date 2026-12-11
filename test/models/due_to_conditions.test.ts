import { afterAll } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type { Kysely } from 'kysely'
import db from '../../db/db.ts'
import type { DB, DiagnosisCertainty } from '../../db.d.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { BRITTLE_TYPE_2_DIABETES, DIABETES, GLUCOSE_METABOLISM_DISORDER, TYPE_2_DIABETES } from 'test/_helpers/active_condition_scenarios.ts'
import { due_to, type HypotheticalDueToMatch } from '../../db/models/due_to.ts'
import { parseExpressionExpectingAtom, parseWithSchema } from '../../shared/s_expression.ts'
import { insertable_finding_base } from '../../shared/s_expression_schemas.ts'
import { SELF_REPORTED_QUALIFIER, STATUS_ATTRIBUTE, YES_QUALIFIER } from '../../shared/snomed_concepts.ts'
import { snomedConceptId } from '../../db/models/s_expression_snomed_concepts.ts'

/*
  How a condition due_to (due_to + due_to_conditions) is matched when a record is tagged.

  No rule has a condition clause for the concepts used here, so each test inserts the due_tos it
  needs inside a transaction that is always rolled back. The matching is exercised through the
  hypothetical matchers, which run the same matchingQuery as tagging an inserted record.

  Only the positive condition can be reached that way, a hypothetical record has to be a Yes.
  The negative condition, (no (active (condition X))), is matched against the No records
  insertManyNegative inserts, and is tested with that tagging (no_finding_tagging.test.ts).
*/

type Fixture = { s_expression: string; history: 'active' | 'ever'; negative: boolean; possible: boolean; concept: string }

const ACTIVE = { history: 'active', negative: false, possible: false, concept: DIABETES } as const
const FIXTURES = {
  active: { s_expression: `(active (condition ${DIABETES}))`, ...ACTIVE },
  ever: { s_expression: `(history (condition ${DIABETES}))`, ...ACTIVE, history: 'ever' },
  possible: { s_expression: `(active (condition ${DIABETES} possible))`, ...ACTIVE, possible: true },
  no: { s_expression: `(no (active (condition ${DIABETES})))`, ...ACTIVE, negative: true },
} as const satisfies Record<string, Fixture>

// The concept constants of the scenario helper are s-expressions, e.g. (snomed_concept "Diabetes mellitus" "disorder")
const asConcept = (s_expression: string) => parseExpressionExpectingAtom(s_expression, 'snomed_concept')

const ROLLBACK = Symbol('rollback')

// Run `fn` with the fixtures inserted, then roll everything back
async function withFixtures(fn: (trx: Kysely<DB>) => Promise<void>) {
  try {
    await db.transaction().execute(async (trx) => {
      for (const fixture of Object.values(FIXTURES)) {
        const { id } = await trx.insertInto('due_to')
          .values({
            s_expression: fixture.s_expression,
            history: fixture.history,
            negative: fixture.negative,
            age_determinations: ['adult', 'older child', 'younger child'],
          })
          // Idempotent if a rule has already put the same clause in the table; rolled back either way
          .onConflict((oc) => oc.column('s_expression').doUpdateSet({ age_determinations: ['adult', 'older child', 'younger child'] }))
          .returning('id')
          .executeTakeFirstOrThrow()
        await trx.insertInto('due_to_conditions')
          .values({
            id,
            specific_snomed_concept_id: snomedConceptId(asConcept(fixture.concept)),
            possible: fixture.possible,
          })
          .onConflict((oc) =>
            oc.column('id').doUpdateSet({
              specific_snomed_concept_id: (eb) => eb.ref('excluded.specific_snomed_concept_id'),
              possible: (eb) => eb.ref('excluded.possible'),
            })
          )
          .execute()
      }
      await fn(trx)
      throw ROLLBACK
    })
  } catch (error) {
    if (error !== ROLLBACK) throw error
  }
}

const ADULT = 'adult' as const

async function matchedByFinding(trx: Kysely<DB>, s_expression: string) {
  return due_to.forHypotheticalFinding(trx, {
    patient_age_determination: ADULT,
    finding: parseWithSchema(s_expression, insertable_finding_base),
  })
}

async function matchedByDiagnosis(trx: Kysely<DB>, concept: string, certainty_qualifier: DiagnosisCertainty) {
  return due_to.forHypotheticalDiagnosis(trx, {
    patient_age_determination: ADULT,
    diagnosis: { snomed_concept: asConcept(concept), certainty_qualifier },
  })
}

// Which of the fixtures a match found, by name
function fixturesIn(matches: HypotheticalDueToMatch[]) {
  const s_expressions = new Set(matches.map((match) => match.s_expression))
  return Object.entries(FIXTURES).filter(([, fixture]) => s_expressions.has(fixture.s_expression)).map(([name]) => name).sort()
}

const STATUS_YES = `(finding ${STATUS_ATTRIBUTE.s_expression} ${DIABETES} ${YES_QUALIFIER.s_expression} (qualifier ${SELF_REPORTED_QUALIFIER.s_expression}))`

describeParallel('condition due_tos', () => {
  afterAll(() => db.destroy())

  itParallel('C1: a Yes finding of the concept satisfies the positive conditions at every history level, and not the negative one', async () => {
    await withFixtures(async (trx) => {
      const matches = await matchedByFinding(trx, `(clinical_finding ${DIABETES})`)
      assertEquals(fixturesIn(matches), ['active', 'ever', 'possible'])
      // The history belongs to the due_to, so it is carried on the match
      assertEquals(matches.find((match) => match.s_expression === FIXTURES.active.s_expression)?.history, 'active')
      assertEquals(matches.find((match) => match.s_expression === FIXTURES.ever.s_expression)?.history, 'ever')
    })
  })

  itParallel('C2: a Yes finding of a narrower concept satisfies it, one of a broader concept does not', async () => {
    await withFixtures(async (trx) => {
      assertEquals(fixturesIn(await matchedByFinding(trx, `(clinical_finding ${TYPE_2_DIABETES})`)), ['active', 'ever', 'possible'])
      assertEquals(fixturesIn(await matchedByFinding(trx, `(clinical_finding ${BRITTLE_TYPE_2_DIABETES})`)), ['active', 'ever', 'possible'])
      assertEquals(fixturesIn(await matchedByFinding(trx, `(clinical_finding ${GLUCOSE_METABOLISM_DISORDER})`)), [])
    })
  })

  itParallel('C3: a finding with qualifiers still satisfies a bare condition', async () => {
    await withFixtures(async (trx) => {
      const matches = await matchedByFinding(
        trx,
        `(clinical_finding ${DIABETES} (qualifier (snomed_concept "Known present" "qualifier value")))`,
      )
      assertEquals(fixturesIn(matches), ['active', 'ever', 'possible'])
    })
  })

  itParallel("C4: the brief history page's status attribute Yes satisfies it, which is a different record from a finding", async () => {
    await withFixtures(async (trx) => {
      assertEquals(fixturesIn(await matchedByFinding(trx, STATUS_YES)), ['active', 'ever', 'possible'])
    })
  })

  itParallel('C5: a diagnosis satisfies it at definite and probable; possible and equivocal only when the condition says possible', async () => {
    await withFixtures(async (trx) => {
      assertEquals(fixturesIn(await matchedByDiagnosis(trx, DIABETES, 'definite')), ['active', 'ever', 'possible'])
      assertEquals(fixturesIn(await matchedByDiagnosis(trx, DIABETES, 'probable')), ['active', 'ever', 'possible'])
      assertEquals(fixturesIn(await matchedByDiagnosis(trx, DIABETES, 'equivocal')), ['possible'])
      assertEquals(fixturesIn(await matchedByDiagnosis(trx, DIABETES, 'possible')), ['possible'])
      assertEquals(fixturesIn(await matchedByDiagnosis(trx, DIABETES, 'improbable')), [])
    })
  })

  itParallel('C6: a diagnosis of a narrower concept satisfies it, one of a broader concept does not', async () => {
    await withFixtures(async (trx) => {
      assertEquals(fixturesIn(await matchedByDiagnosis(trx, TYPE_2_DIABETES, 'probable')), ['active', 'ever', 'possible'])
      assertEquals(fixturesIn(await matchedByDiagnosis(trx, GLUCOSE_METABOLISM_DISORDER, 'probable')), [])
    })
  })

  itParallel('C7: a finding of another concept satisfies none of them', async () => {
    await withFixtures(async (trx) => {
      const matches = await matchedByFinding(trx, '(clinical_finding (snomed_concept "Headache" "finding"))')
      assertEquals(fixturesIn(matches), [])
    })
  })
})
