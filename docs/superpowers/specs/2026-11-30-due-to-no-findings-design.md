# due_to_no_findings: tag No records at insert time, and `(no (active_condition X))`

> **Superseded** by `docs/superpowers/plans/2026-12-12-due-to-tagging-from-live-evaluation.md` (2026-12-12). Kept for its test tables and the reasoning behind them.

Status: approved by Will in conversation, 2026-11-30 and 2026-12-01.

## Intent and why

A rule's `(no X)` clause means "X was asked about and answered No". Today `(no X)` due_tos sit in
`due_to_findings` with value = No, and nothing tags No records with them. Commits `a4afed4`, `8c28a33`,
`081ca52` work around that when rules are evaluated (`dueToIdsAskingForNo`, `withNegativeEvidence`,
`evaluateNoClauses`, ...). Give `(no X)` its own table, tag No records against it in
`patient_findings.insertManyNegative`, and delete most of that evaluation-time lookup.

Separately, chronic and standing conditions (diabetes, HIV, osteoporosis, pregnancy, ...) are not "findings of this
visit". The positive side already has `(active_condition X)`, an `or` of `(history (clinical_finding X))`,
`(history (finding <status attribute> X Yes))`, `(diagnosis X probable)` and `(diagnosis X definite)`
(`possible` adds equivocal and possible). The negative side has nothing: the rule files write
`(no (clinical_finding X))` (279 clauses, 0 `(no (active_condition X))`) and five clauses fake it with a
`(qualifier Known present)`. Will does not want a separate set of qualifiers to maintain, so add
`(no (active_condition X))` to the language.

The two forms must agree on which answer counts: **the most recent one**. Today the positive form does not: Yes
diabetes at E1 and No diabetes at E2 still satisfies `(active_condition diabetes)` through its
`(history (clinical_finding X))` disjunct, which looks at every earlier Yes and ignores later Nos. The language already
has the nodes to say what is meant; the query engine does not yet evaluate them that way. So the positive form gets the
same supersession as the negative one (143 positive clauses in the rule files change behaviour, deliberately).

## Goals

- New pointer table `due_to_no_findings` (on `due_to`), added to the existing rules migration and filled by the 31_rules seed.
- Every `(no X)` in any rule's `due_to`, including the No disjuncts of `(no (active_condition X))`, gets a `due_to_no_findings` row and no longer a `due_to_findings` row.
- `insertManyNegative` tags the No records it inserts with the No due_tos they satisfy, in the same statement.
- `rules.getApplicableBasedOnNewRecords` treats a tagged No record like a tagged Yes record.
- `(no (active_condition X))` parses, round-trips through `inverseSExpression`, and fires only when X was explicitly answered No and no sign that X is active is more recent than that No.
- `(active_condition X)` is satisfied by a sign that X is active unless a valid No covering X is more recent than that sign; positive and negative are the same rule seen from two sides, so for any patient they are never both satisfied.
- The rule files use it for what carries over between encounters (reviewed list, plan Task 5), and the positive clauses that fake it with `Known present` move to `(active_condition X)` (plan Task 6).

## Semantics of `active_condition` (negative and positive)

- **Three levels of history.** A rule can ask about X at three depths, and `history` is not simply a boolean in meaning
  (it stays one in the code, see "Approaches considered"):
  - **this encounter** (no marker): only records of the current encounter. `(clinical_finding X)`, `(no (clinical_finding X))`.
  - **ever** (`(history …)`): records of any encounter, whatever came after. `(history (clinical_finding X))` means "X was
    ever recorded Yes"; a later No does not undo it.
  - **active** (`active_condition`): the most recent answer on X is positive. `(active_condition X)` means "X was ever
    recorded and no No covering X is more recent"; `(no (active_condition X))` means "the most recent answer is a No".
- **The positive form.** A sign that X is active (its positive disjuncts: a Yes on X or a descendant, a status-attribute Yes,
  a probable or definite diagnosis of X) counts unless a valid No covering X (on X or an ancestor, in either shape) is
  **strictly more recent**. On a tie the sign wins (so the same instant never reads as "no", as for the negative form).
  A No entered in error or altered does not supersede anything. A No on a narrower concept than X does not clear X
  ("no type 2 diabetes" leaves "diabetes" open). Known edge, the mirror of M25b: a Yes on a descendant D of X is not cleared
  by a later No on a concept between X and D, because that No is not a No on X.
- **The rule of thumb:** use `clinical_finding` in a rule for what the triage nurse should check in **this**
  encounter, even if it was answered No before; use `active_condition` for what we expect to **carry over** between
  encounters (diabetes, HIV, ...). The two forms therefore differ in how far back a No counts, not only in what sets a
  No aside.
- **The No** is a valid No on X **or on a broader concept (an ancestor of X)** recorded in **any encounter**: a No on
  a concept is a No on all its descendants ("no disorder of the endocrine system" means "no diabetes"), and a No on a
  narrower concept is never a No on X. It is in either shape
  the app writes: a `clinical_finding` No, or the status-attribute No that the brief-history page records
  (`(finding <Finding status attribute> X No (qualifier Self-reported))`). These are the mirror of the two history
  disjuncts of the positive expansion, each with `history: true`. `(no (clinical_finding X))` keeps `history: false`:
  only a No from this encounter counts for it, and a status-attribute No never satisfies it (it is not a
  `clinical_finding`).
- **The most recent answer wins.** The brief-history page records a later No for a condition that was a Yes in an
  earlier encounter without marking the Yes in error (`brief_history.tsx`), so a later No is how a condition is declared
  gone. A No satisfies the clause unless some sign that X is active is as recent or more recent: a Yes on X or a
  descendant of X (the positive match goes down the hierarchy), a status-attribute Yes, a probable or definite
  diagnosis of X. A later No on X supersedes earlier signs of every kind, including a Yes on a descendant and a
  diagnosis. A sign recorded after the No sets the clause aside again. "Recent" compares `created_at`; on a tie the
  sign wins. A record altered or entered in error counts as neither a No nor a sign.
- **Qualifiers run the opposite way from the Yes side.** A bare No on X means there is no X of any kind, so it
  satisfies `(no X)` and every qualified `(no X (qualifier Q))`. A qualified No ("no X with Q") leaves open that there
  is still X without Q, so it satisfies only clauses whose qualifiers include its own and never the bare `(no X)`: the
  No record's qualifiers and attributes must all be among the clause's.
- `(no (active_condition X possible))` is not supported (parse error): the equivocal/possible diagnoses it would add
  to the signs are not needed by any rule today.
- `(no (clinical_finding X))` is unchanged: set aside only by a Yes X (or descendant) **in this encounter** whichever
  came first, and satisfied only by a No from this encounter.
- A due_to is tagged when the No record is inserted, so a No recorded before a rule's due_to existed is not tagged for
  it (as for positives today).

## Non-goals / anti-goals

- No change to which rules fire for existing `(no (clinical_finding X))` clauses, except that a No on a broader concept now also satisfies them (a No covers its descendants). `test/models/rules_negative_evidence.test.ts` is their behaviour spec and must pass unchanged; any existing test that asserted the opposite is reported, not edited.
- Deliberate exception to the line above: positive `(active_condition X)` clauses (143 in the rule files) stop being satisfied once a more recent No covers X. This is the point of the positive-side supersession, not a regression; it gets its own tests and its own task, and the tests that move are reported.
- `(history …)` keeps its meaning ("ever", regardless of later answers). It is not changed, retyped or reinterpreted.
- No new qualifier vocabulary. `Known present` is not extended.
- No inference of a No from the absence of data: a rule needing a No still needs a recorded No. (An improbable diagnosis is not a recorded No.)
- `insertManyNegative` stays one statement for any number of findings.
- `deno task db:codegen` and `db:rebuild` are run by Will, not by the implementer.
- A positive `(active_condition X)` cannot be asked of the nurse, so a `check_for` keeps the plain `(clinical_finding X)` question even when the `due_to` becomes `active_condition`; only `due_to` uses are converted.

## Constraints

- Existing migrations may be edited (no live users): edit `db/migrations/20260319233002_rules.ts`.
- Deno 2.8, Kysely, Postgres 16. `snake_case` data, `camelCase` functions, `PascalCase` types.
- Do not commit unless Will asks.
- No shotgun surgery: every consumer of `active_condition` already goes through `conditionAsOr`, so the negative form is one more branch there, not a new node threaded through every switch.
- A negative `active_condition` must never be silently read as a positive one: `negative` is a required boolean on the node, so a construction site that forgets it does not compile, and every site that reads the node without expanding it is audited.

## Approaches considered

For the tagging: (1) tag at insert and keep only a slim evaluation-time check (chosen); (2) keep the evaluation-time
lookup and use the table only as an index (does not remove the workaround).

For chronic conditions: (a) rules-only: add `Known present` to the unqualified clauses (rejected by Will: a second
qualifier vocabulary to manage); (b) `(no (history (clinical_finding X)))`, which already parses but lets a stale No
count and ignores diagnoses (rejected); (c) `(no (active_condition X))` as `negative: true` on the existing
`active_condition` node, expanding to the inverse compound expression of the positive one (chosen).

For "the most recent answer wins": (A) an anti-join, "no sign of X at or after this No", in the live evaluation of the
`active_condition` builder, wrapping the raw builder of the other side (chosen; the signs are the positive
expansion, so a new disjunct is picked up automatically, and the positive form wraps the raw Nos the same way); (A′) a hand-written `NOT EXISTS` over its own list of
signs (rejected: it duplicates the definition of "active" and drifts).

For the three levels of history: (i) turn `history` into an enum `'ever' | 'active'` (rejected: "active" must cover
diagnoses and the status-attribute disjunct, which are not findings, and `history` is a boolean in the schema,
`inverseSExpression`, the `due_to.history` column, `baseQuery` and the evidence window in `rules.baseQuery`, so retyping
it is the shotgun surgery to avoid); (ii) keep `history` a boolean and let `active_condition` be the one place where
"active" is defined, now evaluated with supersession in both polarities (chosen).

Decided with Will: `(no X)` rows are **moved** out of `due_to_findings` (not kept in both), and the three recent
commits are reworked with **new commits on top**, not a history rewrite.

## Design

1. **Language.** `active_condition` gains a required `negative: boolean`. `(no (active_condition X))` parses to it with `negative: true` (positive form: `false`); `inverseSExpression` prints it back identically. `conditionAsOr` for `negative: true` returns the inverse compound expression: `(or (no (history (clinical_finding X))) <status-attribute No of X, history>)`. Positive evidence collection (`allPositiveEvidenceToLookFor`) excludes the negative form, as it excludes `(no X)`.
2. **Migration.** `due_to_no_findings` pointer table on `due_to`: `root_snomed_concept_id`, `specific_snomed_concept_id`, `is_somehow_qualified`, index on `specific_snomed_concept_id`, mirroring `due_to_findings` minus the value column.
3. **Seed.** `dueToInsert` returns `type: 'no_finding'` for a finding with `existence === 'No'` (same flags as a Yes finding, `history` from the node); the negative `active_condition` goes through its expansion and needs no case of its own. `31_rules.ts` inserts those into `due_to_no_findings`.
4. **Tagging.** `due_to.ts` gains match type `no_finding`: candidates are No records only; the concept match is the due_to's concept or any ancestor of it (a No on a broader concept covers its descendants; never the reverse); qualifiers and attributes are checked in the No direction (the record's must be among the due_to's), reusing the existing per-qualifier match but not the Yes branch's containment. The live `baseQuery` gets the matching arm for `existence = 'No'`. `insertManyNegative` runs only that match type, which needs `patient_age_determination`.
5. **Live evaluation (the supersession, both polarities).** In `s_expression.ts` the `active_condition` entry of `EXPRESSION_BUILDERS` is split into two raw builders and two wrappers, all inside that one entry. The raw builders are `signs` (`baseQuery(history: true)` over the positive disjuncts of `conditionAsOr({ ...node, negative: false })`, which is what the positive builder returned before this work) and `nos` (the same over the negative disjuncts). They are mutually non-recursive. The negative node is `nos` minus those for which `NOT EXISTS` a `signs` row (aliased `sign`) has `created_at >=` the No's; the positive node is `signs` minus those for which `NOT EXISTS` a `nos` row (aliased `no_record`) has `created_at >` the sign's. The comparisons are exact complements (a tie keeps the sign), so for one patient the two nodes are never both satisfied. No timestamp is passed through the builders; validity is already joined in `baseQuery`.
6. **rules.ts.** `getApplicableBasedOnNewRecords` passes positive and negative record ids to `patient_record_ids`. Delete `dueToIdsAskingForNo`, the No-lookup half of `evaluateNoClauses`, `noRecordsByClause`. `withNegativeEvidence` shrinks to `withoutSupersededEvidence`: for each clause of a rule that is a `(no …)` clause or an `active_condition` clause (either polarity) it drops that clause's evidence when the clause does not hold now: for `(no (clinical_finding X))` when a Yes finding exists in this encounter (as today, via `asYes`); for an `active_condition` clause (`(no (active_condition X))` and `(active_condition X)` alike) when the live evaluation of the clause (point 5) is unsatisfied. Tags are written once and never removed, so a Yes tagged before a later No is stale evidence for the positive form exactly as a No is for the negative one. The evidence read in `rules.baseQuery` also joins `patient_records_still_valid`, so tags of altered or entered-in-error records stop counting. Cost: one live evaluation per active clause per rule considered (only rules woken by new records).
7. **Rule files.** Convert the carry-over `(no (clinical_finding X))` clauses (and the five `Known present` ones) to `(no (active_condition X))` from a list Will reviews first; recompile. A separate task converts the 61 positive `Known present` uses.
8. **Tests.** Characterization first, reviewed by Will before any production code (plan Task 0).

## Left to the builder

Names of helpers inside `due_to.ts` and `rules.ts`, how the qualifier-satisfaction condition is shared between the Yes and No branches, and the exact text of the status-attribute No disjunct (it must parse to the shape brief history records).
