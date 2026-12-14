# Hypothetical due_to matching

> **Superseded** by `docs/superpowers/plans/2026-12-12-due-to-tagging-from-live-evaluation.md` (2026-12-12). Kept for its test tables and the reasoning behind them.

## Intent

`due_to.forHypotheticalPositiveFinding` (db/models/due_to.ts) answers: which due_tos would this
positive finding satisfy, for any patient of the given age determination? It reads only the due_to
tables and SNOMED, with no patient records and no `DueToInputCtes` contract from patient_due_to.ts.
A hypothetical finding is always this encounter's, so a match carries no history.

## Goals

- One SQL query over the due_to tables. The finding goes in as literal rows.
- Honour qualifiers, attributes and `excluding` exactly.
- Return `{ due_to_id, s_expression }[]`.

## Non-goals

- Patient records, measurements, diagnoses, negative findings.
- Changing callers (rules_dry_run.ts, rules.ts). They keep using patient_due_to.ts for now.

## Anti-goals

- Parsing due_to s_expressions at match time.
- A due_to table that is only an approximate index of its s_expression.

## Match semantics

A due_to matches when it is positive (`negative = false`), its `age_determinations` contain the
given one, and one of the following holds. The due_to's history is ignored: a this-encounter
finding satisfies `this_encounter`, `active` and `ever` alike. "Descends" means "is, or is an
active descendant of", per `snomed_concept_active_descendants_realized`.

- **finding** (`due_to_findings`): the roots are equal, the finding's specific concept descends
  from the due_to's, and the due_to's value is null or the finding's value descends from it.
  If `is_somehow_qualified` is true:
  - every `due_to_qualifiers` row is met, either by one of the finding's qualifiers or attributes
    (the specific concept descends; the root is equal if the row has one; the value descends if
    the row has one), or by an active `snomed_relationship` on the finding's specific concept
    (type = the row's specific concept, destination descends from the row's value);
  - the exclusion, if any, is not met: it is met when the finding's root equals
    `excluding_root_snomed_concept_id` and its specific concept descends from
    `excluding_specific_snomed_concept_id`.
- **condition** (`due_to_conditions`): the finding's root is Clinical finding and its specific
  concept descends from the condition's.
- **finding_site** (`due_to_finding_sites`): the finding's root is Clinical finding and it has a
  Finding site, recorded as an attribute or defined by SNOMED, that descends from the due_to's value.
- **event_time_comparison** (`due_to_event_time_comparisons`): the finding meets the subject (equal
  root, or Clinical finding when the root is null; the specific concept descends). It also carries
  an event attribute whose concept descends from the due_to's event concept, and the event's
  datetime satisfies the comparator against `now() - duration`. In time-ago space, `>`/`>=` mean
  the datetime is before/at-or-before the cutoff, and `<`/`<=` mean after/at-or-after it.

## Schema and seed changes

- Rules migration (db/migrations/20250826174143_rules.ts, edited in place): two nullable columns on
  `due_to_findings`, `excluding_root_snomed_concept_id` and `excluding_specific_snomed_concept_id`,
  both referencing `snomed_concept`.
- 31_rules.ts fills them from the due_to's `excluding`. It asserts:
  - at most one exclusion per due_to, and that it is a plain finding with no qualifiers,
    attributes or value (today there are two: Wound excluding Bite - wound, and Traumatic injury
    excluding Burn);
  - no qualifier in a due_to has nested qualifiers.
  The tables then hold the whole predicate, and the "candidate index" comment is updated to say so.
- The one nested qualifier, at 151-heart-failure-routine-care.lisp:40, is already flattened to
  (qualifier Worsening).

## Approaches considered

- **A. One SQL query over the due_to tables (chosen).** It stores the exclusion as two columns on
  `due_to_findings`, which is enough because no due_to excludes more than one thing. One round trip
  and no parsing.
- **B. SQL candidates, then re-check in code against the parsed s_expression.** No schema change,
  but the logic is split and it takes two round trips.
- **Dropped: a `buildExpressionPredicate` per due_to.** That generates SQL for about 1569 due_tos
  per call.
- **Dropped: a separate `due_to_excluding` table.** Not needed while exclusions are single.

## Left to the builder

- How the finding's qualifiers and attributes go in as literals (a VALUES CTE or a union of
  `selectNoFrom`), resolved with `snomedConceptBase`.
- Tests in test/models/due_to.test.ts, against the seeded rules: plain match, descendant match,
  qualifier met / not met, SNOMED-defined Finding site, `excluding` (Bite - wound must not match
  Wound-excluding-Bite, while a plain Wound must), condition, event time comparison, age filter,
  and no history on the result.
- The migration change needs a DB rebuild before tests can run. That is left to the human dev, per
  CLAUDE.md.
