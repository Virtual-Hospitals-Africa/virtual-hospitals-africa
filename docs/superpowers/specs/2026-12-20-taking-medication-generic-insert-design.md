# Taking medication through the generic finding insert

## Intent

`insertTakingMedication` builds by hand what `insertSansDueTo` already writes for every finding:
the record, its attributes, measurements, events, the procedure and the `patient_findings` row.
Instead, the `(taking_medication ...)` node is turned into an ordinary prepared finding, the way
`diagnosisToEvaluation` turns a diagnosis into an evaluation, and the generic insert writes it.
Only `taken_for` is handled specially.

## Goals, non-goals, anti-goals

- Goal: one insert path for findings and self-reported medications.
- Goal: `taken_for` is resolved from a record id the page sends, or else by `buildExpression` on
  the `(condition ...)` node.
- Non-goal: changing the s-expression language (`Lang['attribute']` stays as it is).
- Non-goal: changing the read side (`takingMedicationsQuery`, `medicationSchedules`). The rows on
  disk stay the same shape, so it reads them as before.
- Anti-goal: changing what an ordinary finding writes, beyond the attribute ordering noted below.

## Approaches

1. **Teach the generic insert measurements and nested attributes (picked).** The internal
   attribute type `insertSansDueTo` takes gets an optional measurement value and its own
   attributes. The medication then maps fully onto attributes.
2. Split it: the generic insert writes the record, form and route, and medication-specific CTEs
   write the strengths and schedules. Rejected because about half of today's hand-built code stays.
3. Extend `Lang['attribute']` itself. Rejected because the parser, `inverseSExpression` and the
   query builders would all change.

## Design

**Generic insert** (`db/models/patient_findings.ts`)

- New internal `AttributeToInsert`: `root_snomed_concept`, `specific_snomed_concept`, `value`
  (a concept, an event, a measurement `{ value, units }`, or null), optional `attributes`
  (nested `AttributeToInsert`s), optional `id`. `Lang['attribute']` is assignable to it, so
  existing callers are untouched.
- `insertSansDueTo` walks attributes recursively. Each attribute qualifies its parent (the finding
  or the enclosing attribute). A measurement value becomes a `patient_measurements` row in the
  same statement, and an event value a `patient_events` row as now.
- Attribute records get increasing `created_at` in the order they are walked, so repeated
  attributes (strengths) read back in the order given. This applies to every finding's attributes.
- The prepared finding may carry `notes`, which `baseInsertMany` writes to `patient_records.notes`.
- Fixes from the WIP: an attribute's root is `attribute.root_snomed_concept` again, and the
  duplicated `inserting_findings` CTE goes.

**Mapping** (`db/models/patient_findings_taking_medication.ts`)

- `takingMedicationAsFinding(taking_medication)` returns the prepared finding, plus the ids it
  generated for the schedules:
  - root Taking medication, specific the medication's concept, value null, existence Yes, notes
  - form and route: `Attribute` records with a concept value
  - each strength: an `Attribute` record (Has strength) with a measurement
  - each schedule: a Dosage `Attribute` record with the dosage measurement (when given), whose own
    attributes are Frequency (the concept from `PRESCRIPTION_FREQUENCY_CONCEPTS`, or a measurement
    for `{ every }`), Duration (a measurement) and Date treatment started (an event at
    `T00:00:00Z`)
- This file imports only types from `patient_findings.ts`, so the two modules no longer import
  each other's values.

**Insert** (`patient_findings.insertTakingMedication`)

- Shaped like `insertOnePositive`: it takes the caller's procedure as it is (no separate
  `ensureForWorkflowStep`), runs `insertSansDueTo`, and adds the medication's own CTEs:
  `patient_medications` (id, `medication_id`), `patient_medication_schedules` (id, order), and,
  when `taken_for` resolved, the Due to relation record and its `patient_record_relations` row.
- Then `afterInsert`, as now.
- The standalone `insertTakingMedication` and `TakingMedicationToInsert` go.
- `insertMany` does not take medications, and asserts so, as a node or an s-expression. The
  brief history route ensures its procedure once, inserts the conditions with `insertMany`, then
  each medication with `insertTakingMedication`, so one taken for a condition answered on the page
  finds its record.

**taken_for**

- Resolved before the statement: `buildExpression(trx, { patient_id }, taken_for)`, narrowed to
  `taken_for_record_id` when one is given, most recent first, one row. When an id is given, that
  checks it is this patient's record and matches the condition. No match is a 400, as today.

**Page and route**

- `taking_medications` becomes a JSON array of `{ s_expression, taken_for_record_id? }`.
  `TakingMedicationNodeToInsert` gains `taken_for_record_id?`.
- The island's condition options carry a record id when one is on record: the additional chronic
  conditions (already passed as records) and the common conditions whose most recent finding is
  Yes. Conditions answered Yes for the first time on this page have none, and are found by the
  node, as `insertMany` inserts medications after them.

## Testing

- `test/models/patient_findings_taking_medication.test.ts` passes unchanged, as the same rows are
  written. Existing finding insert tests pass.
- New: taken_for by record id; a record id of another patient, or of a different condition, is a
  400; a condition recorded in the same `insertMany`.
- Brief history web test: a medication taken for a chronic condition already on record is
  submitted with its record id.

**The `{ every }` frequency**

- `(frequency (every 8 "hour"))` is a Frequency attribute with a measurement, read back as
  `frequency_every` beside the frequency concept, shown as "every 8 hours" ("every day" for 1),
  and written back as it was given.
- In the medication modal, "Custom frequency" ends the frequency select. Choosing it shows an
  "Every" number and a unit (hours, days, weeks or months). Anything but a positive whole number
  leaves the schedule without a frequency.

## Left open

- Exact type and helper names are the builder's call.
