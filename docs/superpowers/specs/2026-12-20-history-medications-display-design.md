# History medications: read through patient_medications, shown as medications

## Intent

The patient drawer's History → Medications section shows each medication as a generic record
chip: one grey pill holding a long run-on string ("amoxicillin 25 milligram/1 milliliter
conventional release oral suspension, 10 mLs every day"). Clinicians should instead see the
medication first, with its form icon, and the rest below it:

```
[bottle icon] Amoxicillin
              25 mg/mL conventional release oral suspension
              10 mL every day
```

To show that we need, for every medication, its active ingredients, strengths (each paired with
its ingredient), what the strengths are per, its form, its route, and its schedules. Much of that
is not stored on the patient's record: when a medication was recorded as a clinical drug, its
form, route and strengths are implied by the SNOMED concept and only SNOMED says what they are.

So history reads its medications through one model, `patient_medications`, which takes the
record's own attributes as `patient_records.baseQuery` returns them, plus the concept's
SNOMED-defined (predefined) attributes, and interprets the two together, the patient's record
winning where it says something.

Along the way two bugs are fixed:

- `snomed_predefined_attributes` drops SNOMED relationship groups and runs `distinct()`, so in a
  multi-ingredient drug the per-ingredient strength relationships collapse into one and cannot be
  told apart. It also never reads concrete values (the numbers in a strength).
- A medication's strengths are matched to its ingredients by position. They now name their
  ingredient (`Lang['medication']['strengths'][number].ingredient`), and what they are per is
  stored once on the medication (`Lang['medication']['per']`).

## Goals, non-goals, anti-goals

- Goal: History → Medications, and the triage page's list of medications already reported, read
  only from `patient_medications`, and render each as icon, title, detail line and schedule line.
- Goal: the generic record display stays general. A single-line display for every record is still
  needed (logs, "This visit", popovers), so the medication-specific layout lives in its own
  component for the history section, not in `shared/patient_records.ts`.
- Goal: `snomed_predefined_attributes` returns relationship groups and concrete values.
- Goal: strengths carry their ingredient; the medication carries its `per`.
- Non-goal: prescriptions. Nothing in the app writes them today (the insert in
  `db/models/patient_prescriptions.ts` is commented out; only `test/models/patient_history.test.ts`
  creates any). When prescribing returns it writes `patient_medications` rows (the table's own
  migration comment anticipates this), and they appear here without further work.
- Non-goal: de-duplicating the same medication reported twice.
- Non-goal: redesigning the triage medications form. It only adapts to the type changes.
- Anti-goal: changing what any non-medication record displays as, or how the finding modal,
  warning signs or additional tasks use predefined attributes.

## Constraints

- Kysely query builder throughout; raw `sql` only for fragments Kysely cannot express, kept small.
- Migrations may be edited in place (no live users).
- Data facts, checked against the loaded SNOMED international release:
  - Concrete values come in six types, all numeric (`#25`, `#28.5`):
    presentation/concentration strength numerator/denominator value (in numbered relationship
    groups), and "Count of base of active ingredient" / "Count of active ingredient" (group 0,
    unitless counts).
  - Every strength numerator/denominator value has its unit as a sibling relationship in the same
    group, named the same with "value" → "unit". No exceptions in ~20k.
  - Within one clinical drug, every group's denominator (value and unit) is the same. 0 exceptions
    across 8,351 clinical drugs with up to 5 ingredients. We assert this when reading.
  - Denominators are 1 except 51 transdermal patches (per 16, 24 or 72 hour).
  - No clinical drug has both presentation and concentration strengths.
  - A clinical drug's "Has manufactured dose form" is a `dose form` (e.g. "Conventional release
    oral suspension"), whose own predefined attributes give "Has basic dose form" → "Suspension"
    and "Has dose form intended site" → "Oral". A medicinal product form's is broad (e.g. "Oral
    dose form"), giving only an intended site. A medicinal product has only "Has active ingredient".
  - The triage form records a chosen form as a `basic dose form` (e.g. "Suspension") under "Has
    manufactured dose form", and the chosen route as an `intended site` (e.g. "Oral") under "Route
    of administration". The category tells a recorded basic dose form from a SNOMED manufactured
    dose form.

## Approaches

**Concrete values and groups in `snomed_predefined_attributes`**

1. **Always grouped (picked by Will).** The query returns one row per relationship group,
   `{ relationship_group, s_expressions }`, each s-expression still one `(attribute ...)`. Concrete
   values become `(attribute (snomed_concept "<type>" "attribute") <number>)`. Every caller says
   what it does with groups: a medication reads each group, the dose form lookup asserts there is
   exactly one, and the finding callers, which ask one-attribute questions ("which finding
   sites?"), collect values across all groups through a named helper.
2. Groups inside the s-expression, `(attribute_group (attribute ...) ...)`. Rejected: every current
   consumer would have to learn a new node.
3. Flat rows plus a group column, groups only on request. Rejected by Will: a caller should not be
   able to ignore groups without saying so.

**Where the number goes in the language (my call)**

1. **`Lang['attribute']`'s value may be a number (picked).** The finding modal parses every
   predefined attribute with the `attribute` schema, so it keeps working. The rules query builder
   refuses a number value (no rule needs one).
2. A separate `(concrete_value ...)` node. Rejected: the finding modal would have to skip a node
   it does not know.

**Reading history medications**

1. **One model, `patient_medications`, over `patient_records.baseQuery` plus a few selects
   (picked by Will).** Attributes and nested attributes come as-is; the model interprets them
   alongside the predefined attributes.
2. Resolve each medication through the triage form's options query and `withImplied`. Rejected in
   favour of reading SNOMED's own attributes directly; options remain the form's concern.

## Design

### 1. Language (`shared/s_expression_schemas.ts`, `shared/s_expression_inverse.ts`)

- `Lang['attribute']['value']` gains `number`. `attribute_base` accepts a number as its value
  argument; `inverseSExpression` prints it bare.
- `Lang['medication']`, as Will has started it:
  - `strengths: Array<MedicationMeasurement & { ingredient: Lang['snomed_concept'] }> | null`,
    null when none are given (never an empty array).
  - `per`, what every strength is per, modelled as the recommended doses parser models it (a
    `denominator` amount or a `per_time`), by what it is per rather than by SNOMED's
    presentation/concentration kind:
    ```ts
    per:
      | { type: 'amount'; amount: MedicationMeasurement }   // 1 mL → "25 mg/mL"
      | { type: 'time'; time: ExactTimeSpecification }      // 24 hour → "100 mcg/24 h"
      | null  // per one unit of presentation (a tablet), or there are no strengths
    ```
    Only meaningful with strengths; the parser rejects `per` without `strength`.
- Grammar:
  `(strength (snomed_concept "Amoxicillin" "substance") 25 "mg")` (repeatable, one per ingredient)
  and `(per 1 "mL")` / `(per 24 "hour")` (once; a time unit makes it `time`, anything else
  `amount`). The ingredient is the basis of strength substance ("Clavulanic acid", not
  "Clavulanate potassium"), as the options query's `strength_of` already is.
- Every consumer of `Lang['attribute']` handles a number: `db/models/s_expression.ts` `attribute()`
  asserts it is not given one; `shared/patient_records.ts` `attributeToDisplayableRecord` displays
  it; `shared/rules.ts` and `db/models/patient_record_satisfying_due_tos.ts` as the compiler asks.

### 2. Predefined attributes (`db/models/snomed_predefined_attributes.ts`)

- Concrete values are read from `snomed_relationship_concrete_values` (active, numeric values only:
  strip the `#`; skip any other value type rather than fail, as a later national extension may add
  some) and unioned in as `(attribute (snomed_concept "<type>" "attribute") <number>)`. Only drug
  concepts have concrete values, so finding concepts get nothing new.
- The query always returns groups: one row per relationship group,
  `{ relationship_group: number, s_expressions: string[] }`, ordered by group, each group's
  s-expressions distinct and sorted.
- What groups mean in our data: a clinical drug has group 0 (the whole product: manufactured dose
  form, unit of presentation, counts) and one group per ingredient (basis of strength substance,
  precise active ingredient, strength numerator and denominator). A medicinal product has one group
  per active ingredient; a medicinal product form adds group 0 for its dose form. Dose forms and
  basic dose forms always have exactly one group, group 0. Findings and disorders have no group 0:
  every attribute sits in a numbered group, and 40% of disorders and 38% of findings have more than
  one.
- The finding callers (`patient_findings_with_modifiers`, `additional_tasks.modifiersOf`,
  `snomed_warning_signs`) ask one-attribute questions, so they flatten explicitly with a named
  helper, `attributesInAnyGroup(groups): { s_expression }[]` (distinct, sorted: today's list).
  Their output, `types.ts`, the finding modal, the three generated modifier files
  (`shared/*_modifiers.ts`) and their tests stay as they are. `sExpressions()` is that helper over
  the query.
- Places that read a group-scoped attribute as if it applied to the whole concept, or assume one
  finding site, are future work in the Notion ticket "Rules engine: a recorded situation satisfies
  rules on its known-present finding, by relationship group"
  (https://app.notion.com/p/43c53e3f8c3481ca8bb8f991608364aa): the finding search hiding
  present-and-absent situations, the finding modal and warning sign search each taking one finding
  site, and the rules builder checking each attribute of a node on its own.

### 3. Storing strengths and per (`db/models/patient_findings_taking_medication.ts`)

- Each strength: the "Has strength" attribute record (measurement = the numerator), qualified by a
  nested "Has basis of strength substance" attribute whose value is the ingredient. Same nesting as
  Dosage → Frequency, and the same pairing SNOMED makes within a group.
- `per`: one measurement attribute on the medication record (value and units on the measurement):
  an `amount` under "Has concentration strength denominator value", a `time` under "Has
  presentation strength denominator value" (where SNOMED files 63 of its 64 time denominators).
  `null` stores nothing.
- Strengths are still recorded only where the concept does not already imply them
  (`mostSpecificMedication`), so a recorded clinical drug stores none of this.

### 4. Options and the triage form (`shared/medication_options.ts`, `db/models/snomed_concept_medicinal_product_options.ts`, `islands/triage/MedicationsSelfReported.tsx`)

- An option's ingredient strengths carry their ingredient; `strength_per` (string) and `per_time`
  give way to the same `per` type as the medication.
- `strengthsOf`, `strengthsKey` (now keyed by ingredient too), `strengthDisplay`, `matching`,
  `agreed`, `mostSpecificMedication` and `withImplied` carry ingredients and `per` through.
- The island adapts to the types; its behaviour does not change.

### 5. The model (`db/models/patient_medications.ts`, Will's WIP)

`baseQuery`: `patient_records.baseQuery` inner-joined to `patient_medications`, left-joined to
`patient_findings` and `medications`. Extra selects:

- `medications.trade_name as brand_name`, `patient_records.notes` (already in the WIP).
- Schedule order: the medication's `patient_medication_schedules` ids in `order`, used to sort its
  Dosage attributes (qualifiers come back newest first).
- `predefined_attributes`: `snomed_predefined_attributes.baseQuery` on the record's specific
  concept.
- `dose_form_attributes`: `snomed_predefined_attributes.baseQuery` on the dose form whose basic
  form and intended site we need (below), passed as an expression. It is either empty (no dose
  form) or exactly one group, which `formatResult` asserts.

`formatResult` interprets, the record's own attributes first, else the predefined ones:

| Field | From the record | Else from SNOMED |
|---|---|---|
| ingredients (title) | — | basis of strength substance per group; else "Has active ingredient" |
| strengths | "Has strength" + nested basis substance | per group: numerator value + unit, paired with its basis substance |
| per | the stored per | the (asserted single) denominator: unit of presentation → `null`, time unit → `time`, else `amount` |
| form name (detail) | recorded basic dose form ("suspension") | "Has manufactured dose form" ("conventional release oral suspension"); for a medicinal product form, its "in oral dose form" wording |
| basic dose form (icon) | recorded form if its category is `basic dose form` | the manufactured dose form's "Has basic dose form" |
| intended site (icon) | recorded "Route of administration" | the dose form's "Has dose form intended site" |
| schedules | Dosage attributes and their nested parts, in schedule order | — |

The result is a new `RenderedHistoryMedication`: the record's id, encounter, created_at and
whatever `RecordPanel` needs (see below), `taking_medication` as recorded, `brand_name`, the
interpreted fields above, and the three display lines. Unit names go through the existing
`unitDisplay` ("milligram" → "mg", "Milliliter" → "mL").

### 6. History (`db/models/patient_history.ts`, `types.ts`, `components/drawer-v4/History.tsx`)

- `medications()` becomes `patient_medications.findAll(trx, { patient_id })`.
  `RenderedPatientHistory.medications` becomes `RenderedHistoryMedication[]`;
  `RenderedMedicationHistoryItem` goes. Mocks (`shared/consultation-tutorial/mock-data.ts`,
  `shared/tutorial/mock-data.ts`, `mocks/data/patients.ts`, `islands/ExamplePatientView.tsx`)
  follow.
- History → Medications renders a new medication list component instead of `RecordChips`:
  per medication, the form icon (`medicationFormIcon({ form: basic dose form, route: intended
  site })`, else the section's generic pill icon), the title, the detail line and the schedule
  line, each omitted when empty. Clicking a medication opens the same `RecordPanel` popover a chip
  does.
- The triage brief history page's list of medications already reported (`existingMedications()`
  in `routes/.../open_encounter/triage/brief_history.tsx`, rendered in
  `islands/triage/MedicationsSelfReported.tsx`) also reads `patient_medications` and shows the
  same medication list as history. The list component therefore works inside an island, and
  `RenderedHistoryMedication` serialises. `test/web/.../triage/brief_history.test.ts`'s assertion
  on "metformin, 1 tablet 2 times daily" follows the new lines.
- `patient_medications.baseQuery` builds on `patient_records.baseQuery` and left-joins
  `patient_findings`, so that a medication need not be a finding: prescriptions, when they come,
  are medications that are not. What the record popover needs is selected by further joins after
  that: the provider (from the finding's `patient_encounter_employee_id`, through
  `patient_encounter_employees`, with `is_me` against the search's `health_worker_id`) and
  `as_part_of_procedure` (from the finding's `procedure_id`). No `hydrateIntermediateRecords`
  pass is needed. Until prescriptions are read, `formatResult` asserts the medication is a
  finding.
- With both readers moved, `patient_findings.findAll`'s `self_reported_medications: 'only'`
  option and its `medication_schedules` select go (the default exclusion of self-reported
  medications from `findAll` stays).
- `patient_medications` is the one way to read medications back. It replaces
  `patient_findings.findAllTakingMedication` (already deleted in the working copy) and the empty
  `patient_findings_taking_medication` model stub, which goes, as do `takingMedicationsQuery`,
  `formatTakingMedication` and `RenderedTakingMedication` once unused. Its search supports what
  the tests that read medications back rely on (`patient_encounter_id`, `include_invalid`), and
  its result includes the `taking_medication` node so they can compare `s_expression` with what
  was inserted. The ~19 calls in `test/models/patient_findings_taking_medication.test.ts` and
  `brief_history.test.ts` move to it.

### 7. Display lines (`shared/medications.ts`)

- Title: ingredients joined with " + ", first letter capitalised ("Amoxicillin + clavulanic
  acid"), the brand after it in parentheses when there is one ("(Augmentin)").
- Detail: strengths, then the form name. One ingredient: "25 mg/mL". Several: each named,
  "amoxicillin 200 mg + clavulanic acid 28.5 mg" (the existing `ingredientStrengthsDisplay`). An
  `amount` or `time` per is shown ("/mL", "/24 h"); a `null` per (one tablet) is left to the form
  name. Example: "25 mg/mL conventional release oral suspension".
- Schedule: `scheduleDisplay`, fixed so measured units are not pluralised ("10 mL every day",
  "2 tablets twice a day").

### 8. Generic display (`shared/patient_records.ts`)

- Keep the "Taking medication" one-liner in `buildDisplays` so logs read sensibly, but build it
  from the record alone as `medicationDisplay(...).short` (no schedule), so a record reads the
  same whatever query loaded it. Adapt it to strengths-with-ingredient and `per`.
- Keep the two other changes this branch made: an attribute's own non-prefix qualifiers are left
  out of its display, and attribute values may be measurements.

### 9. Tests

- `snomed_predefined_attributes`: the amoxicillin + clavulanic acid tablet's groups, exactly
  (group 0 the product, group 1 amoxicillin 200 mg, group 2 clavulanic acid 28.5 mg, with concrete
  values); a dose form is one group; the finding callers' existing tests pass unchanged.
- s-expression round trips: strength with ingredient, `(per 1 "mL")` as `amount`,
  `(per 24 "hour")` as `time`, a number-valued attribute; `per` without `strength` rejected.
- Triage brief history web test: the list of medications already reported shows the new lines.
- `patient_medications` (new test file): a recorded clinical drug (everything from SNOMED); a
  recorded medicinal product with form, route and strength (everything from the record); a
  medicinal product form; a two-ingredient drug (strengths paired correctly); a patch (per 24 hour);
  a brand; schedules in order.
- `patient_history`: medications come from `patient_medications`.
- `medication_options`, `patient_findings_taking_medication`: updated for ingredients and `per`.

## Decided with Will after review

- The triage list of medications already reported reads `patient_medications` and shows the same
  medication list as history.
- `per` is `{ type: 'amount' } | { type: 'time' } | null`, `null` meaning per one unit of
  presentation, modelled on the recommended doses parser's `denominator` / `per_time`.
- `patient_medications` replaces `findAllTakingMedication` and the model stub.
- `patient_medications` stays on `patient_records.baseQuery` with `patient_findings` left-joined,
  and gets the provider and procedure by further joins, so prescriptions can be medications too.
- `snomed_predefined_attributes` always returns groups; the finding callers flatten with a named
  helper; the group-scoped readings found along the way are future work in Notion.

## Calls made without Will (check these)

- A number goes straight into `Lang['attribute']`, and the rules builder refuses it.
- Brand shown after the generic title in parentheses.
- "History of drug therapy" findings leave the Medications section (history reads only
  `patient_medications`).
- Schedule order comes from a small select of schedule ids, not from the existing
  `medicationSchedules` subquery, so attributes are read once, as-is.
- A medication with no form icon gets the section's generic pill icon.
- The `RecordPanel` popover is kept on click.

## Left to the builder

- Names of the new component, type and test file.
- How `formatResult` is factored (one interpreter function per field is fine).
- Exact Tailwind classes, matching the drawer's existing type scale and greys.
