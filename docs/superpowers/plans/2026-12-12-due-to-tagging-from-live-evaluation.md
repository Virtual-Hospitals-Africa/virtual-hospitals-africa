# due_to tagging through live evaluation: updated plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Supersedes:** `docs/superpowers/plans/2026-11-30-due-to-no-findings.md`. Its test matrix (M, P, H, T rows) and Task 5 review are still the record of *why* things behave as they do, but its architecture (`due_to_no_findings`, `conditionAsOr`, timestamp anti-joins, a SQL No-matching branch) was replaced along the way. This plan starts from the working tree as of 2026-12-12.

**Goal:** Every tag in `patient_record_satisfying_due_tos`, positive or negative, means exactly what `db/models/s_expression.ts` means, because the tag is written only after `buildExpression` confirms it. Rules and the dry run read tags (plus the OBSOLETE/RESOLVED markers) and nothing else.

**Architecture:** Inserting records is followed by two more statements: one cheap query lists *candidate* due_tos for the inserted records (an over-approximation from the due_to pointer tables), and one `INSERT … SELECT` tags each candidate whose s_expression `buildExpression` confirms for that record. This is already how No records are tagged (`patient_record_satisfying_due_tos.tagNegativeRecords`); the plan extends it to positive findings, measurements and evaluations and deletes the hand-written matcher in `db/models/patient_due_to.ts`. Rules read evidence through `patient_record_satisfying_due_tos.baseQuery`, which applies record validity and the markers. Recording an answer that contradicts an earlier one writes a marker (OBSOLETE or RESOLVED) instead of anything being re-evaluated by time.

**Tech Stack:** Deno 2.8, Kysely, PostgreSQL 16 (docker), `std/testing/bdd`.

## Where we stand (2026-12-12)

Done, committed or in the working tree:

- **Language.** `(condition X)`, `(active (condition X))`, `(history (condition X))` with a required `negative`; `history` is the enum `'this_encounter' | 'ever' | 'active'` on findings, conditions and due_tos. `conditionAsOr` is gone; the live `condition` builder is inline in `s_expression.ts`.
- **Schema and seed.** `due_to.negative`; a `(no X)` is a `due_to_findings` row with no value (the `due_to_no_findings` table was reverted). `due_to_conditions`. `due_to_findings.excluding_root/specific_snomed_concept_id`. Nested qualifiers and multi-exclusions are refused at seed time.
- **Markers, read side only.** `patient_record_satisfying_due_tos.baseQuery`: still-valid records only; an OBSOLETE record (a No since contradicted) counts for no history; a RESOLVED record (a Yes whose condition resolved) stops counting for `active`. `s_expression.ts` `baseQuery` excludes both markers for `history: 'active'`. **Nothing writes a marker yet.**
- **No tagging.** `insertManyNegative` inserts, then `tagNegativeRecords` finds candidates (exact concept, negative, age) and tags those `buildExpression` confirms, in one statement. Exact match by decision (a broader No is not tagged; documented at the top of `test/models/no_finding_tagging.test.ts`, "may revisit").
- **Hypothetical matching.** `due_to.forHypotheticalPositiveFinding` and `contradictedByHypotheticalPositiveFinding` (one SQL query; qualifiers, attributes, SNOMED-defined attributes, `excluding`, event times).
- **Rules model split.** `rules.ts` (rules + effect) and `rules_with_evidence.ts` (adds evidence; still holds `withNegativeEvidence` and the No helpers).
- **Dry run V2.** Finding due_tos + related rules + the patient's tags (`having_to_do_with_rules`); each rule evaluated before and after; contradicted Nos removed; rules already applied by the system this encounter dropped. Five tests. V1 and the diagnosis pass still use `patient_due_to`.
- **`by_system` evaluations carry `rule_id`.**
- **Rule files.** Every `Known present` clause converted (rule clauses to `(active (condition X))` or its negation, `check_for` lines to the plain finding). 5 of the 12 reviewed carry-over Nos converted. `compiled_s_expressions.test.ts` treats `check_for X` as covering `(active (condition X))`.

Not yet verified: the DB-backed tests since the Known present conversion need a `31_rules` reseed.

## Decisions carried forward (authoritative; latest wins)

1. `clinical_finding` is what the nurse checks **this encounter** even if answered No before; `(active (condition X))` is what carries over between encounters (diabetes). `(history …)` means ever. `(no (history (condition X)))` is used by no rule.
2. Standing states that are not diseases stay `clinical_finding` (steroids, IV drug use, catheter, bed-ridden, wheelchair, pregnancy, breastfeeding, sexually active, new medication), as do all symptoms, signs, exam findings, dipsticks and exposures.
3. Status-attribute (brief history) answers are not clinical findings: they satisfy condition clauses, never `(clinical_finding X)` or its No.
4. A later answer the other way supersedes the earlier one, for findings and diagnoses alike, **by marker**: the nurse answering that an earlier Yes is no longer present marks it RESOLVED (decision 11); a Yes after a No marks the No OBSOLETE. OBSOLETE retires a record for every history; RESOLVED only for `active`. A tag shares its record's polarity, so readers need not look at `due_to.negative`.
5. No tagging is exact, as live evaluation is (decision 2026-12-12, may revisit; this replaces the 11-30 "a broader No covers descendants").
6. A due_to excludes at most one plain finding; nested qualifiers are not allowed in due_tos.
7. The dry run evaluates each related rule before and after the hypothetical finding and reports only rules that flip; rules the system already applied this encounter are dropped.
8. Tags are written only after live evaluation confirms them (this plan extends it to positives).
9. The dry run inserts the hypothetical finding in a savepoint, tags it (and writes its markers) through the real path, reads the result and rolls back. No second matcher. (2026-12-12)
10. Tags are snapshots taken at insert, including event times read against now; acceptable since every event-time due_to is `this_encounter`. (2026-12-12)
11. RESOLVED is the nurse's explicit answer: in a later encounter the warning signs page asks about each symptom-like finding still active ("Are you still having a cough?"). Yes opens the finding modal and records a new finding (nothing is resolved or obsolete); No posts to `open_encounter/findings/[finding_id]/resolved`. OBSOLETE happens in the background: a Yes on a finding or diagnosis marks contradicted earlier Nos obsolete, inside `insertOnePositive`, so it is flushed before rules run. (2026-12-12; mock at `routes/mock_warning_signs.tsx`)

## Global Constraints

- Edit the existing migrations; no new migration files. `db:codegen` and `db:rebuild` are Will's. On 2026-12-12 Will asked for the plan to run to the end without stopping for feedback: the executor reseeds `31_rules` in the **test** DB itself when a step needs it, and never touches the dev DB (a `rules:rebuild` there can cascade-delete by_system evaluations through `rule_id`). Questions that would have stopped the run become rulings in the final report.
- Edit files with the Edit tool; `deno fmt` touched files; `deno task check | tail`.
- `test/models/rules_negative_evidence.test.ts`: existing tests are not edited, only added to.
- Tagging per insert call: the insert, one candidate query, one tagging statement, whatever the number of records. No per-record or per-due_to round trips.
- A candidate query may over-approximate (the tagging statement filters), but must never miss a due_to live evaluation would confirm.
- Tests that move because of a behaviour change are reported, not edited or weakened.
- Do not commit unless Will asks.

---

### Task 0: Finish the reviewed conversions, reseed, record a baseline

The 7 remaining carry-over Nos were reviewed and approved in the 11-30 plan (Task 5): `69-urinary-symptoms` 134 (Diabetes mellitus), 136 (Disorder of urinary system); `78-back-pain` 221 (History of malignant neoplasm), 222 (History of spinal surgery), 223 (Osteoporosis), 225 (HIV infection), 227 (Deformity of spine). Doing them now means one reseed covers them and the Known present conversion.

- [ ] **Step 1:** Re-grep the lines; for each concept list the same file's positive clauses for it (a `(no (active (condition X)))` beside a this-encounter positive X can disagree). Convert each to `(no (active (condition X)))`; convert a paired positive only if it is a carry-over by decision 1, otherwise leave it and list it.
- [ ] **Step 2:** `deno task compile:s_expressions`; `deno task docker test test/shared/compiled_s_expressions.test.ts` — expected: only the failures already listed on 2026-12-12 (Anuria, Recurrent sneezing, Waist circumference, …).
- [ ] **Step 3:** Reseed `31_rules` in the test DB (Global Constraints). Tell Will in the report that the dev DB still needs it.
- [ ] **Step 4:** Run `deno task docker test` on `test/models` and `test/shared`, output to the workspace. Write the baseline to the ledger: every failing test, grouped as (a) caused by this branch, to fix in a later task, or (b) pre-existing. Known (b) candidates: `rules.test.ts` "can evaluate evidence", six V1-path tests in `rules_dry_run.test.ts`, constipation timing tests.

### Task 1: Tag positive records through live evaluation

**Files:** `db/models/patient_record_satisfying_due_tos.ts` (generalise `tagNegativeRecords`), `db/models/patient_findings.ts` (`insertOnePositive`, `insertMeasurements`), `db/models/patient_evaluations.ts` (`insertOneNestedQuery` and its callers), `db/models/patient_due_to.ts` (delete `matchingQuery`, `withTaggingOfInsertedRecords`, the match-type constants); tests in `test/models/patient_findings_insert.test.ts`, a new `test/models/tag_records.test.ts`.

**Interfaces:**
- Produces: `patient_record_satisfying_due_tos.tagRecords(trx, { patient_id, patient_encounter_id, patient_age_determination, record_ids }): Promise<void>`. Polarity comes from each record's existence; `tagNegativeRecords` becomes the negative half of its candidate query and is removed.
- Produces: `candidateDueTos(trx, { patient_age_determination, record_ids })` returning `{ patient_record_id, due_to_id, s_expression }[]`, one union query.

- [ ] **Step 1: Audit live evaluation per due_to kind.** For each kind the seed writes (finding, condition, finding site, measurement comparison, event-time comparison, evaluation/diagnosis), confirm `buildExpression(...)` returns rows from `patient_records_aggregated` whose `id` is the record the old matcher tagged (for a measurement or an event-time comparison it must be the finding or measurement record, not the event). Write one test per kind in `tag_records.test.ts` that inserts a satisfying record and asserts the tag; run it against the old matcher first: expected PASS (characterises today).
- [ ] **Step 2: Write the candidate query**, positive half, as a union over the pointer tables, positive due_tos, age filter:
  - `due_to_findings`: same root; the record's specific concept is the due_to's or a descendant.
  - `due_to_conditions`: the record's specific concept is the condition's or a descendant, record root Clinical finding, Status attribute or Diagnosis.
  - `due_to_finding_sites`: some finding site of the record, explicit attribute or SNOMED-defined, is the due_to's site or a descendant.
  - `due_to_measurements`: same measurement concept.
  - `due_to_event_time_comparisons`: the record is a candidate for the comparison's finding.
  Qualifiers, attributes, values, exclusions and times are left to the tagging statement.
- [ ] **Step 3: Switch the writers to one after-insert step.** `patient_record_satisfying_due_tos.afterInsert(trx, { patient_id, patient_encounter_id, patient_age_determination, record_ids })` is the only thing an insert path calls after inserting records: today it tags; Task 3 adds the OBSOLETE markers to it. `insertOnePositive`, `insertManyNegative`, `insertMeasurements` and every evaluation insert (diagnoses, statuses, by_system evaluations) call it, so no insert path can skip a step and a diagnosis marks contradicted Nos before its `EvaluationAdded` listeners run. Audit every caller of `insertOneNestedQuery`: one that embeds it in a larger statement tags after that statement. Delete the matcher from `patient_due_to.ts` (its hypothetical functions stay until Task 4).
- [ ] **Step 4: Drift check over the seed.** A test that, for every seeded positive due_to whose s_expression parses as an insertable finding, inserts it for a fresh patient (transaction rolled back per due_to) and asserts that due_to is tagged. If it runs over 60 s, take every Nth and say so in the test. Expected: PASS; any miss is a candidate-query bug.
- [ ] **Step 5:** Update the statement-count test for positives to "insert, then at most two more". Run `patient_findings_insert`, `no_finding_tagging`, `tag_records`, `due_to`, `system_diagnosis_rules`, `system_priority_evaluations`, `additional_tasks` — expected: the Task 0 baseline or better. Report any test whose tags changed (live evaluation and the old matcher disagreed): each is a behaviour change, not a regression to paper over.

### Task 2: One evidence reader

**Files:** `db/models/rules_with_evidence.ts`, `db/models/s_expression.ts`, `db/models/patient_record_satisfying_due_tos.ts`.

- [ ] **Step 1:** Tests first (in `rules_no_active_condition.test.ts` or `patient_record_satisfying_due_tos.test.ts`): a tag on an entered-in-error record is not evidence; with a still-valid OBSOLETE evaluation, the record's tags are evidence for no history; with RESOLVED, not for `active` but still for `ever` and `this_encounter`; retracting the marker restores them. Insert markers directly in the fixture (writers are Task 3). Expected: FAIL through `rules_with_evidence`.
- [ ] **Step 2:** The evidence subquery in `rules_with_evidence.baseQuery` reads through `patient_record_satisfying_due_tos.baseQuery`, joined to `rule_due_to` for `always_applies_if_present`.
- [ ] **Step 3:** Delete `withNegativeEvidence`, `dueToIdsAskingForNo`, `evaluateNoClauses`, `noRecordsByClause`, `withoutClausesContradictedByAYes` and their comments: Nos are tagged now. `getApplicableBasedOnNewRecords` loads the rules tied to the new records' tags, Yes or No alike (`findAll` by `patient_record_ids`), and evaluates them. Keep `asYes` only if Task 4 still needs it.
- [ ] **Step 3b: One and/or/any2 evaluator.** `rules_with_evidence.evaluateEvidence` is the only combinator. `s_expression_evidence.evaluate` keeps its one round trip (records per leaf via `buildExpression`) but turns the rows into `{ s_expression, patient_record_id }` evidence and calls `evaluateEvidence`; `evaluateMultiple` is deleted once Step 3 removes its last caller.
- [ ] **Step 4:** Align live evaluation with the reader in `s_expression.ts` `baseQuery`: OBSOLETE excludes a record for every history, RESOLVED only for `active` (today both are excluded for `active` and neither otherwise). Use `CONDITION_DIAGNOSIS_CERTAINTIES` in the `condition` builder instead of its own list.
- [ ] **Step 5:** Run `test/models` and `test/shared`; compare to the baseline. `rules_negative_evidence` must pass unedited.

### Task 3: Write the markers

**Files:** `db/models/patient_findings.ts`, `db/models/patient_evaluations.ts` (or a new `db/models/supersession.ts`), `db/models/patient_records_base.ts` (undo cascade).

- [ ] **Step 1:** Tests first, as M-style rows. OBSOLETE: No X@E1 then Yes X@E2 marks the No obsolete (`(no (active (condition X)))` no longer satisfied); No B@E1 (B broader) then Yes X marks it obsolete; No N@E1 (N narrower) then Yes X does not; "No recurrent cough" then a bare Yes cough does not, then Yes recurrent cough does; a probable/definite diagnosis or a status-attribute Yes after a No marks it obsolete, a possible one does not; marking the Yes in error (or altered) brings the No back. RESOLVED (via the route): the earlier Yes no longer satisfies `(active (condition X))` but still satisfies `(history …)`; retracting the marker restores it. Each marker is an evaluation with the superseding record as its evidence (`DUE_TO`).
- [ ] **Step 2: OBSOLETE, in `insertOnePositive` (and the diagnosis insert).** After the insert, in the same transaction and before rules run:
  - *Candidates:* the patient's earlier still-valid No records, any encounter, not already OBSOLETE, whose specific concept is the new Yes record's concept (**exact**) or an ancestor of it (**broader**: No "Disorder of glucose metabolism", then Yes Diabetes). A No on a **narrower** concept (No type 2 diabetes, then Yes Diabetes) is not contradicted and is left alone.
  - *Verify with live evaluation:* a candidate No is contradicted only if the new record satisfies the No's positive form, so a qualified No ("no recurrent cough") is obsoleted by a Yes recurrent cough but not by a bare Yes cough, while a bare No cough is obsoleted by any Yes cough. Use the condition form for the check, so a status-attribute Yes or a probable/definite diagnosis also contradicts a finding No (possible/equivocal diagnoses do not).
  - *Write:* one OBSOLETE evaluation per contradicted No, with the new record as its evidence. Fold the candidate rows into Task 1's candidate query (rows marked tag vs obsolete) so the insert still costs three statements.
- [ ] **Step 2b: RESOLVED, from the nurse's answer.** `routes/.../open_encounter/findings/[finding_id]/resolved.tsx` (POST, JSON `{ success }`) inserts a RESOLVED evaluation on the earlier Yes record, after checking it is a still-valid Yes of this patient from an earlier encounter. Decide open question 3a first (whether it also records a No in this encounter, as the RESOLVED evidence).
- [ ] **Step 3:** Undo cascade: when a record is altered or entered in error, its markers become invalid (extend the existing cascade in `patient_records_base.ts`), so a mistaken Yes stops obsoleting the No.
- [ ] **Step 4:** Run `rules_no_active_condition.test.ts` (the matrix there was written for this), then the whole suite vs the baseline.

### Task 3c: One engine

**Files:** `events/handlers.ts`, `db/models/rule_effects.ts` (new), `db/models/additional_tasks.ts`, `db/models/system_diagnosis_rules.ts`, `db/models/system_priority_evaluations.ts`, `db/models/rules_dry_run.ts`, `db/models/patient_records_base.ts`.

**Interfaces:**
- Produces: `rule_effects.alreadyPresent(trx, { patient_id, patient_encounter_id, rules: ApplicableRule[] }): Promise<Set<string>>`, the ids of rules whose effect the patient already has. Tasks: a still-valid task evaluation with that `rule_id` this encounter. Priorities: every matching record already at that priority or higher (today's rule, moved). Diagnoses: the latest diagnosis of the concept, any encounter, at a certainty the ladder in `shouldInsertNewDiagnosisAsPresentDiagnosisIsNonExistentOrLowerCertainty` does not replace (moved).
- Produces: `ruleListeners` in `events/handlers.ts`, the three rule listeners built once from a `records` accessor and shared by `FindingsAdded` and `EvaluationAdded`. They stay three listeners so each retries and logs on its own.

- [ ] **Step 1:** Tests first. A second record that touches an applied task rule does not insert the task again (today it does). An improbable diagnosis still re-materialises its check_for task (memory: *check_for matching & task re-materialization*): a task whose previous copy's diagnosis was ruled out is not "already present".
- [ ] **Step 2:** `rule_effects.alreadyPresent`; the three listeners and the dry run's `rulesAlreadyApplied` call it.
- [ ] **Step 3 (Will, revised):** Retraction cascades only markers. `fallingWith` keeps the OBSOLETE/RESOLVED branch (a marker is a direct consequence of the retracted answer; no rule to re-run). By_system effects (diagnoses, tasks, priorities) are no longer invalidated unconditionally: they are reconciled by Step 4. OBSOLETE/RESOLVED never touch diagnoses.
- [ ] **Step 4 (Will, revised):** `rule_effects.reconcileAfterRetraction(trx, { patient_id, patient_encounter_id, patient_age_determination, retracted_record_ids })`, called synchronously inside the retraction transaction (mark-as-error route, `markFindingEnteredInError` callers), not from a listener. It: (a) finds the still-valid by_system evaluations citing a retracted record (EVIDENCE_OF for diagnoses, DUE_TO for tasks and priorities) with their `rule_id`; (b) collects the rules to re-run: those `rule_id`s, the rules tied to the retracted records' tags, and the rules tied to the tags of records whose markers just fell; (c) evaluates them once against current evidence; (d) per affected effect: rule still applies → keep it and relate it to the records that now support it; rule no longer applies → ALTERED by_system with that `rule_id` (diagnoses: if a lower-certainty rule for the concept still applies, the normal insert path adds it); (e) rules that now apply go through the normal insert path, filtered by `alreadyPresent`; (f) every effect invalidated in (d) is itself a retraction, so reconcile again on those ids until nothing changes (terminates: each round only invalidates). Tests: a diagnosis with two pieces of evidence survives one being entered in error, and gains a relation to the other; a priority/task whose only evidence is entered in error is invalidated; a rule needing No X fires once the Yes X that obsoleted the No is entered in error; a task due to a diagnosis falls with the diagnosis. `SingleFindingMarkedAsError` gets no rule listeners.
- [ ] **Step 5:** Run the whole suite vs the baseline.

### Task 4: The dry run on tags only

**Files:** `db/models/rules_dry_run.ts`, `db/models/due_to.ts`, `db/models/patient_due_to.ts` (delete), `test/models/rules_dry_run.test.ts`.

- [ ] **Step 1: Savepoint (decision 9).** Read the related rules' evidence through `rules_with_evidence` (before); inside a savepoint insert the hypothetical finding with `insertOnePositive` (whose `afterInsert` tags it and writes its OBSOLETE markers) and read the evidence again (after); roll back. Evaluate both with `evaluateEvidence`, keep rules that flip, drop those `rule_effects.alreadyPresent` reports. The dry run then shares the reader, the evaluator and the already-present check with the listeners. Check first that nothing outside the transaction reacts to the insert (event rows are rolled back with it; NOTIFY is transactional). Delete `due_to.forHypotheticalPositiveFinding`, `contradictedByHypotheticalPositiveFinding` and their tests' matcher cases.
- [ ] **Step 2:** The diagnosis pass the same way, inserting the hypothetical diagnosis in the savepoint.
- [ ] **Step 3:** V2 becomes `forHypotheticalFinding`; delete V1, `getApplicableForHypotheticalRecord` if unused, and `patient_due_to.ts`.
- [ ] **Step 4:** Tests: the five V2 tests; port or delete the six failing V1-path tests (each: still meaningful → port to V2; tests the deleted matcher → delete, say which). `insertTaggedNo` becomes a plain `insertManyNegative`.

### Task 4b: "Since the last visit" panel, for real

The mock (`routes/mock_warning_signs.tsx`, `islands/WarningSigns/StillPresentPanel.tsx`, wired through `InnerContent`'s optional `still_present_findings` and `findings_route`) is the UI. What remains:

- [ ] Server query in `warning_signs.tsx`: the patient's still-active symptom-like findings from earlier encounters (rule per open question 3b), each as a `StillPresentFinding` whose `sign` reuses the matching common symptom or warning sign when there is one (so answering Yes checks it in the table too), else a `Prior record` sign keyed by record id.
- [ ] The `resolved.tsx` route (Task 3 Step 2b).
- [ ] The page's POST: reject submission while any still-present finding is unanswered (the island already blocks it client-side).
- [ ] Web test: a patient with Yes cough last encounter sees the panel; No posts resolved and the page submits; Yes opens the modal and records a new cough without altering the old record.
- [ ] Delete the mock route and its stub once the real page has it, or keep it if Will wants it as a design reference.

### Task 5: Cleanup and report

- [ ] Remove the `console.log(schemas)` in `shared/s_expression.ts:330`.
- [ ] Fix `rules.test.ts` "can evaluate evidence" fixture strings (`(history (finding …))` vs `(active (condition …))`).
- [ ] Mark the 11-30 plan and spec superseded (one line at the top of each pointing here); delete the stale Claude Doc "Dry run on the new due_to matcher: remaining plan" or replace its body with a link here.
- [ ] `deno task check | tail -30`: only the pre-existing errors (`due_to_conditions.test.ts`, `snomed_warning_signs.test.ts`, `finding_site_signs.test.ts`), or fix them if Tasks 1 to 4 made them trivial.
- [ ] Report: behaviour changes per task, tests that moved, rulings made.

## Review Focus

1. A positive due_to that the old matcher tagged and live evaluation does not (or the reverse): Task 1 Step 4 and Step 5 report it; each is a semantic decision, not a bug fix in either direction.
2. A due_to kind whose `buildExpression` row is not the tagged record (event-time comparisons, measurements): Task 1 Step 1.
3. Validity and markers: a tag on an invalid or OBSOLETE record must never reach a rule (Task 2 Step 1).
4. Statement count for a big none-of-the-above batch and for positives: three statements per insert call.
5. A negative `(active (condition X))` must never be read as positive evidence (`allPositiveEvidenceToLookFor` already flips it; keep `compiled_s_expressions.test.ts` passing).

## Open questions

Decided 2026-12-12: savepoint dry run (decision 9), exact No matching (decision 5), snapshot tags (decision 10), RESOLVED/OBSOLETE flow (decision 11), the engine consolidation (Task 3c). Will asked for the run to go to the end without stopping; until he answers, the executor rules: Q1 is **not** implemented (it changes live evaluation for 37 clauses and was not decided); Q2 as outlined; Q3a yes; Q3b earlier-encounter Yes clinical findings, still valid, not RESOLVED, semantic tag `finding`, no time limit; Q3c no undo for now. Each is listed in the final report.

1. **Qualified negative clauses.** 37 seeded `(no X …qualifiers)` clauses (e.g. "no recurrent cough", finding-site Nos) are read the Yes way by live evaluation: a bare "No cough" does not satisfy "no recurrent cough", and "No recurrent cough" does satisfy a bare "no cough". Both are backwards. Fix in `s_expression.ts` (a No record's qualifiers and attributes must be among the clause's) as a task, or keep?
2. **OBSOLETE scope** as outlined in Task 3 Step 2 (exact and broader Nos, verified by live evaluation; narrower left alone): confirm.
3. **The "Since the last visit" panel:**
   a. Should the No also record a No finding in this encounter (the RESOLVED marker's evidence, and what satisfies this encounter's `(no (clinical_finding X))`)? For a common symptom the page's submit records it anyway as an unchecked sign; for anything else it would not. Recommendation: yes, resolved.tsx records both.
   b. Which findings are asked about: earlier-encounter Yes clinical findings, still valid, not RESOLVED, whose concept's SNOMED semantic tag is `finding` (symptoms) rather than `disorder` (diabetes stays with brief history)? Any time limit, e.g. only the last encounter? Findings recorded with a Resolved date in the modal excluded?
   c. A mistaken No: is an undo needed on the page (it would mark the RESOLVED evaluation in error)?

Carried over, still unanswered: `rule_id` foreign key `on delete cascade` (triggered by `rules:rebuild`) vs `restrict`; a diagnosis with two pieces of evidence becomes invalid when either is entered in error.
