# due_to_no_findings and `(no (active_condition X))` Implementation Plan

> **Superseded** by `docs/superpowers/plans/2026-12-12-due-to-tagging-from-live-evaluation.md` (2026-12-12). Kept for its test tables and the reasoning behind them.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tag No records with the `(no X)` due_tos they satisfy when `insertManyNegative` inserts them, and add `(no (active_condition X))` so chronic conditions can be required absent without a second qualifier vocabulary.

**Architecture:** A new pointer table `due_to_no_findings` (on `due_to`) holds every No due_to; the seed fills it and stops putting those rows in `due_to_findings`. A new `no_finding` match type in `db/models/due_to.ts` tags inserted No records inside the `insertManyNegative` statement. `(no (active_condition X))` is the existing `active_condition` node with `negative: true`; `conditionAsOr` expands it to the inverse compound expression (the No disjuncts). In `s_expression.ts` the `active_condition` builder is split into raw `signs` and raw `nos` builders plus two `NOT EXISTS` wrappers (one per polarity), so the most recent answer wins in both directions: a later No clears `(active_condition X)` as a later sign clears `(no (active_condition X))`. `db/models/rules.ts` reads No evidence from `patient_record_satisfying_due_tos` like any other and keeps only a slim "does this clause still hold now" check, applied to `(no …)` clauses and to `active_condition` clauses of both polarities (tags are never removed, so a tagged Yes goes stale after a later No).

**Tech Stack:** Deno 2.8, Kysely, PostgreSQL 16 (docker), Zod, `std/testing/bdd`.

**Spec:** `docs/superpowers/specs/2026-11-30-due-to-no-findings-design.md` (read its "Semantics" section first)

## Global Constraints

- Edit the existing migration `db/migrations/20260319233002_rules.ts`; do not add a new one.
- `test/models/rules_negative_evidence.test.ts` must keep passing: its existing tests are never edited, only added to.
- `insertManyNegative` stays a single SQL statement for any number of findings.
- A No on a concept is a No on that concept **and every descendant of it** (a No on a broader concept satisfies `(no <narrower>)`), for both `(no (clinical_finding X))` and `(no (active_condition X))`. The reverse never holds: a No to a narrower concept must not satisfy `(no <broader>)`. This widens today's exact-match behaviour of the plain `(no X)` clause; Task 0 reports any existing test that asserts otherwise.
- No shotgun surgery. `(no (active_condition X))` is `negative: true` on the existing `active_condition` node; `negative` is a **required** `boolean`, so a construction site that forgets it fails to compile. Every consumer of `active_condition` already expands it through `conditionAsOr`; the few sites that read the node without expanding it are audited in Task 1 so a negative one is never read as positive.
- A bare No X means there is no X of any kind, so it satisfies `(no X)` and every qualified `(no X (qualifier Q))`; a qualified No ("no X with Q") satisfies only clauses whose qualifiers include its own, never the bare `(no X)`: the No record's qualifiers and attributes must be among the clause's.
- The most recent answer wins in both polarities of `active_condition`: a sign counts unless a valid No covering X is strictly newer (positive), a No counts unless a sign is as new or newer (negative); a tie keeps the sign, so the two nodes are never both satisfied for one patient. `(history …)` keeps meaning "ever"; `history` stays a boolean everywhere (not retyped to an enum). The three levels (this encounter / ever / active) are documented on the `active_condition` type in Task 1.
- The positive-side change is deliberate and separate (Task 4b): it changes when 143 existing `(active_condition X)` clauses fire. Tests that move are reported to Will, never edited or weakened.
- No new qualifier vocabulary: `Known present` is not extended or required.
- Do **not** run `deno task db:codegen`, `deno task local db:rebuild` or `deno task rules:rebuild` yourself: stop and ask Will at the marked steps. Do not commit unless Will asks.
- Edit files with the Edit tool, not scripted rewrites. Run `deno fmt` on touched files, and `deno task check | tail` (errors are at the bottom).
- Local DB is docker (`deno task docker ...`); scratch scripts need `--config deno.json`.

## Testing Focus: `active_condition` vs `clinical_finding` (cases in "Planned test cases" below)

A first-class focus, not one line among others. `(active_condition X)` is "X is active": a Yes X finding in any
encounter, a Yes status-attribute finding, or a probable/definite diagnosis of X (plus equivocal/possible with
`possible`). `(no (active_condition X))` is a No on X that **no such sign is as recent as**: the most recent answer
wins, and a later No supersedes an earlier Yes or diagnosis. `(clinical_finding X)` is this encounter only. The rule of
thumb: **`clinical_finding` is for what the triage nurse should check in this encounter, even if it was answered No
before; `active_condition` is for what we expect to carry over between encounters (diabetes).** So the two negatives
differ in how far back a No counts, not only in what sets a No aside. There are three levels of history: this
encounter (no marker), **ever** (`(history …)`, never cleared by a later answer) and **active** (`active_condition`, the
most recent answer is positive; its negative is "the most recent answer is a No"). The positive `(active_condition X)`
has to honour that too: it currently ignores a later No, so Yes diabetes@E1 then No diabetes@E2 still satisfies it
(Task 4b fixes this, rows P1 to P15). The rule files hold 279 `(no (clinical_finding …))`,
143 positive `(active_condition …)` and, before this work, no `(no (active_condition …))`. The new tests state which
side of the distinction each protects. Rule-level tests go in `test/models/rules_negative_evidence.test.ts` (or a new
`test/models/rules_no_active_condition.test.ts`), using a real chronic condition such as Diabetes mellitus and a rule
written in the test's own fixtures or a seeded one; parse/print tests in `test/shared/s_expression.test.ts`.

## Planned test cases

This table is the thing Will reviews in Task 0. Test names start with the ID.

**How to read the matrix.** Two rules over the same concept **X**, evaluated in the current encounter **E2** (**E1** is an
earlier encounter of the same patient, both valid unless marked "in error"): **A** = `(no (active_condition X))`, **C** =
`(no (clinical_finding X))`. **N** = a descendant of X ("narrower"); **B** = an ancestor of X that is not the root
("broader"); the fixture picks real ones from `snomed_concept_active_descendants_realized`, as `descendantOfPregnancy()`
in `rules_negative_evidence.test.ts` does. N and B are relative to the rule's concept, so running the matrix with the
rule on N and records on X exercises "broader". `Yes N@E1` is a Yes finding on N recorded in E1; records are listed in
the order they were recorded. **P** = `(active_condition X)` (positive, Task 4b), evaluated in the same encounter E2 over the same records (rows P1 to P15 below, and invariant X1: A and P are never both ✓). ✓ = the rule fires, ✗ = it does not. **Status**: *Exists* = already in
`rules_negative_evidence.test.ts`, stays; *Char* = describes today's behaviour of C (or of the plain positive), written and
run on the current branch first so the refactor is proven not to move it; *New* = fails until the code is written;
*Decide* = the expected value follows today's behaviour but is a question for Will.

Reasoning behind the expectations. **The most recent answer wins** (the brief-history page records a later "No" for a
condition that was a Yes in an earlier encounter without marking the Yes in error, `brief_history.tsx` lines 149-163, so
a later No is how a condition is declared gone). A is satisfied by a valid No on X **or on a broader concept (an ancestor of X)** in any encounter
**provided no sign that X is active is as recent or more recent than the latest such No**. The signs are: a Yes on X
**or a descendant of X** (the positive match goes down the hierarchy), a status-attribute Yes, a probable/definite
diagnosis. "Recent" compares each record's `created_at`; on a tie the sign wins. A later No on X supersedes earlier signs
of every kind (findings and diagnoses), including a Yes on a descendant of X: "no diabetes" includes "no type 2
diabetes". A sign recorded after the No sets A aside again. C is satisfied only by a No on X or a broader concept in E2
and set aside only by a Yes on X or a descendant in E2, whichever was recorded first (rows where C and A differ only
because of order are deliberate: C is pinned to today's behaviour). A Yes on a broader concept does not make X active;
a No on a narrower concept is not a No on X; a No on a broader concept **is** a No on X (a No on a concept covers its
descendants). Only signs of X (not of the broader concept the No was recorded on) supersede a No: see M25b.

### Same concept as the rule: order, encounters, errors

| ID | Records, in order | A | C | Status | What it pins |
|---|---|---|---|---|---|
| M1 | No X@E2 | ✓ | ✓ | New (A) / Exists (C) | the basic case |
| M2 | No X@E1 | ✓ | ✗ | New (A) / Char (C) | **carry-over vs check-again**: the one scenario where the two forms differ on a No |
| M3 | (nothing answered) | ✗ | ✗ | Exists (C), New (A) | an unanswered question is not a No |
| M4 | **Yes X@E1, then No X@E2** | ✓ | ✓ | New (A) / Char (C) | the later No clears the earlier Yes (this is what the brief-history page records when a condition is no longer present) |
| M5 | No X@E1, then Yes X@E2 | ✗ | ✗ | New (A) / Char (C) | a later Yes sets a tagged No aside; C has no No today either |
| M6 | Yes X@E2, then No X@E2 | ✓ | ✗ | New (A) / Char (C) | same encounter, Yes first: for A the later No wins; C is pinned to today (a Yes in this encounter sets it aside whatever the order) |
| M6b | Yes X and No X inserted in **one transaction** (identical `created_at`) | ✗ | ✗ | New (A) / Char (C) | tie rule: the Yes wins, so a same-instant pair never reads as "no" |
| M7 | No X@E2, then Yes X@E2, **the No left valid** | ✗ | ✗ | New (A) / Exists (C) | same encounter, No first, nothing invalidates it. In practice this is a safety net: it happens when a second page records Yes X without telling the first (the warning-signs page does tell, see M7b) |
| M7b | No X@E2, then Yes X@E2 **with the No marked altered** (what the warning-signs page does: `altered_record_id` → `markAltered`) | ✗ | ✗ | New (A) / Char (C) | the common flip. The No leaves `patient_records_still_valid`, so it must stop counting even though its due_to tags are still in the table; the Yes sets A aside |
| M7c | M7b, then the **Yes marked in error** (nurse unchecks the sign) | ✗ | ✗ | New (A) / Char (C) | both records invalid, the question is unanswered again: nothing fires until the nurse answers No again |
| M7d | M7c, then No X@E2 again | ✓ | ✓ | New (A) / Char (C) | the corrected answer works |
| M8 | Yes X@E1, then No X@E1; nothing in E2 | ✓ | ✗ | New (A) / Char (C) | Yes then No both earlier: the later No wins for A; C has no No in E2 |
| M8b | No X@E1, then Yes X@E1, then No X@E2 | ✓ | ✓ | New (A) / Char (C) | the answer flips back and forth: the last one wins |
| M9 | Yes X@E1 **in error**, No X@E2 | ✓ | ✓ | New (A) / Char (C) | a Yes entered in error never counted, so the No is unopposed (the other way a Yes is corrected, besides a later No) |
| M10 | No X@E1 **in error** | ✗ | ✗ | New (A) / Exists (C) | a No entered in error stops counting |
| M10b | No X@E1 **altered** (`markAltered`), nothing else | ✗ | ✗ | New (A) / Char (C) | altered and entered in error both leave `patient_records_still_valid` (the trigger handles both concepts), so both must stop counting |
| M10c | **a Yes X** (positive `(active_condition X)` or `(clinical_finding X)` rule) recorded, then entered in error | ✗ | n/a | New | the same invalidation applies to positive evidence read from tags (see Task 4 step 4: this exposes a gap in the existing evidence query) |
| M11 | No X@E1, No X@E2 | ✓ | ✓ | New (A) / Char (C) | duplicates are harmless, no double-fire |
| M12 | No X@E2, then entered in error, then No X@E2 again | ✓ | ✓ | New | re-recording after correction works |

### The initial or subsequent record is narrower (N) or broader (B) than the rule's concept

| ID | Records, in order | A | C | Status | What it pins |
|---|---|---|---|---|---|
| M13 | Yes N@E1, then No X@E2 | ✓ | ✓ | New (A) / Char (C) | the narrower Yes made X active, but the later No on X ("no diabetes") supersedes it |
| M13b | Yes N@E1, then No X@E1, then Yes N@E2 | ✗ | ✗ | New (A) / Char (C) | a narrower Yes after the No sets A aside again; C: Yes N in E2 |
| M14 | No X@E1, then Yes N@E2 | ✗ | ✗ | New (A) / Char (C) | a later narrower Yes sets the No aside |
| M15 | No X@E2, then Yes N@E2 | ✗ | ✗ | New (A) / Char (C) | same encounter |
| M16 | Yes N@E2, then No X@E2 | ✓ | ✗ | New (A) / Char (C) | same encounter, narrower Yes first: the later No wins for A; C is pinned to today (Yes N in E2 sets it aside) |
| M17 | Yes B@E1, then No X@E2 | ✓ | ✓ | New (A) / Char (C) | a broader Yes does not make X active |
| M18 | No X@E1, then Yes B@E2 | ✓ | ✗ | New (A) / Char (C) | A unaffected by the broader Yes; C has no No in E2 |
| M19 | No X@E2, then Yes B@E2 | ✓ | ✓ | New (A) / Char (C) | same encounter |
| M20 | No N@E2 | ✗ | ✗ | Exists (C), New (A) | a No on a narrower concept is not a No on X |
| M21 | No N@E1 | ✗ | ✗ | New | same, earlier encounter |
| M22 | No B@E2 | ✓ | ✓ | New (A and C) | a No on a broader concept is a No on its descendants ("no disorder of the endocrine system" means "no diabetes"). This **changes today's behaviour of C** (exact match only): report any existing test that asserted otherwise |
| M22b | No B@E1 | ✓ | ✗ | New (A) / Char (C) | the same, earlier encounter: carry-over for A, check-again for C |
| M23 | `test.each`, 4 cases: No N@E2 with a Yes on N or B recorded before it or after it | ✗ | ✗ | New (A) / Char (C) | a No on a narrower concept never stands in for X, whatever else is recorded. Concretely for X = Diabetes mellitus: "No, type 2 diabetes" never satisfies either rule |
| M24 | Yes N@E1, then No B@E2 | ✓ | ✓ | New | a later broader No supersedes an earlier narrower Yes (the No covers N and X) |
| M24b | No B@E1, then Yes N@E2 | ✗ | ✗ | New (A) / Char (C) | a later narrower Yes (a sign of X) sets the broader No aside |
| M25 | Yes B@E1, then No B@E2 | ✓ | ✓ | New | the broader No stands once the broader Yes is older |
| M25b | No B@E2, then (a) Yes B@E2, or (b) Yes S@E2 where S is a sibling of X under B | ✓ | ✓ | **Decide** | known edge: only signs of X supersede, and a Yes on B (or on a sibling S) is not a sign of X, so the No on B still counts as a No on X although the later Yes sort of contradicts it. Recommendation: pin it and accept; the alternative is also superseding by signs of the No's own concept, which needs a second, concept-dynamic query |

### Other things that make X active (the Yes side beyond findings)

Order matters (most recent answer wins), so each sign is tested **after** the No: **No X@E2 first, then the other record
in E2**, where A is ✗ because the sign is newer. The rows ending in "b" are the mirror: the other record in **E1, then
No X@E2**, where A is ✓ because the later No supersedes it (findings and diagnoses alike).

| ID | Records, in order | A | C | Status | What it pins |
|---|---|---|---|---|---|
| M30 | No X@E2, then probable diagnosis of X | ✗ | ✓ | New (A) / Char (C) | a diagnosis newer than the No makes X active; C's question is only today's No |
| M30b | probable diagnosis of X@E1, then No X@E2 | ✓ | ✓ | New (A) / Char (C) | the clinician's No supersedes an earlier rule-derived diagnosis |
| M31 | No X@E2, then definite diagnosis of X | ✗ | ✓ | New (A) / Char (C) | likewise |
| M31b | definite diagnosis of X@E1, then No X@E2 | ✓ | ✓ | New (A) / Char (C) | likewise |
| M32 | No X@E2, then possible or equivocal diagnosis of X | ✓ | ✓ | New | only probable/definite make X active for the negative form; `(no (active_condition X possible))` is a parse error (L5) |
| M33 | No X@E2, then improbable diagnosis of X | ✓ | ✓ | New | improbable does not make X active |
| M34 | **Concretely:** X = `Diabetes mellitus` (73211009), N = `Diabetes mellitus type 2` (44054006). No on Diabetes mellitus@E2, **then** a **probable** diagnosis of N (`(diagnosis (snomed_concept "Diabetes mellitus type 2" "disorder") probable)`, inserted as `system_diagnosis_rules.test.ts` does). No Yes finding anywhere | ✗ | ✓ | New (A) / Char (C); preconditions below | a diagnosis of a type of X, newer than the No, makes X active, as a Yes finding on that type does (M14) |
| M34b | the same probable diagnosis of N@E1, **then** No on Diabetes mellitus@E2 | ✓ | ✓ | New (A) / Char (C) | the later No supersedes a diagnosis of a subtype |
| M35 | No X@E2, then probable diagnosis of B | ✓ | ✓ | New | a broader diagnosis does not make X active |
| M36 | No X@E2, then Yes status-attribute finding for X (self-reported) | ✗ | ✓ | New (A) / Char (C) | the `Finding status` disjunct of `conditionAsOr` |
| M36b | Yes status-attribute finding for X@E1, then No X@E2 | ✓ | ✓ | New (A) / Char (C) | the later No supersedes a status-attribute Yes |
| M37 | No X@E2, then Yes finding for an unrelated condition | ✓ | ✓ | New | no cross-talk |

M34 preconditions, run on the current branch before anything is written (three checks, each a test that passes today):
1. **Live evidence.** `s_expression_evidence.evaluateMultiple` on `(diagnosis (snomed_concept "Diabetes mellitus" "disorder") probable)` for that patient satisfies. This is the positive expansion the anti-join uses; `evaluation()` in `db/models/s_expression.ts` goes through the same `baseQuery` that matches the specific concept down the hierarchy (the `snomed_concept_active_descendants_realized` join), so it is expected to.
2. **Tagging.** After inserting that diagnosis of N, `patient_record_satisfying_due_tos` for it includes the due_to `(evaluation (snomed_concept "Diagnosis" "observable entity") (snomed_concept "Diabetes mellitus" "disorder") (snomed_concept "Probable diagnosis (contextual qualifier)" "qualifier value"))` (it exists in the seeded `due_to` table), because the `finding` branch of `matchingQuery` also joins descendants of the due_to's specific concept.
3. **Recorded time.** The diagnosis record and the finding records each have a `created_at` on `patient_records_aggregated` that orders them as they were inserted (diagnoses are inserted by the event pipeline, after the finding that triggered them): confirm a diagnosis inserted after a No sorts after it.

If 1 and 2 hold, M34 is as in the table. If either fails, stop and tell Will: the active form would then miss a diagnosis of a subtype, and the positive `(active_condition Diabetes mellitus)` would already have the same blind spot. Related rows with the same X: M13 uses Yes `Diabetes mellitus type 2` as N; M17/M35 use B = `Disorder of glucose metabolism` (126877002); M22 uses B = `Disorder of endocrine system` (362969004). Names and ids checked in the local dev database; the fixture still looks them up by name rather than hard-coding ids.

### The brief-history shape of the answers (checked first)

`brief_history.tsx` does not record `(clinical_finding X)`. It records `(finding <Finding status attribute> X <Yes|No qualifier> (qualifier Self-reported))` (`selfReportedStatusSExpression`). That is the real source of "No diabetes", so `(no (active_condition X))` must be satisfied by it: its expansion has a status-attribute No disjunct mirroring the status-attribute Yes disjunct. Such a record is not a `clinical_finding`, so it must **not** satisfy `(no (clinical_finding X))` (C ✗ in M40, M41). **First (Task 0 step 1b, on the current branch):** read how such a record is stored (`existence`, `root_snomed_concept_id`, `value_snomed_concept_id`, attribute and qualifier rows) and whether today's `(no X)` due_to tagging or the `(history (finding <Status> X Yes))` disjunct matches it; write that down. If today's tagging or evidence lookup *does* let it satisfy the plain `(no X)` clause, stop and tell Will before writing the Char test: that would be today's behaviour changing, not preserved.

| ID | Records, in order | A | C | Status | What it pins |
|---|---|---|---|---|---|
| M40 | No X@E2 recorded **as brief history writes it** (status attribute, Self-reported, value No) | ✓ | ✗ | New (A) / Char (C) | the real carry-over No satisfies A; it is not a clinical_finding, so it never satisfies `(no (clinical_finding X))` |
| M41 | status Yes X@E1 (brief history), then status No X@E2 (brief history) | ✓ | ✗ | New (A) / Char (C) | the real Yes → No flip on the brief-history page, no error mark in between |
| M42 | status No X@E1, then status Yes X@E2 (brief history) | ✗ | ✗ | New (A) / Char (C) | the flip the other way |

### The positive form: a later No clears `(active_condition X)` (Task 4b)

P is the mirror of A over the same records (and the same fixtures): a sign counts unless a valid No covering X is
**strictly** newer. `(clinical_finding X)` and `(history (clinical_finding X))` are unchanged and pinned (P14, P15), so
the three levels of history each have a test. Write the M and P rows as **one table of scenarios**, each evaluated
against A, C and P, so invariant X1 (A and P are never both ✓, in any scenario of this section or of the M tables)
is one extra assertion in the runner rather than a separate test.

| ID | Records, in order | P | A | Status | What it pins |
|---|---|---|---|---|---|
| P1 | Yes X@E1 | ✓ | ✗ | Char (P) | carry-over of a Yes is unchanged |
| P2 | **Yes X@E1, then No X@E2** | ✗ | ✓ | New | the fix: today P fires here (`(history (clinical_finding X))` ignores the later No) |
| P3 | No X@E1, then Yes X@E2 | ✓ | ✗ | Char (P) | a Yes after a No stands |
| P4 | Yes X@E2, then No X@E2 | ✗ | ✓ | New | same encounter: the later No wins |
| P4b | Yes X and No X inserted in **one transaction** (identical `created_at`) | ✓ | ✗ | Char (P) | tie keeps the sign (the complement of M6b) |
| P5 | Yes N@E1, then No X@E2 | ✗ | ✓ | New | "no diabetes" clears an earlier "type 2 diabetes" |
| P5b | Yes N@E1, then No B@E2 | ✗ | ✓ | New | a No on a broader concept covers X and N |
| P6 | Yes X@E1, then No N@E2 | ✓ | ✗ | Char (P) | a No on a narrower concept does not clear X ("no type 2 diabetes" leaves "diabetes" open) |
| P7 | `test.each`: Yes X@E1, then No X@E2 **(a) entered in error, (b) altered** | ✓ | ✗ | Char (P) | an invalid No supersedes nothing |
| P8 | Yes X@E1, No X@E2, then Yes X@E2 | ✓ | ✗ | Char (P) | the answer flips back: the last one wins |
| P9 | `test.each`: **probable / definite** diagnosis of X@E1, then No X@E2 | ✗ | ✓ | New | a clinician's No clears an earlier rule-derived diagnosis (M30b, M31b from the other side) |
| P10 | `(active_condition X possible)`: **possible / equivocal** diagnosis of X@E1, then No X@E2 | ✗ | ✓ | New | the `possible` signs are cleared too |
| P11 | status Yes X@E1 (brief history), then status No X@E2 (brief history) | ✗ | ✓ | New | the real Yes → No flip on the brief-history page (M41 from the other side) |
| P12 | `test.each` across shapes: (a) clinical_finding Yes X@E1, then status No X@E2; (b) status Yes X@E1, then clinical_finding No X@E2 | ✗ | ✓ | New | the Yes and the No need not be in the same shape |
| P13 | **Decide:** Yes D@E1 (D a descendant of N, N a descendant of X), then No N@E2 | ✓ | ✗ | **Decide** | known edge, the mirror of M25b: that No is not a No on X, so D still makes X active although the No contradicts it. Recommendation: pin and accept; the alternative is to correlate each sign with Nos on its own ancestors, a concept-dynamic query |
| P14 | rule `(history (clinical_finding X))`: Yes X@E1, then No X@E2 | ✓ | n/a | Char | "ever" is not cleared by a later answer |
| P15 | rule `(clinical_finding X)`: Yes X@E2, then No X@E2 | ✓ | n/a | Char | this-encounter positive is unchanged |

**"Ever" level: `(history (clinical_finding X))` (H) and `(no (history (clinical_finding X)))` (NH).** `(no (history …))` is the node `(no (active_condition X))` expands into, so it is tested on its own: any valid record in any encounter counts and a later answer the other way supersedes nothing (the supersession lives only in the `active_condition` wrappers). Evaluated live like the rows above, in `rules_no_active_condition.test.ts`.

| ID | Records (first encounter; second encounter) | H | NH | Status | Notes |
|---|---|---|---|---|---|
| H1, H2 | Yes X in the first / in the second encounter | ✓ | ✗ | Char | |
| H3, H4 | No X in the first / in the second encounter | ✗ | ✓ | Char | |
| H5 | nothing | ✗ | ✗ | Char | |
| P14 | Yes X@E1, then No X@E2 | ✓ | ✓ | Char | a later No clears no "ever" Yes |
| H6 | No X@E1, then Yes X@E2 | ✓ | ✓ | Char | nor a later Yes an "ever" No |
| H7a to c | Yes X in error; No X in error; No X altered | ✗ | ✗ | Char | invalid records are not history |
| H8a, H8b | Yes N@E1 / Yes B@E1 | ✓ / ✗ | n/a | Char | a Yes on a narrower concept is a Yes on X, on a broader one it is not |
| H9a, H9b | No N@E1 / No B@E1 | n/a | ✗ / ✓ | Char / **New** | a No on a broader concept is a No on X (M22); H9b fails until the `baseQuery` widening |
| H10 | status No X@E1 (brief history) | n/a | ✗ | Char | not a clinical_finding No |

### Compound rules and waking

| ID | Rule and records | Result | Status | What it pins |
|---|---|---|---|---|
| WP1 | `(and Q P)`: Yes X@E1, then Q@E2 | ✓ | Char | the earlier Yes is found when Q arrives |
| WP2 | `(and Q P)`: Yes X@E1, No X@E2, **then Q** | ✗ | New | the Yes's due_to tags are still in the table; the rule must check the clause live and drop the stale evidence |
| W1 | `(and Q A)`: No X@E1 recorded, **then** Q arrives | ✓ | New | the other clause arriving last wakes the rule, the earlier No is found (history) |
| W2 | `(and Q A)`: Q recorded, then No X@E2 | ✓ | New | the No arriving last wakes the rule (existing mechanism for `(no X)`: Exists for C) |
| W3 | `(and Q A)`: Yes X@E1, No X@E2, then Q | ✓ | New | the later No superseded the earlier Yes when the rule is considered |
| W3b | `(and Q A)`: No X@E1, Yes X@E2, then Q | ✗ | New | the sign is checked at the moment the rule is considered |
| W4 | `(and Q C)`: No X@E1, Q@E2 | ✗ | Char | C needs today's No |
| W5 | `(or Q A)` with a lone No X@E1 | ✓ and `certainly_applies` | New | Review Focus 5 |

### Dry run (`getApplicableForHypotheticalRecord`, compound rule `(and Q A)`, hypothetical Q)

| ID | Recorded facts | A | Status | What it pins |
|---|---|---|---|---|
| D1 | No X@E1 | ✓ | New | a prior-encounter No is read in a dry run |
| D2 | Yes X@E1, No X@E2 | ✓ | New | history is read in a dry run, and the later No wins there too |
| D2b | No X@E1, Yes X@E2 | ✗ | New | likewise, the later Yes wins |
| DP1 | rule `(and Q P)`: Yes X@E1, No X@E2, hypothetical Q | ✗ (P) | New | the positive form honours the later No in a dry run too |

Not tested, on purpose: a later No does not retract a task a rule already created, because nothing wakes a rule when a
record contradicts one of its clauses (that is true of every rule today). Supersession is applied when a rule is
considered.

Not tested, on purpose: a hypothetical record that contradicts the `A` clause of the rule it wakes. A hypothetical record
wakes a rule only through its own due_tos, so it contradicts a clause of that rule only if the rule asks for both (for
example Yes N and No active X), which no rule does. Task 4 therefore adds no hypothetical handling for the active form;
the hypothetical Yes check that already exists for `(no (clinical_finding X))` is kept as it is.

### Live evaluation (the single definition of "most recent wins")

| ID | Scenario | Expected | Status | What it pins |
|---|---|---|---|---|
| V1 | `s_expression_evidence.evaluateMultiple` of `(no (active_condition X))` for the records of M4, M5, M30, M30b, M36, M36b, M40, M41 | the same ✓/✗ as column A of those rows | New | rules read the clause through this evaluation, so it must agree with the matrix |
| V2 | `s_expression_evidence.evaluateMultiple` of `(active_condition X)` for the records of P1 to P12 (P13 is the Decide edge) | the same ✓/✗ as column P of those rows | New | the positive clause is read through the same evaluation |
| X1 | every scenario of the M and P tables, A and P evaluated together | never both ✓ | New | the two polarities are exact complements at the pair level (the tie rule); a violation means a builder disagrees with the other |

### Tagging, language, seed

| ID | Scenario | Expected | Status |
|---|---|---|---|
| T1 | insert No X | tagged to **both** the `(no (clinical_finding X))` and the `(no (history (clinical_finding X)))` due_tos (the second from the expansion of `(no (active_condition X))`) | New |
| T2 | insert No N (rule on X) | tagged to neither | New |
| T2b | insert No B (rule on X, B an ancestor of X) | tagged to X's due_tos (both forms), as a No on X would be | New |
| T3 | insert Yes X | no No due_to tagged; and a No X never satisfies a positive `(active_condition X)` or `(clinical_finding X)` clause | New |
| T4 | qualified clause `(no X (qualifier Q))`: a bare No X; No X with Q; No X with Q and R; No X with R only | tagged for the first two, not the last two (the No record's qualifiers must all be among the clause's, so an extra R excludes it; corrected from "first three" while writing the test, the clause would need to list Q and R for the third) | New |
| T5 | bare clause `(no X)`: a bare No X; No X with Q | tagged for the first only: a bare No means there is no X of any kind, so it also satisfies every qualified clause, while "no X with Q" leaves open that there is still X without Q (T4 and T5 are the two directions of one rule: the No record's qualifiers and attributes must all be among the clause's) | New |
| T6 | 30 No findings in one `insertManyNegative` | one SQL statement | New |
| T7 | insert the brief-history No (status attribute, Self-reported) of X | tagged to the status-attribute No due_to of the expansion, **not** to `(no (clinical_finding X))` | New |
| L1 | parse `(no (active_condition X))` | an `active_condition` node with `negative: true`; `(active_condition X)` has `negative: false`; `inverseSExpression` returns the identical string for both | New |
| L2 | `conditionAsOr` of the negative node | an `or` of the No disjuncts, each a finding with `existence: 'No'` and `history: true`; of the positive node, unchanged | New |
| L3 | `dueToInsert` of `(no (active_condition X))` | two `no_finding` inserts, both `history: true`, `is_somehow_qualified: false`, `always_applies_if_present: false` inside `(and Q <it>)` | New |
| L4 | `dueToInsert` of `(no (clinical_finding X))` | one `no_finding` insert with `history: false` | New |
| L5 | parse `(no (active_condition X possible))` | a parse error | New |
| L6 | `allPositiveEvidenceToLookFor` over `(and Q (no (active_condition X)))` | does not contain the negative node (it is not positive evidence) | New |
| S1 | seed | every due_to whose `s_expression like '(no %'` is in `due_to_no_findings` and not in `due_to_findings`; none else is in `due_to_no_findings`; no `due_to_findings` row has value No | New |

**Written first, against the current branch (must pass before any production code):** every *Char* cell, every *Exists*
cell. Everything marked *New* must fail for the expected reason (parse error, not
tagged, rule fires when it should not), not a typo.

## Review Focus

1. A qualified `(no X (qualifier Q))` clause is satisfied by a bare No X and by a No whose qualifiers are all among the clause's (a No X with Q, or Q and R), and not by a No with a qualifier the clause lacks; the bare `(no X)` clause is satisfied only by a bare No X (44 of the 186 distinct `(no …)` clauses are qualified). The direction is the reverse of the Yes side. Pinned in Task 3 by T4 and T5.
2. A Yes (or diagnosis) arriving after a tagged No must set the No aside (a tag cannot be undone), and a No arriving after a Yes must supersede it: the most recent answer wins. Pinned in Task 4 by M4, M5, M6, M6b, M7, M8b, M13b, M14, M15, M30 to M31b, M34/M34b, V1, W3, W3b, D2, D2b.
3. A No that was altered or entered in error must stop counting, although its tags stay in the table. This is the normal path when a nurse flips an answer on the warning-signs page, and the evidence query does not currently check validity. Pinned by M7b, M7c, M10, M10b, M10c and fixed in Task 4 step 4.
4. A big none-of-the-above batch (dozens of No findings) must still be one statement. Pinned in Task 3.
5. `always_applies_if_present` for a No due_to now follows a Yes finding (`!is_somehow_qualified`) instead of being forced false: a lone `(no X)` rule has `certainly_applies`. Pinned in Task 4.
6. Hierarchy reasoning: a Yes to a descendant sets the active rule aside when it is newer than the No (M14, M15, M13b), and a later No on X supersedes it (M13, M16); a No to an **ancestor** is a No on X (M22, M22b, M24, M25), a No to a descendant is not (M20, M21, M23); a No recorded on a very general concept (e.g. a top-level disease concept) would satisfy every clause beneath it, so the none-of-the-above and brief-history pages must keep recording No on specific concepts. Known edge: M25b.
6b. How far back a No counts is the distinction between the two forms: an earlier-encounter No satisfies `(no (active_condition X))` and not `(no (clinical_finding X))` (M2).
6c. Positive-side supersession (Task 4b): a later valid No covering X clears `(active_condition X)` (P2, P4, P5, P5b, P9 to P12, WP2, DP1); a tie, an invalid No and a No on a narrower concept do not (P4b, P6, P7); `(history …)` and `(clinical_finding X)` are untouched (P14, P15); A and P are never both ✓ (X1). It changes when 143 existing clauses fire, so every existing test that moves is reported to Will, not edited. Known edge P13.
6d. Cost: the live check adds one evaluation per active clause (either polarity) per rule woken by new records; check the wider suites' run time in Task 4b.
7. A negative `active_condition` must never be read as a positive one: the sites that read the node without expanding it (positive evidence collection, `shared/rules.ts`, concept collection) are audited in Task 1 and pinned by L6, and the compiled rule files and `test/shared/compiled_s_expressions.test.ts` (which walks `allEvidenceToLookFor` / `allPositiveEvidenceToLookFor`) keep passing.

---

### Task 0: Tests first, reviewed by Will before any code

**Files:**
- Create: `test/models/rules_no_active_condition.test.ts`
- Modify: `test/shared/s_expression.test.ts`, `test/shared/rules.test.ts`, `test/models/patient_findings_insert.test.ts`, `test/models/rules_negative_evidence.test.ts` (additions only)

- [ ] **Step 1:** Write every test of "Planned test cases" (and the failing ones named in Tasks 1 to 4b), without touching production code. Each test's name starts with its table ID, e.g. `M4: an earlier Yes X is cleared by a later No X (A and C both fire)`. The matrix (M, P, X1, V, W, WP, D, DP) goes in `test/models/rules_no_active_condition.test.ts`; T in `patient_findings_insert.test.ts`; L in `test/shared/s_expression.test.ts` and `rules.test.ts`; S1 in `test/models/due_to_no_findings.test.ts`. Rows with two outcomes (A and C) are one test per rule.
- [ ] **Step 1b:** Before writing M40 to M42 and T7, inspect (read-only, local dev DB and `brief_history.tsx`) how a brief-history answer is stored, and whether today's tagging matches it (see "The brief-history shape of the answers"). Report the finding to Will with the test list, including the exact s-expression of the status-attribute No disjunct that matches what brief history records.
- [ ] **Step 1c:** Search the existing tests (`rules_negative_evidence.test.ts` and the rest of `test/`) for assertions that a No on a broader concept does **not** satisfy a `(no X)` clause, or that a bare No does **not** satisfy a qualified `(no X (qualifier Q))` clause; these will move under the "a No covers its descendants" and "a bare No covers every qualified X" rules. Report each to Will with the test list; do not edit them. Also list the live callers of a qualified No clause, if any (`baseQuery` requires the qualifier on the record, the Yes direction; after the rework rules read No evidence from tags, so none is expected).
- [ ] **Step 2:** Run the characterization tests on the current branch: they must pass. The tests of new behaviour must fail for the reason expected (parse error, not tagged, ...), not for a typo.
- [ ] **Step 3: STOP.** Give Will the numbered test list (name plus the one-line scenario) and wait for approval, then for any changes, before starting Task 1.

---

### Task 1: `negative` on `active_condition`

**Files:**
- Modify: `shared/s_expression_schemas.ts` (the `active_condition` Lang type and schema; the `no_finding` args), `shared/s_expression_inverse.ts`, `shared/s_expression_condition_as_or.ts`, `db/models/s_expression_evidence.ts` (the three `active_condition` cases), and every construction site of an `active_condition` node that `deno task check` flags
- Audit (change only if they read the node without expanding it): `shared/rules.ts:134` (`subject.atom === 'condition'`), `shared/s_expression_concepts.ts:24`, `db/models/s_expression_snomed_concepts.ts:85`, `db/models/rules.ts:444`
- Test: L1, L2, L5, L6 in `test/shared/s_expression.test.ts`; `test/shared/compiled_s_expressions.test.ts`

**Interfaces:**
- Produces: `Lang['condition']` = `{ atom: 'condition'; snomed_concept: Lang['snomed_concept']; possible: boolean; negative: boolean }`.
- Produces: `(no (active_condition X))` parses to it with `negative: true`; `(no (active_condition X possible))` is a parse error; `(active_condition X [possible])` has `negative: false`. `inverseSExpression` prints `negative: true` as `(no (active_condition <snomed_concept>))`.
- Produces: `conditionAsOr(node)` for `negative: true` returns `(or (no (history (clinical_finding X))) <status-attribute No of X, history>)`, the inverse compound expression of the positive one: each disjunct is a finding with `existence: 'No'` and `history: true`. The status disjunct's exact text is whatever Task 0 step 1b found brief history records. For `negative: false` it is unchanged.

- [ ] **Step 1: Run** Task 0's language tests and `deno task test ./test/shared/compiled_s_expressions.test.ts` — expected: language tests FAIL.
- [ ] **Step 2: Implement** the schema and printing: `no_finding`'s `args` accepts a `positive_finding` or an `active_condition`; for the latter the transform returns the `active_condition` with `negative: true` (and rejects `possible`), so `(no (clinical_finding X))` is unchanged. Add the required `negative` to the Lang type, the schema (`false` for the positive form) and every construction site the type check lists. Update the `no_finding` return type so it stays honest (it is currently `ZodType<Lang['finding']>`).
- [ ] **Step 3: Implement** the negative branch of `conditionAsOr`, and put a doc comment on the `active_condition` Lang type (and one line at the top of `conditionAsOr`) stating the three levels of history: this encounter (no marker), **ever** (`(history …)`, not cleared by later answers), **active** (the most recent answer is positive; `negative: true` is "the most recent answer is a No"), and that supersession is applied by the live evaluation, not by this expansion. `history` stays a boolean.
- [ ] **Step 4: Audit** each site named under Files: those that expand through `conditionAsOr` (`shared/rules.ts:90`, `rules.ts:445`, `s_expression_snomed_concepts.ts:85`) need no change; the three cases in `s_expression_evidence.ts` must not treat a negative node as positive evidence (`allPositiveEvidenceToLookFor` excludes it, as it excludes `(no X)` findings: check and follow the existing behaviour for `existence: 'No'`); say in the report which sites you read and what you decided for each.
- [ ] **Step 5: Run** the language tests and `compiled_s_expressions.test.ts` — expected: PASS (no lisp file uses the form yet).

---

### Task 2: Table, seed and `no_finding` due_to inserts

**Files:**
- Modify: `db/migrations/20260319233002_rules.ts` (add table + index after `due_to_findings`, and drop it in `down`)
- Modify: `shared/rules.ts` (`DueToInsert`, `dueToInsert`)
- Modify: `db/seed/defs/31_rules.ts` (table list, filter, insert, qualifier rows)
- Test: `test/shared/rules.test.ts`, `test/models/due_to_no_findings.test.ts` (create)

**Interfaces:**
- Consumes: the negative `active_condition` and its expansion from Task 1 (no case of its own in `dueToInsert`: it reaches the `or` case and then the finding case).
- Produces: `DueToInsert` member `{ type: 'no_finding'; s_expression: string; root_snomed_concept: null | Lang['snomed_concept']; specific_snomed_concept: Lang['snomed_concept']; is_somehow_qualified: boolean; always_applies_if_present: boolean; history: boolean }` (`history` from the finding node, so the No disjuncts of a negative `active_condition` read evidence from earlier encounters)
- Produces: table `due_to_no_findings (id uuid pk → due_to.id, root_snomed_concept_id bigint null, specific_snomed_concept_id bigint not null, is_somehow_qualified boolean not null)` and a `DB['due_to_no_findings']` type in `db.d.ts` (after Will's codegen).

- [ ] **Step 1: Run** Task 0's `dueToInsert` tests (L3, L4, plus: a bare `(no Pregnancy)` gives `type: 'no_finding'`, qualified gives `is_somehow_qualified: true`) — expected: FAIL.
- [ ] **Step 2: Implement `dueToInsert`** in `shared/rules.ts`: add the `no_finding` member; in `case 'finding'`, after the finding-site branch, return one `no_finding` insert when `existence === 'No'` (same flags as the existing `finding` return). A No with no `specific_snomed_concept` must hit the existing assertion with a clear message; check `existence !== 'No'` in the finding-site branch so it cannot swallow it.
- [ ] **Step 3: Run** `deno task test ./test/shared/rules.test.ts` — expected: PASS.
- [ ] **Step 4: Migration.** `createPointerTable(db, 'due_to_no_findings', { references: 'due_to', primary_key_type: 'uuid' }, ...)` mirroring `due_to_findings` without `value_snomed_concept_id`, index `due_to_no_findings_specific_snomed_concept_id_idx`, dropped in `down` before `due_to`.
- [ ] **Step 5: Seed.** In `31_rules.ts` add `'due_to_no_findings'` to the `define([...])` list, derive `due_to_no_findings` from `due_to_entries` (type guard `insert.type === 'no_finding'`), insert with `onConflict(id)` updating root/specific/is_somehow_qualified; extend the `due_to_qualifier_rows` `flatMap` to cover no-finding entries.
- [ ] **Step 6: Write the failing DB test `test/models/due_to_no_findings.test.ts`:** every `due_to` whose `s_expression like '(no %'` has a `due_to_no_findings` row and no `due_to_findings` row; `due_to_no_findings` has none whose `s_expression` does not start with `(no `; no `due_to_findings.value_snomed_concept_id = NO_QUALIFIER.id` row exists; a qualified clause has `is_somehow_qualified = true` and a `due_to_qualifiers` row; a `(no (active_condition X))` clause (added by Task 5, so this assertion is skipped until then, or uses an inserted rule fixture) yields due_tos with `history = true` and a `due_to_no_findings` row for X.
- [ ] **Step 7: STOP and ask Will** to run `deno task local db:rebuild` then `deno task db:codegen` (fish). Do not proceed until `db.d.ts` has `DueToNoFindings`.
- [ ] **Step 8: Run** `deno task test ./test/models/due_to_no_findings.test.ts` and `deno task check | tail` — expected: PASS; leftover errors in `db/models/rules.ts` (it still reads No rows from `due_to_findings`) are Task 4's.

---

### Task 3: Tag No records in `insertManyNegative`

**Files:**
- Modify: `db/models/due_to.ts` (`DueToMatchType`, `matchingQuery`, `NO_FINDING_MATCH_TYPES`)
- Modify: `db/models/patient_findings.ts` (`InsertNegativeInput`, `insertManyNegative`, its comment, `insertMany`)
- Modify: `routes/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/none_of_the_above_findings.ts`, `.../triage/warning_signs.tsx` (pass `patient_age_determination`)
- Test: `test/models/patient_findings_insert.test.ts`

**Interfaces:**
- Consumes: `due_to_no_findings` from Task 2.
- Produces: `DueToMatchType` gains `'no_finding'`; `export const NO_FINDING_MATCH_TYPES: readonly DueToMatchType[] = ['no_finding']`; `InsertNegativeInput` gains required `patient_age_determination: AgeDetermination`; `ALL_DUE_TO_MATCH_TYPES` includes `'no_finding'`.

- [ ] **Step 1: Run** Task 0's tagging tests — replacing `inserts negative findings, existence No tagging nothing` and `writes a statement with no due_to matching…` — covering: a No Pregnancy tags the `(no Pregnancy)` due_to; a No tags nothing when no rule asks; qualifier containment in the No direction (Review Focus 1, T4, T5); a positive finding never satisfies a No due_to; T1 to T7 (T6 is the 30-finding batch); a batch of 30 No findings is one statement via `recordingDb()` (Review Focus 4); every `insertManyNegative` call passes `patient_age_determination: 'adult'` — expected: FAIL.
- [ ] **Step 2: Implement the `no_finding` branch in `matchingQuery`.** A CTE `due_to_no_candidates` (`inserting_records` where `value_snomed_concept_id = NO_QUALIFIER.id`), keeping `due_to_candidates` as it is. A `by_no_findings_query` unioned with the others: `due_to_no_findings` ⨝ `due_to` ⨝ `due_to_no_candidates` where the candidate's `specific_snomed_concept_id` **equals the due_to's or is an ancestor of it** (join `snomed_concept_active_descendants_realized` with `ancestor_id` = the candidate's concept and `descendant_id` = the due_to's; the reverse direction of the Yes branch's join, so a No on a narrower concept never matches) and equal `root_snomed_concept_id`, age filter, same selected columns, `type` `'no_finding'`, `.$if(left_out('no_finding'), …false)`. **Qualifiers and attributes run the opposite way from the Yes branch:** a Yes record must carry every qualifier/attribute the due_to has (due_to ⊆ record); a No record must carry **only** qualifiers/attributes the due_to has (record ⊆ due_to), so a bare No satisfies a qualified clause and a qualified No does not satisfy a bare one. Write it as a `NOT EXISTS` over the record's qualifier/attribute rows not matched in `due_to_qualifiers`; reuse the existing per-qualifier match (including how it treats qualifier descendants) rather than a second definition, but the containment itself is a new, separate condition and is not shared with the `finding` branch. The brief-history No (status attribute, Self-reported) must tag the status-attribute No due_to and not `(no (clinical_finding X))` (T7); use the Task 0 step 1b report for the exact shapes.
- [ ] **Step 3: Implement tagging in `insertManyNegative`:** add `patient_age_determination` to the input, wrap `insertSansDueTo(...)` with `withTaggingOfInsertedRecords(query, { patient_age_determination, match_types: NO_FINDING_MATCH_TYPES })`, rewrite its doc comment (it says no matching), and make sure `insertMany` passes it through.
- [ ] **Step 4: Update the two routes** to pass `patient_age_determination` from `ctx.state` (already `assertOr400`'d in `none_of_the_above_findings.ts`; add the same in `warning_signs.tsx` if it is not narrowed).
- [ ] **Step 5: Run** `deno task test ./test/models/patient_findings_insert.test.ts` and `deno task check | tail` — expected: PASS.

---

### Task 4: Live supersession and the `rules.ts` rework

**Files:**
- Modify: `db/models/s_expression.ts` (the `active_condition` case near line 619, `baseQuery`, the context type)
- Modify: `db/models/rules.ts`
- Test: `test/models/rules_negative_evidence.test.ts`, `test/models/rules_no_active_condition.test.ts`

**Interfaces:**
- Consumes: tagged No records in `patient_record_satisfying_due_tos` (Task 3); the negative `conditionAsOr` (Task 1).
- Produces: `withNegativeEvidence` replaced by `withoutSupersededEvidence<Rule extends { id: string; description: string; evidence: Evidence }>(trx, patient: { patient_id: string; patient_encounter_id: string }, rules_with_evidence: Rule[], hypothetical_s_expressions?: Set<string>): Promise<Rule[]>`. It returns each rule with the evidence rows removed whose `s_expression` belongs to a checked clause of that rule that no longer holds. In this task the checked clauses are the `(no …)` ones (finding and negative `active_condition`); Task 4b adds the positive `active_condition` clauses to the same helper.
- Produces (in `s_expression.ts`): the `active_condition` entry of `EXPRESSION_BUILDERS` split into raw `signs` and raw `nos` builders (non-recursive) and the negative wrapper; Task 4b adds the positive wrapper.

- [ ] **Step 1: Run** the whole `deno task test ./test/models/rules_negative_evidence.test.ts ./test/models/rules_no_active_condition.test.ts` (Task 0's tests) — record what passes and fails before the change. Also add Review Focus 5's test: a rule that is a lone `(no X)` (or an `or` of simple findings including one) has `certainly_applies === true` once the No is recorded; find such a rule over `ALL_RULES` and hard-code its description, or drop the test and Review Focus 5 and say so.
- [ ] **Step 2: Split the builder and implement the negative supersession** in the `active_condition` entry of `EXPRESSION_BUILDERS` in `s_expression.ts` (around line 618; it already is a builder of its own and borrows its sub-expressions from `conditionAsOr`). First extract what the entry does today into a raw `signs` function (`baseQuery(history: true)` where `id in` the `or` of `buildExpression` over `conditionAsOr({ ...node, negative: false })`), with **no behaviour change** (the existing positive tests still pass at this point, because the entry still returns `signs` for `negative: false`), and a raw `nos` function over `conditionAsOr({ ...node, negative: true })` (history, valid; see the `baseQuery` change in the next step for the concept match). They never call `buildExpression` on an `active_condition`, so neither wrapper can recurse. Then for `negative: true` return `nos` excluding those for which a sign exists, wrapping the raw `signs` expression rather than writing a second query: `NOT EXISTS (select from patient_records_aggregated as sign where sign.id in (signs) and sign.created_at >= patient_records_aggregated.created_at)`. About ten lines; the time comparison is outside the sub-expression, on the aliased `sign` row, so no timestamp is passed through the builders and the subquery stays uncorrelated. A tie keeps the sign (`>=`, M6b). Any disjunct later added to the positive expansion supersedes a No automatically.
- [ ] **Step 2b: Widen the No match in `baseQuery`** (`s_expression.ts`, the `specific_snomed_concept` condition). Today it is `exact_match OR (existence = 'Yes' AND the record's concept is a descendant of the asked concept)`, with a comment that a No on a descendant must not read as a No on the parent. Add a third arm: `OR (existence = 'No' AND the asked concept is a descendant of the record's concept)` (`snomed_concept_active_descendants_realized` with `ancestor_id` = the record's `specific_snomed_concept_id`, `descendant_id` = the asked concept), and update the comment. This is the live counterpart of the Task 3 tagging match; it also changes every other live `(no X)` evaluation, so run `deno task test ./test/models` and report any test that moves.
- [ ] **Step 3: Implement `getApplicableBasedOnNewRecords` and the clause check in `rules.ts`:** take all `records` ids (Yes and No) as `patient_record_ids`; return `'Skipped: no records'` when `records` is empty (nothing outside this file matches the old string); drop the `due_tos_awaiting_a_no` branch and the two-way `Promise.all`. Per `(no …)` clause of a rule, the clause's evidence is dropped when it no longer holds: for a `finding` clause when `asYes(node)` is satisfied (`s_expression_evidence.evaluateMultiple`, as today, with a hypothetical record still contradicting when `hypothetical_s_expressions` contains the Yes finding s-expression); for a negative `active_condition` clause when its own live evaluation (Step 2) is unsatisfied. One helper builds `{ clause_s_expression, node_to_evaluate, drop_when }` per clause (`drop_when` is `'satisfied'` for the `asYes` check of a finding clause and `'unsatisfied'` for an `active_condition` clause, so Task 4b adds the positive clauses without a new shape); one step evaluates them; one step filters evidence. Delete `dueToIdsAskingForNo`, the No half of `evaluateNoClauses`, `noRecordsByClause`, `withoutClausesContradictedByAYes`, and the `NO_QUALIFIER` import if unused; keep `noClausesOfRule` (extended to also collect negative `active_condition` nodes; Task 4b renames it if it then collects positive ones too) and `asYes`. Rewrite the comment above it: the "deliberately not tagged" comment is now false. Update both call sites. `evaluateEvidence` already handles `active_condition` through its expansion.
- [ ] **Step 4: Check the evidence window and validity.** `rules.baseQuery` reads evidence rows with `history = true OR this encounter`; confirm with M2 and M11 that a tagged earlier-encounter No reaches the `history: true` due_tos of `(no (active_condition X))` and not the `history: false` due_to of `(no (clinical_finding X))`. **Validity:** the evidence subquery in `rules.baseQuery` joins `patient_records_aggregated`, which holds every record and has no validity column; only the *triggering* records are checked against `patient_records_still_valid`. A tag is written once and never removed, so a No that was later altered or entered in error (M7b, M7c, M10, M10b) would still be evidence, and so would an invalidated Yes (M10c). Add `innerJoin('patient_records_still_valid', ...)` to that evidence subquery, and run the wider suites to see what else moves; report any existing test that changes, do not edit it. (Before tagging, No evidence was looked up live and was already validity-aware, which is why the existing tests pass today.)
- [ ] **Step 5: Run** the two test files again — expected: ALL PASS except the rows that belong to Task 4b (the *New* rows among P, X1, V2, WP2, DP1), which still fail for the expected reason (the positive form still ignores a later No); the existing `rules_negative_evidence` tests unedited.
- [ ] **Step 6: Run the wider suites** `deno task test ./test/models` and `deno task test ./test/shared` — expected: PASS. Investigate, do not weaken, any failure involving `certainly_applies`.

---

### Task 4b: Positive-side supersession, `(active_condition X)` honours a later No

The positive form currently returns the raw `signs` (Task 4 step 2 left it unchanged on purpose), so a later No does not
clear it. This task makes the most recent answer win there too. It changes when 143 existing positive clauses fire, so it
is its own task and its own diff.

**Files:**
- Modify: `db/models/s_expression.ts` (the `active_condition` entry: the positive wrapper), `db/models/rules.ts` (the clause helper)
- Test: `test/models/rules_no_active_condition.test.ts` (the P, X1, V2, WP, DP rows), `test/models/rules_negative_evidence.test.ts`

**Interfaces:**
- Consumes: raw `signs` and `nos` builders and the widened No match from Task 4; `withoutSupersededEvidence` from Task 4.
- Produces: for `negative: false` the `active_condition` builder returns `signs` excluding those for which `NOT EXISTS` a `nos` row (aliased `no_record`) has `created_at >` the sign's. The comparison is the exact complement of Task 4's (`>=` there, `>` here), so a tie keeps the sign and A and P are never both satisfied.

- [ ] **Step 1: Run** the P, X1, V2, WP, DP rows — record which pass (the *Char* ones, P14 and P15 must) and which fail for the expected reason (P2, P4, P5, P5b, P9 to P12, WP2, DP1, X1 fire because the positive form ignores the later No).
- [ ] **Step 2: Implement the positive wrapper** in the `active_condition` entry: `signs` with `.where((eb) => eb.not(eb.exists(trx.selectFrom('patient_records_aggregated as no_record').select('no_record.id').where('no_record.id', 'in', nos).whereRef('no_record.created_at', '>', 'patient_records_aggregated.created_at'))))`. Same shape as the negative wrapper, one comparison operator apart; if the two are written as one small helper taking the operator, prefer that to two copies. `(history …)` and `(clinical_finding X)` are not touched (P14, P15).
- [ ] **Step 3: Extend the clause check in `rules.ts`** so the helper from Task 4 also covers positive `active_condition` clauses (`drop_when: 'unsatisfied'`, evaluated live): a tagged Yes older than a No is dropped as stale evidence (WP2). The evidence rows of such a clause are those of its expansion's due_to s-expressions (the same mapping the No clauses already use). A dry run keeps working the same way (DP1).
- [ ] **Step 4: Run** `deno task test ./test/models/rules_no_active_condition.test.ts ./test/models/rules_negative_evidence.test.ts` — expected: ALL PASS (P13 as the Decide edge Will chose), including X1 over every scenario.
- [ ] **Step 5: Run the wider suites** `deno task test ./test/models` and `deno task test ./test/shared` and compare run time with the baseline from Task 4 step 6 (Review Focus 6d). **Every existing test that now fails or changes is a behaviour change of the positive form, so list it for Will with the records it uses; do not edit or weaken it.** Also run `grep -rn "active_condition" s_expression/rules | wc -l` and report the number of rule files using it, so Will knows the reach.
- [ ] **Step 6:** Tell Will which positive clauses could now fire differently in practice: a positive `(active_condition X)` clause is affected only for a patient with a No covering X newer than the sign, which today means a No recorded through the brief-history page or the warning-signs/none-of-the-above pages after a Yes. State that.

---

### Task 5: Convert the carry-over negatives in the rule files (list reviewed by Will first)

Criterion: a `(no (clinical_finding X))` becomes `(no (active (condition X)))` when X is something we expect to **carry
over** between encounters (diabetes, HIV, osteoporosis, ...), and stays `clinical_finding` when the nurse should check
it in **this** encounter even if it was answered No before (acute symptoms and signs, today's dipstick, ...).
The same file's `check_for` keeps the plain `(clinical_finding X)` so the nurse can still record the No.

**Decided (Will, after a review of the 2026 pages as transcribed in each `*-flowchart.md`):** standing states that are
not diseases **stay `clinical_finding`**: Use of steroids and Intravenous drug user (page 78), Urinary catheter in situ
(page 69), Bed-ridden and Dependence on wheelchair (page 90), plus Pregnancy, Maternal breastfeeding, Sexually active and
New medication commenced. Likewise every symptom, sign, exam finding, dipstick result and exposure (including the page 90
Q4 leg signs, Hearing loss and tinnitus on page 46, Recurrent abscess on page 42). No clause needs `(no (history (condition X)))`:
as pinned by the H rows it means "a valid No was recorded in some encounter", which stays true after a later Yes and
after a Yes that was then resolved, so it cannot express "never had X"; the guideline's "previous X" criteria are all
positive except "previous cancer or back surgery" (page 78), and the permanent "History of …" concepts make the
`active` form right for that.

**The reviewed list (12 clauses, the `Known present` qualifier is dropped by the conversion):**

| file:line | concept | guideline wording |
|---|---|---|
| `19-assess-and-manage-glucose` 48, 81 | Diabetes mellitus (was qualified `Known present`) | "known diabetes" |
| `21-seizures-fits-cont-2` 156 | Epilepsy (was qualified `Known present`) | "known with epilepsy" |
| `24-chest-pain` 114 | Stable angina (was qualified `Known present`) | "known with stable angina" |
| `130-hiv-routine-care-cont-5` 59 | Tuberculosis (was qualified `Known present`) | "known with TB" |
| `69-urinary-symptoms` 134, 136 | Diabetes mellitus, Disorder of urinary system | "catheter, diabetes or urinary tract problem" |
| `78-back-pain` 221, 222, 223, 225, 227 | History of malignant neoplasm, History of spinal surgery, Osteoporosis, Human immunodeficiency virus infection, Deformity of spine | "previous cancer or back surgery, osteoporosis, oral steroid use, HIV, IV drug use or deformity" |

Line numbers are as of 2026-12-11; re-grep before editing. Each line is a `(no (clinical_finding X …))` that becomes
`(no (active (condition X)))`. The unqualified Nos are evaluated live and, with the brief-history status-attribute No
now accepted (M40/M41), also pick up the answer the nurse already gave on the brief history page.

**Files:**
- Modify: `s_expression/rules/apc-adult/*.lisp` (the reviewed list), regenerated `s_expression/tasks.ts`, `system_priority_evaluations.ts`, `system_diagnosis_rules.ts`
- Test: `test/shared/compiled_s_expressions.test.ts`, `test/models/rules.test.ts`

- [ ] **Step 1: Confirm the list above** by re-grepping the line numbers. For each of its concepts, also list the same file's **positive** clauses for the same concept (e.g. page 130 line 58 `(clinical_finding HIV)`, the positive `Known present` diabetes on pages 19 and 90, TB on 130, epilepsy on 21, angina on 24), because a `(no (active (condition X)))` is set aside by an active X and a mixed pair of clauses can disagree. These positives are Task 6's, so decide per row whether they convert in this task or the next, and do not leave a file with only one half converted.
- [ ] **Step 2: STOP.** Show Will the final table with the paired positives; wait for the go-ahead.
- [ ] **Step 3:** Edit the approved lines with Edit; add `;;` comments only where the clinical rationale is not obvious from the page.
- [ ] **Step 4: STOP and ask Will** to run `deno task rules:rebuild` (recompiles the three compiled files and reseeds `31_rules`).
- [ ] **Step 5: Run** `deno task test ./test/shared/compiled_s_expressions.test.ts ./test/models/rules.test.ts ./test/models/due_to_negative.test.ts` (add an assertion that a `(no (active (condition X)))` clause yields negative due_tos with `history = 'ever'`) — expected: PASS.

---

### Task 6: Replace the positive `Known present` clauses with `(active_condition X)` (separate, after Task 5)

The positive half of the second qualifier vocabulary Will does not want: 61 clauses of the form
`(clinical_finding X (qualifier (snomed_concept "Known present" "qualifier value")))` in `s_expression/rules/apc-adult/*.lisp`
(`grep -rn "Known present" s_expression/rules`).

**Files:**
- Modify: `s_expression/rules/apc-adult/*.lisp` (the reviewed list), regenerated compiled files
- Test: `test/shared/compiled_s_expressions.test.ts`, `test/models/rules.test.ts`, plus one added rule-level test per converted *kind* of clause (due_to in a task, in a priority evaluation, in a diagnosis rule)

- [ ] **Step 1: Classify every one of the 61** by where it sits: inside a `check_for` (the nurse's question: stays `(clinical_finding X)`, the qualifier dropped only if the question reads naturally without it), inside a `due_to` (becomes `(active_condition X)`), or in a `to_be_done`/other position (list it). Give Will the table `file:line | position | current | proposed | behaviour change`. The behaviour change column is the point: a `due_to` that used to require a `Known present` finding recorded **this encounter** now also fires from a history Yes finding, a status-attribute Yes, or a probable/definite diagnosis in any encounter, and no longer fires from `Known present` alone unless X itself is recorded Yes.
- [ ] **Step 2: STOP.** Wait for Will's decisions on the table (per row or per group).
- [ ] **Step 3:** Edit the approved lines. Where a `due_to` is converted, confirm the same file's `check_for` (or the common symptom / warning sign list) still lets the nurse record X, otherwise the rule can never fire from a fresh encounter.
- [ ] **Step 4: STOP and ask Will** to run `deno task rules:rebuild`.
- [ ] **Step 5: Run** `deno task test ./test/shared/compiled_s_expressions.test.ts ./test/models/rules.test.ts` and the rule-level tests added in this task — expected: PASS. Then run `deno task test ./test/models` — expected: PASS; investigate, do not weaken, any failing test that mentions a converted rule.
- [ ] **Step 6:** If, after conversion, `Known present` is used nowhere in `s_expression/rules` (`grep` returns nothing), report that to Will and **ask** whether to remove its remaining definitions (e.g. `shared/finding_site_signs_modifiers.ts`, the briefing doc line); do not remove them unasked.

---

### Task 7: Format, type-check, final check

- [ ] **Step 1:** `deno fmt` on the touched files, then `deno task check | tail -30` — expected: no errors.
- [ ] **Step 2:** `git diff --stat`; confirm `db.d.ts` changes only by Will's codegen (it already carried unrelated `pg_stat_statements` changes before this work).
- [ ] **Step 3:** Report to Will: the positive-side supersession and which existing tests moved because of it (Task 4b), the `always_applies_if_present` change (Review Focus 5), the SNOMED-implied-attribute arm now applying to No clauses, which rules were converted in Tasks 5 and 6, and that nothing was committed.
