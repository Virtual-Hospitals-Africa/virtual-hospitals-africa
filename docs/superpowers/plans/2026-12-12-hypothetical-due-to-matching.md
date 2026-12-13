# Hypothetical due_to matching Implementation Plan

> **Superseded** by `docs/superpowers/plans/2026-12-12-due-to-tagging-from-live-evaluation.md` (2026-12-12). Kept for its test tables and the reasoning behind them.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `due_to.forHypotheticalPositiveFinding` returns every due_to a positive, not-yet-recorded
finding would satisfy, for a given age determination, using one SQL query over the due_to tables.

**Architecture:** The seed makes the due_to tables a complete description of each due_to.
`due_to_findings` gains the exclusion, and `due_to_qualifiers` also gets rows for the qualifiers and
attributes of event-time-comparison subjects. The matcher feeds the finding in as literal rows and
unions four branches (finding, condition, finding_site, event_time_comparison), each filtered by age
and `negative = false`, all sharing one "every due_to_qualifiers row is met" predicate.

**Tech Stack:** Deno 2.8, Kysely, PostgreSQL 16, SNOMED tables (`snomed_concept_active_descendants_realized`, `snomed_relationship`).

**Spec:** docs/superpowers/specs/2026-12-12-hypothetical-due-to-matching-design.md

## Global Constraints

- Do not read patient tables or the `DueToInputCtes` contract. Do not import from `db/models/patient_due_to.ts` in `db/models/due_to.ts`.
- The result type is `HypotheticalDueToMatch = { due_to_id: string; s_expression: string }`, defined and exported in `db/models/due_to.ts`. It has no `history`.
- A due_to's `history` column is ignored when matching.
- "Descends" means: is, or is an active descendant of, per `snomed_concept_active_descendants_realized` (it contains the self-pair).
- Callers (`db/models/rules_dry_run.ts`, `db/models/rules.ts`) and `db/models/patient_due_to.ts` are not changed.
- Edit the existing rules migration in place (no live users). Never run `db:rebuild`, `db:migrate` or `db:seed` yourself: stop and ask the human.
- Edit files with the Edit tool. Type-check with `deno task check 2>&1 | tail -40`. Run tests with `deno task docker test <path>`.
- Do not commit. The user commits.

## Review Focus

1. A finding carrying an event attribute (onset) should still match plain due_tos that say nothing about events. Test in Task 2.
2. A finding whose concept name doesn't resolve in SNOMED should return `[]`, not throw. Test in Task 2.
3. Each due_to appears at most once in the result, even when several of the finding's modifiers meet the same row. Test in Task 2.
4. A finding whose root isn't Clinical finding (e.g. Exposure to body fluid) matches its own finding due_to but no condition or finding_site due_to. Test in Task 2.
5. Negative due_tos, `(no …)`, are never returned. Test in Task 2.

---

### Task 1: Store the exclusion and the event-subject qualifiers

**Files:**
- Modify: `db/migrations/20250826174143_rules.ts` (the `due_to_findings` table, ~line 76)
- Modify: `shared/rules.ts` (the `event_time_comparison` variant of `DueToInsert` and its `dueToInsert` branch)
- Modify: `db/seed/defs/31_rules.ts` (the `due_to_qualifiers` and `due_to_findings` inserts, ~lines 86–149)
- Modify: `db.d.ts` (hand-add the two columns to `DueToFindings`; codegen is left to the human)
- Test: `test/models/due_to.test.ts`

**Interfaces:**
- Produces: `due_to_findings.excluding_root_snomed_concept_id: Int8 | null`, `due_to_findings.excluding_specific_snomed_concept_id: Int8 | null`.
- Produces: `due_to_qualifiers` rows for every due_to in `due_to_findings` **and** `due_to_event_time_comparisons`. They use the same shape as today: a qualifier is `(null, concept, null)`; an attribute is `(root, specific, value | null)`, with `null` value for event-valued attributes.
- Produces: the `event_time_comparison` variant of `DueToInsert` gains `qualifiers: Lang['qualifier'][]` and `attributes: Lang['attribute'][]`, taken from a finding subject (both `[]` for a condition subject).

- [ ] **Step 1: Write the failing tests** in `test/models/due_to.test.ts`, in a new `describeParallel('due_to tables', …)`. Look each due_to up by `s_expression = normalForm(<lisp>)`. Copy the lisp text from the rule source exactly.

```ts
itParallel('stores the exclusion of Wound excluding Bite - wound on due_to_findings', async () => {
  const row = await db.selectFrom('due_to').innerJoin('due_to_findings', 'due_to_findings.id', 'due_to.id')
    .where('due_to.s_expression', '=', normalForm('(clinical_finding (snomed_concept "Wound" "disorder") (excluding (clinical_finding (snomed_concept "Bite - wound" "disorder"))))'))
    .select(['excluding_root_snomed_concept_id', 'excluding_specific_snomed_concept_id', 'is_somehow_qualified'])
    .executeTakeFirstOrThrow()
  assertEquals(row.excluding_root_snomed_concept_id, CLINICAL_FINDING.id)
  assertEquals(row.excluding_specific_snomed_concept_id, <id of Bite - wound via snomedConceptId>)
  assertEquals(row.is_somehow_qualified, true)
})

itParallel('stores the Finding site of an onset subject as a due_to_qualifiers row', async () => {
  // (>= (onset (clinical_finding Itching (attribute Finding site Nasal structure))) (time_ago 4 weeks)), from the generated rule files
  const rows = await db.selectFrom('due_to_qualifiers').innerJoin('due_to', 'due_to.id', 'due_to_qualifiers.due_to_id')
    .where('due_to.s_expression', '=', ITCHING_NASAL_ONSET_OVER_4_WEEKS)
    .select(['root_snomed_concept_id', 'specific_snomed_concept_id', 'value_snomed_concept_id']).execute()
  assertEquals(rows, [{ root_snomed_concept_id: <Finding site attribute root id>, specific_snomed_concept_id: FINDING_SITE.id, value_snomed_concept_id: <Nasal structure id> }])
})
```

Also add a unit test in `test/shared/rules.test.ts`: `dueToInsert` on that onset expression returns one `event_time_comparison` insert, whose `attributes` has length 1 and whose `qualifiers` is `[]`.

- [ ] **Step 2: Run the unit test to verify it fails**

Run: `deno task docker test test/shared/rules.test.ts`
Expected: FAIL on the new test. `attributes` is undefined.

- [ ] **Step 3: Implement**
  - Migration: add both nullable `bigint` columns, referencing `snomed_concept.id` with `onDelete('cascade')`.
  - `shared/rules.ts`: in the `event_time_comparison` branch, spread `qualifiers`/`attributes` from a finding subject, or `[]` for a condition subject.
  - `31_rules.ts`, `due_to_qualifiers`: build rows for finding due_tos and event-time-comparison due_tos alike (the existing `qualifierRows` plus attribute rows). Replace the recursive flattening with an assertion that no qualifier has nested `qualifiers`. Assert that an event-time-comparison subject has no `excluding`.
  - `31_rules.ts`, `due_to_findings`: assert `excluding.length <= 1`. Assert the excluded node is `atom === 'finding'` with no qualifiers, attributes or value, and a non-null specific concept. Write `excluding_root_snomed_concept_id`/`excluding_specific_snomed_concept_id` with `snomedConceptId` (null when there is no exclusion), and add both to the `onConflict` update set.
  - Change the "candidate index" comment above `qualifierRows` to say the tables now hold the whole predicate.
  - `db.d.ts`: add both columns to `DueToFindings` as `Int8 | null`.

- [ ] **Step 4: Type-check and run the unit test**

Run: `deno task check 2>&1 | tail -40`. Expected: no new errors in the files touched. Errors in callers that are already mid-refactor (e.g. tests importing `db/models/due_to.ts`) predate this task; list them, don't fix them.
Run: `deno task docker test test/shared/rules.test.ts`. Expected: PASS.

- [ ] **Step 5: Stop and ask the human to rebuild the databases** (dev and test). Wait for confirmation. If the seed's new assertions fire, report the offending rule rather than loosening the assertion.

- [ ] **Step 6: Run the seed tests**

Run: `deno task docker test test/models/due_to.test.ts`
Expected: the two new `due_to tables` tests PASS.

---

### Task 2: `due_to.forHypotheticalPositiveFinding`

**Files:**
- Modify: `db/models/due_to.ts` (replace the stub)
- Test: `test/models/due_to.test.ts`

**Interfaces:**
- Consumes: the Task 1 columns and `due_to_qualifiers` rows.
- Produces:

```ts
export type HypotheticalDueToMatch = { due_to_id: string; s_expression: string }

export const due_to = {
  forHypotheticalPositiveFinding(
    trx: TrxOrDbOrQueryCreator,
    { patient_age_determination, finding }: {
      patient_age_determination: AgeDetermination
      finding: InsertableFindingBase & { existence: 'Yes' }
    },
  ): Promise<HypotheticalDueToMatch[]>
}
```

- [ ] **Step 1: Write the failing tests** in `test/models/due_to.test.ts`, in `describeParallel('due_to.forHypotheticalPositiveFinding', …)`.
  - Use a helper `match(lisp: string, age: AgeDetermination = 'adult')`. It parses with `parseWithSchema(lisp, insertable_finding_base)`, calls the function, and returns the `s_expression`s.
  - Expected expressions are `normalForm(<lisp>)`, with the lisp copied from the rule sources.
  - `ONSET(hours)` builds `(event (snomed_concept "Time of onset" "observable entity") "<ISO of now - hours>")`.

| Test name | Finding (lisp, `clinical_finding` shorthand) | Assert |
|---|---|---|
| matches a plain finding due_to | Nausea | includes `(clinical_finding Nausea)` |
| matches a positive condition due_to | Fever | includes `(active (condition Fever possible))` |
| matches by descendant | Bite - wound | includes `(clinical_finding Wound)` |
| honours excluding | Bite - wound | excludes `(clinical_finding Wound (excluding (clinical_finding Bite - wound)))` |
| matches when the exclusion is not met | Wound | includes the excluding due_to above |
| requires a due_to's qualifier | Nausea | excludes `(clinical_finding Nausea (qualifier Sudden onset))` |
| a recorded qualifier meets it | Nausea (qualifier Sudden onset) | includes it |
| a recorded attribute meets it | Itching (attribute Finding site Nasal structure) | includes `(clinical_finding Itching (attribute Finding site Nasal structure))` |
| a missing attribute fails it | Itching | excludes that due_to |
| a SNOMED-defined Finding site meets a finding_site due_to | Epistaxis | includes `(finding (snomed_concept "Clinical finding" "finding") (attribute Finding site Nasal structure))` |
| event time comparison met | Itching, Finding site Nasal, ONSET(5 weeks) | includes `(>= (onset …Itching nasal…) (time_ago 4 weeks))` |
| event time comparison not met | Itching, Finding site Nasal, ONSET(1 week) | excludes it |
| (Focus 1) an onset doesn't block plain due_tos | Itching, Finding site Nasal, ONSET(5 weeks) | includes `(clinical_finding Itching (attribute Finding site Nasal structure))` |
| filters by age | Cold hands, `'adult'` vs `'older child'` | `(clinical_finding Cold hands)` excluded vs included |
| (Focus 5) never returns a negative due_to | Wound | no result starts with `(no ` |
| (Focus 3) each due_to once | Itching, Finding site Nasal, ONSET(5 weeks) | `new Set(ids).size === ids.length` |
| (Focus 4) non-clinical root | `(finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Body fluid" "substance"))` | includes its own normalForm; no result contains `(condition` |
| (Focus 2) unknown concept | `(clinical_finding (snomed_concept "Not a real concept" "finding"))` | `[]` |
| carries no history | Nausea | every result's keys are `['due_to_id', 's_expression']` |

- [ ] **Step 2: Run the tests to verify they fail**

Run: `deno task docker test test/models/due_to.test.ts`
Expected: the new tests FAIL (the stub returns undefined).

- [ ] **Step 3: Implement `forHypotheticalPositiveFinding`** in `db/models/due_to.ts`. Decisions:
  - Return `[]` early if `finding.existence !== 'Yes'`.
  - Literal CTEs:
    - `hypothetical_finding`: one row of `root_snomed_concept_id`, `specific_snomed_concept_id` and `value_snomed_concept_id`, resolved with `snomedConceptBase` from `db/models/s_expression.ts`, or `null::bigint` for a null value.
    - `hypothetical_modifiers`: one row per qualifier `(QUALIFIER_VALUE.id, specific, null, null::timestamptz)` and per attribute `(root, specific, value | null, datetime | null)`. Build it as a `unionAll` of `selectNoFrom` rows, with an always-false typed selection when empty; see `hypotheticalInputs` in patient_due_to.ts for the pattern, but don't import it.
  - Shared predicate `qualifiersMet(due_to_id)`: NOT EXISTS a `due_to_qualifiers` row for that due_to that is met neither by a `hypothetical_modifiers` row nor by SNOMED. A modifier meets the row when its specific concept descends from the row's, its root equals the row's (if the row has one), and its value descends from the row's (if the row has one). SNOMED meets it when an active `snomed_relationship` has `source_id` = the finding's specific concept, `type_id` = the row's specific concept, and a destination that descends from the row's value (non-null value only).
  - Branches, each joined to `due_to` with `negative = false` and `age_determinations @> ARRAY[age]::age_determination[]`, selecting `due_to.id as due_to_id` and `due_to.s_expression`:
    - finding: semantics as in the spec. Apply `qualifiersMet` and the exclusion check only when `is_somehow_qualified`.
    - condition: the finding root = `CLINICAL_FINDING.id`, and its specific concept descends from the condition's.
    - finding_site: the finding root = `CLINICAL_FINDING.id`, and a Finding site (`FINDING_SITE.id`) modifier, or the SNOMED relationship, has a value descending from `due_to_finding_sites.value_snomed_concept_id`.
    - event_time_comparison: the subject root is null (meaning `CLINICAL_FINDING.id`) or equals the finding's root; the specific concept descends; `qualifiersMet`; and a modifier with non-null datetime and specific concept descending from `event_snomed_concept_id` passes the comparator against the cutoff `now() - duration`. `>`: datetime < cutoff. `>=`: datetime <= cutoff. `<`: datetime > cutoff. `<=`: datetime >= cutoff. `=`: datetime = cutoff.
  - `unionAll` the branches, then `distinct` on the outer select (Focus 3).

- [ ] **Step 4: Run the tests and type-check**

Run: `deno task docker test test/models/due_to.test.ts`. Expected: all PASS.
Run: `deno task check 2>&1 | tail -40`. Expected: no new errors in `db/models/due_to.ts` or the test file.
