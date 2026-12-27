# History medications display Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Read every history medication through `patient_medications`, interpret its recorded and SNOMED-defined attributes, and show it as icon + title + detail + schedule in the patient drawer and the triage brief history list.

**Architecture:** `patient_medications` sits on `patient_records.baseQuery` with `patient_findings` left-joined, adds a few selects (brand, notes, schedule order, taken for, provider, procedure, predefined attributes of the concept and of its dose form) and interprets them with pure functions in `shared/`. `snomed_predefined_attributes` always returns relationship groups, with concrete values; the finding callers flatten them explicitly. `Lang['medication']` strengths name their ingredient and the medication carries `per`.

**Tech Stack:** Deno 2.8, Fresh 2 + Preact, Kysely on PostgreSQL 16, zod s-expression schemas.

**Spec:** `docs/superpowers/specs/2026-12-20-history-medications-display-design.md`

## Global Constraints

- Queries use the Kysely builder. Raw `sql` only for a fragment Kysely has no builder for (e.g. `format(...)`, `ltrim`), kept as small as possible.
- Edit files with the Edit tool, not scripted rewrites.
- Model tests: `deno task test ./test/<path>.test.ts` (`.env` must point at docker: `head -1 .env` shows `localhost:5432/vha_dev`). Web tests: start `./scripts/test/run_servers.sh` in the background first.
- Type check: `deno task check 2>&1 | tail -40`. Format touched files with `deno fmt <files>`.
- `per` is exactly `{ type: 'amount'; amount: MedicationMeasurement } | { type: 'time'; time: ExactTimeSpecification } | null`; `null` means per one unit of presentation (or no strengths).
- A strength's ingredient is the basis of strength substance (`Clavulanic acid`, not `Clavulanate potassium`).
- The finding callers of `snomed_predefined_attributes` (finding modal, warning signs, additional tasks, generated modifier files) must see no change in their flat list or its order.
- Out of scope, in Notion (https://app.notion.com/p/43c53e3f8c3481ca8bb8f991608364aa): situations matched by their known-present group, the finding search hiding present-and-absent situations, the finding modal and warning sign search taking one finding site, and the rules builder checking a node's attributes one at a time.
- Detail line example, verbatim: `25 mg/mL conventional release oral suspension`; schedule line `10 mL every day`.

## Review Focus

- A medication recorded only as a medicinal product: title only, no detail or schedule line, fallback pill icon (Task 5, Task 6).
- Count concrete values ("Count of base of active ingredient") never become strengths (Task 6).
- A tablet's strength (per one unit of presentation) shows no "/tablet": `500 mg conventional release oral tablet` (Task 5).
- A two-ingredient drug pairs each strength with its own ingredient by group, never by position (Task 3, Task 6).
- The finding modal's predefined attributes for a disorder with repeated role groups are unchanged (Task 3).

---

### Task 1: `patient_medications` reads medications back

Replaces `patient_findings.findAllTakingMedication` (already deleted in the working copy) and the empty `patient_findings_taking_medication` stub.

**Files:**
- Modify: `db/models/patient_medications.ts` (replace the WIP)
- Modify: `db/models/patient_findings_taking_medication.ts` (delete `takingMedicationsQuery`, `TakingMedicationRow`, `asTakingMedication`, `formatTakingMedication`, `RenderedTakingMedication`, the stub; add `takingMedicationFromRecord`)
- Modify: `db/models/patient_findings.ts` (export the `as_part_of_procedure` builder as `asPartOfProcedure(eb)` and use it there)
- Modify: `types.ts` (add `RenderedPatientMedication`)
- Test: `test/models/patient_findings_taking_medication.test.ts`, `test/web/patients/open_encounter/triage/brief_history.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // db/models/patient_medications.ts
  export type PatientMedicationsSearch = {
    patient_id?: string
    patient_encounter_id?: string
    include_invalid?: boolean
    health_worker_id: string  // for provider.is_me
  }
  export const patient_medications: { findAll(trx, search: PatientMedicationsSearch): Promise<RenderedPatientMedication[]>, baseQuery, ... }

  // types.ts
  export type RenderedPatientMedication = RenderedFindingRelativeToHealthWorker & {
    taking_medication: Lang['taking_medication']
    s_expression: string
    brand_name: string | null
    taken_for_record_id: string | null
    display: MedicationDisplay  // replaced in Task 6
  }

  // db/models/patient_findings_taking_medication.ts
  export function takingMedicationFromRecord(
    record: { specific_snomed_concept_name: string; specific_snomed_concept_category: SnomedCategory; notes: string | null; qualifiers: QualifierRow[] },
    found: { medication_id: string | null; schedule_ids: string[]; taken_for: { name: string; category: SnomedCategory } | null },
  ): Lang['taking_medication']
  ```
  `QualifierRow` is the nested qualifier shape `patient_records.baseQuery` selects (specific concept, `value`, `created_at`, `qualifiers`).

- [ ] **Step 1: Point the tests at the new reader**

In `patient_findings_taking_medication.test.ts`, replace every `patient_findings.findAllTakingMedication(db, X)` with `patient_medications.findAll(db, { ...X, health_worker_id: nurse.id })` (take `nurse` from `setup()`). Do the same at `brief_history.test.ts:615` and the other call in that file. Add one test:

```ts
itParallel('says who recorded it and under which procedure, for the record popover', async () => {
  const { nurse, patient_id, procedure_id, insertTakingMedication } = await setup()
  await insertTakingMedication(JUST_CETIRIZINE)
  const [medication] = await patient_medications.findAll(db, { patient_id, health_worker_id: nurse.id })
  assertEquals(medication.type, 'finding')
  assertEquals(medication.provider.is_me, true)
  assertEquals(medication.as_part_of_procedure?.id, procedure_id)
})
```

- [ ] **Step 2: Run and see it fail**

Run: `deno task test ./test/models/patient_findings_taking_medication.test.ts`
Expected: FAIL, `patient_medications.findAll` is not a function / type errors.

- [ ] **Step 3: Implement `patient_medications`**

`baseQuery(trx, search)`: `patient_records.baseQuery(trx, search)` inner-joined to `patient_medications` on `patient_records_aggregated.id`, left-joined to `patient_findings`, `medications` (brand), and `patient_records_aggregated as procedures_aggregated` on `patient_findings.procedure_id`. Selects:
- `medications.trade_name as brand_name`, `patient_medications.medication_id`, `patient_findings.id as finding_id`, `patient_findings.patient_encounter_employee_id`, `literalString('finding')` as `type`
- `notes` from `patient_records` by id (`patient_records_aggregated` has no notes column)
- `schedule_ids`: ids of `patient_medication_schedules` whose record qualifies this medication (`patient_record_qualifiers.qualifies_record_id`), ordered by `order`
- `taken_for`: the DUE_TO relation's still-valid destination `{ record_id, name, category }`, as the deleted `takingMedicationsQuery` selected it
- `provider`: `jsonObjectFrom(patient_encounter_employees.baseQuery(trx, {}))` where its `patient_encounter_employee_id` is the finding's, plus `is_me` (its health worker `id` equals `search.health_worker_id`, as `hydrateIntermediateRecords` computes it)
- `as_part_of_procedure`: `asPartOfProcedure(eb)` (null-safe: use `jsonBuildNullableObject` keyed on `procedures_aggregated.id`)
- `score`: null

`formatResult(row)`: assert `row.finding_id` (message: "a medication that is not a finding, as a prescription will be, is not read yet"); `taking_medication = takingMedicationFromRecord(row, ...)`; return `{ ...formatRecord(row), taking_medication, s_expression: inverseSExpression(taking_medication), brand_name, taken_for_record_id: row.taken_for?.record_id ?? null, display: medicationDisplay(taking_medication) }`. Read `row.qualifiers` before `formatRecord` drops nested qualifiers.

`takingMedicationFromRecord` reads the record's qualifiers by specific concept name: `HAS_MANUFACTURED_DOSE_FORM` → form, `ROUTE_OF_ADMINISTRATION` → route, `HAS_STRENGTH` (sorted by `created_at` ascending) → strengths, `DOSAGE` (sorted by position in `schedule_ids`) → schedules, each Dosage's nested `FREQUENCY` (concept → `prescriptionFrequencyOfConcept`, measurement → `{ every }`), `DURATION`, `DATE_TREATMENT_STARTED` (event → `YYYY-MM-DD` in UTC).

- [ ] **Step 4: Run the tests and type check**

Run: `deno task test ./test/models/patient_findings_taking_medication.test.ts` then `deno task check 2>&1 | tail -40`
Expected: PASS; no errors.

- [ ] **Step 5: Commit**

```bash
git add db/models/patient_medications.ts db/models/patient_findings_taking_medication.ts db/models/patient_findings.ts types.ts test/models/patient_findings_taking_medication.test.ts test/web/patients/open_encounter/triage/brief_history.test.ts
git commit -m "patient_medications reads medications back"
```

---

### Task 2: Attributes may have a number as their value

**Files:**
- Modify: `shared/s_expression_schemas.ts` (`Lang['attribute']['value']`, `attribute_base`)
- Modify: `shared/s_expression_inverse.ts` (`case 'attribute'`)
- Modify: `db/models/s_expression.ts` (`attribute()` at ~537), `shared/patient_records.ts` (`attributeToDisplayableRecord`), and whatever else `deno task check` flags (`shared/rules.ts`, `db/models/patient_record_satisfying_due_tos.ts`)
- Test: `test/shared/s_expression.test.ts`, `test/models/s_expression.test.ts`

**Interfaces:**
- Produces: `Lang['attribute']['value']: Lang['snomed_concept'] | EventValue | number`. Written as `(attribute (snomed_concept "Has concentration strength numerator value" "attribute") 25)`.

- [ ] **Step 1: Write the failing tests**

`test/shared/s_expression.test.ts`:
```ts
it('takes a number as the value of an attribute, and writes it back bare', () => {
  const s = '(attribute (snomed_concept "Has presentation strength numerator value" "attribute") 28.5)'
  const node = parseExpressionExpectingAtom(s, 'attribute')
  assertEquals(node.value, 28.5)
  assertEquals(node.root_snomed_concept.name, 'Attribute')
  assertEquals(inverseSExpression(node), s)
})
```
`test/models/s_expression.test.ts`:
```ts
it('refuses to query records by an attribute with a number value', () => {
  const node = parseExpressionExpectingAtom(
    '(clinical_finding (snomed_concept "Cough" "finding") (attribute (snomed_concept "Has presentation strength numerator value" "attribute") 25))',
    'clinical_finding',
  )
  assertThrows(() => buildExpression(db, { patient_id: generateUUID() }, node), Error, 'not queryable')
})
```
(If `clinical_finding` does not take attributes this way, use the nearest node the file already builds with an attribute.)

- [ ] **Step 2: Run and see it fail**

Run: `deno task test ./test/shared/s_expression.test.ts ./test/models/s_expression.test.ts`
Expected: FAIL (parse error on a number).

- [ ] **Step 3: Implement**

`attribute_base` args: `z.tuple([snomed_concept, z.union([snomed_concept, z.number()]), z.union([snomed_concept, z.number()]).optional()])`, keeping the two-argument shift. Inverse prints a number value bare. `db/models/s_expression.ts` `attribute()` asserts `typeof value !== 'number'` with a message saying numeric attributes are not queryable. `attributeToDisplayableRecord` displays the number as its value.

- [ ] **Step 4: Run tests and type check**

Run: `deno task test ./test/shared/s_expression.test.ts ./test/models/s_expression.test.ts` then `deno task check 2>&1 | tail -40`
Expected: PASS; no errors.

- [ ] **Step 5: Commit**

```bash
git add shared/s_expression_schemas.ts shared/s_expression_inverse.ts db/models/s_expression.ts shared/patient_records.ts shared/rules.ts db/models/patient_record_satisfying_due_tos.ts test/shared/s_expression.test.ts test/models/s_expression.test.ts
git commit -m "Attributes may have a number as their value"
```

---

### Task 3: Predefined attributes come in relationship groups, with concrete values

**Files:**
- Modify: `db/models/snomed_predefined_attributes.ts`
- Modify: the finding callers, which flatten explicitly: `db/models/patient_findings_with_modifiers.ts` (`formatResult`), `db/models/additional_tasks.ts` (`modifiersOf`), `db/models/snomed_warning_signs.ts` (`formatResult`)
- Test: `test/models/snomed_predefined_attributes.test.ts` (create)

**Interfaces:**
- Consumes: Task 2's number-valued attribute.
- Produces:
  ```ts
  export type PredefinedAttributeGroup = { relationship_group: number; s_expressions: string[] }
  baseQuery(trx, { snomed_concept })  // always one row per group, ordered by relationship_group; s_expressions distinct, sorted
  // For callers asking one-attribute questions ("which finding sites?"): every attribute of any group,
  // distinct and sorted, which is exactly the flat list they had before
  export function attributesInAnyGroup(groups: PredefinedAttributeGroup[]): { s_expression: string }[]
  sExpressions(trx, { snomed_concept }): Promise<string[]>  // attributesInAnyGroup over the query
  ```
  The finding callers' output (`predefined_attributes: { s_expression }[]`), `types.ts`, the finding modal and the generated `shared/*_modifiers.ts` files do not change.

- [ ] **Step 1: Write the failing tests**

```ts
const AMOX_CLAV_TABLET = { atom: 'snomed_concept', name: 'Product containing precisely amoxicillin 200 milligram and clavulanic acid (as clavulanate potassium) 28.5 milligram/1 each conventional release oral tablet', category: 'clinical drug' } as const

it('groups each ingredient with its own strength, and the product as a whole in group 0', async () => {
  assertEquals(await snomed_predefined_attributes.findAll(db, { snomed_concept: AMOX_CLAV_TABLET }), [
    { relationship_group: 0, s_expressions: [
      '(attribute (snomed_concept "Count of base of active ingredient" "attribute") 2)',
      '(attribute (snomed_concept "Has manufactured dose form" "attribute") (snomed_concept "Conventional release oral tablet" "dose form"))',
      '(attribute (snomed_concept "Has unit of presentation" "attribute") (snomed_concept "Tablet" "unit of presentation"))',
    ] },
    { relationship_group: 1, s_expressions: [
      '(attribute (snomed_concept "Has basis of strength substance" "attribute") (snomed_concept "Amoxicillin" "substance"))',
      '(attribute (snomed_concept "Has precise active ingredient" "attribute") (snomed_concept "Amoxicillin" "substance"))',
      '(attribute (snomed_concept "Has presentation strength denominator unit" "attribute") (snomed_concept "Tablet" "unit of presentation"))',
      '(attribute (snomed_concept "Has presentation strength denominator value" "attribute") 1)',
      '(attribute (snomed_concept "Has presentation strength numerator unit" "attribute") (snomed_concept "milligram" "qualifier value"))',
      '(attribute (snomed_concept "Has presentation strength numerator value" "attribute") 200)',
    ] },
    { relationship_group: 2, s_expressions: [
      '(attribute (snomed_concept "Has basis of strength substance" "attribute") (snomed_concept "Clavulanic acid" "substance"))',
      '(attribute (snomed_concept "Has precise active ingredient" "attribute") (snomed_concept "Clavulanate potassium" "substance"))',
      '(attribute (snomed_concept "Has presentation strength denominator unit" "attribute") (snomed_concept "Tablet" "unit of presentation"))',
      '(attribute (snomed_concept "Has presentation strength denominator value" "attribute") 1)',
      '(attribute (snomed_concept "Has presentation strength numerator unit" "attribute") (snomed_concept "milligram" "qualifier value"))',
      '(attribute (snomed_concept "Has presentation strength numerator value" "attribute") 28.5)',
    ] },
  ])
})

it('gives a dose form exactly one group', async () => {
  const groups = await snomed_predefined_attributes.findAll(db, { snomed_concept: { atom: 'snomed_concept', name: 'Conventional release oral suspension', category: 'dose form' } })
  assertEquals(groups.map((g) => g.relationship_group), [0])
  assert(groups[0].s_expressions.includes('(attribute (snomed_concept "Has basic dose form" "attribute") (snomed_concept "Suspension" "basic dose form"))'))
  assert(groups[0].s_expressions.some((s) => s.includes('"Has dose form intended site"') && s.includes('"Oral"')))
})

it('lists each finding site of a disorder once, whichever groups it is in', async () => {
  const s = await snomed_predefined_attributes.sExpressions(db, { snomed_concept: { atom: 'snomed_concept', name: 'Hemorrhagic bronchopneumonia', category: 'disorder' } })
  assertEquals(s.filter((x) => x.includes('"Finding site"')), [
    '(attribute (snomed_concept "Finding site" "attribute") (snomed_concept "Bronchial structure" "body structure"))',
    '(attribute (snomed_concept "Finding site" "attribute") (snomed_concept "Structure of parenchyma of lung" "body structure"))',
  ])
})
```
The expected lists follow the database's existing ordering of s-expressions. If a list differs only in order, check the query's ordering before changing the test.

- [ ] **Step 2: Run and see it fail**

Run: `deno task test ./test/models/snomed_predefined_attributes.test.ts`
Expected: FAIL (flat rows; no concrete values).

- [ ] **Step 3: Implement**

Union the relationship select with a select over active `snomed_relationship_concrete_values` whose value starts with `#`, formatted `(attribute (snomed_concept "<type>" "<category>") <value without #>)`; other value kinds are skipped. Group the union by `relationship_group`, aggregating its distinct s-expressions in order (a small `sql` fragment for the ordered aggregate is fine). The three finding callers pass their `predefined_attributes` through `attributesInAnyGroup`.

- [ ] **Step 4: Run the new tests, the finding callers' tests, and type check**

Run: `deno task test ./test/models/snomed_predefined_attributes.test.ts ./test/models/patient_findings_with_modifiers.test.ts ./test/models/snomed_warning_signs.test.ts ./test/models/additional_tasks.test.ts ./test/shared/finding_site_signs.test.ts` then `deno task check 2>&1 | tail -40`
Expected: PASS with the finding callers' tests unchanged; no errors.

- [ ] **Step 5: Commit**

```bash
git add db/models/snomed_predefined_attributes.ts db/models/patient_findings_with_modifiers.ts db/models/additional_tasks.ts db/models/snomed_warning_signs.ts test/models/snomed_predefined_attributes.test.ts
git commit -m "Predefined attributes come in relationship groups, with concrete values"
```

---

### Task 4: Strengths name their ingredient; medications carry `per`

**Files:**
- Modify: `shared/s_expression_schemas.ts` (finish Will's `Lang['medication']` change; `medication` parser)
- Modify: `shared/s_expression_inverse.ts` (`medicationToString`)
- Modify: `shared/medications.ts` (move `unitDisplay` and its abbreviations here from `db/models/snomed_concept_medicinal_product_options.ts`; add `perDisplay`; `ingredientStrengthsDisplay` takes `per`)
- Modify: `types.ts` (`MedicinalProductOption`, `MedicinalProductOptionIngredient`)
- Modify: `db/models/snomed_concept_medicinal_product_options.ts` (select the basis of strength substance's name and category; return `per`)
- Modify: `shared/medication_options.ts`, `islands/triage/MedicationsSelfReported.tsx`
- Modify: `db/models/patient_findings_taking_medication.ts` (`takingMedicationAsFinding`, `takingMedicationFromRecord`)
- Modify: `shared/patient_records.ts` (`medicationRecordDisplay` passes `strengths.length ? strengths : null`)
- Test: `test/shared/medications.test.ts`, `test/shared/medication_options.test.ts`, `test/models/patient_findings_taking_medication.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // Lang['medication']
  strengths: Array<MedicationMeasurement & { ingredient: Lang['snomed_concept'] }> | null  // null when none, never []
  per: { type: 'amount'; amount: MedicationMeasurement } | { type: 'time'; time: ExactTimeSpecification } | null
  // grammar: (strength (snomed_concept "Amoxicillin" "substance") 25 "mg")   (per 1 "mL")   (per 24 "hour")
  // MedicinalProductOptionIngredient.strength_of: { name: string; category: SnomedCategory }
  // MedicinalProductOption.per: Lang['medication']['per']   (strength_per and per_time removed)
  export function unitDisplay(snomed_unit_name: string): string           // shared/medications.ts
  export function perDisplay(per: Lang['medication']['per']): string | null
  // {amount 1 mL} → 'mL'; {amount 5 mL} → '5 mL'; {time 24 hour} → '24 h'; null → null
  export function ingredientStrengthsDisplay(ingredients: { name: string; strength: MedicationMeasurement }[], per: Lang['medication']['per']): string
  // medicationDisplay's parameter loosens so the generic one-liner (shared/patient_records.ts),
  // which cannot see a strength's nested ingredient, keeps compiling until Task 7 replaces it:
  type MedicationForDisplay = Omit<Lang['medication'], 'strengths' | 'per'> & { strengths: MedicationMeasurement[] | null }
  export function medicationDisplay(
    node: MedicationForDisplay | { atom: 'taking_medication'; medication: MedicationForDisplay; schedules: TakingMedicationSchedule[] },
  ): MedicationDisplay
  ```
- Storage: each strength is the `HAS_STRENGTH` attribute (measurement = numerator) with a nested `HAS_BASIS_OF_STRENGTH_SUBSTANCE` attribute whose value is the ingredient. `per` is one measurement attribute on the medication: `amount` under `HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE`, `time` under `HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE` (add the latter to `shared/snomed_concepts.ts`, id `1142136003`).

- [ ] **Step 1: Write the failing tests**

`test/shared/medications.test.ts`:
```ts
it('takes a strength per active ingredient, naming it, and what they are per', () => {
  const node = parseExpressionExpectingAtom('(medication (snomed_concept "Product containing only amoxicillin and clavulanic acid" "medicinal product") ' +
    '(strength (snomed_concept "Amoxicillin" "substance") 400 "mg") (strength (snomed_concept "Clavulanic acid" "substance") 57 "mg") (per 5 "mL"))', 'medication')
  assertEquals(node.strengths, [
    { value: 400, units: 'mg', ingredient: { atom: 'snomed_concept', name: 'Amoxicillin', category: 'substance' } },
    { value: 57, units: 'mg', ingredient: { atom: 'snomed_concept', name: 'Clavulanic acid', category: 'substance' } },
  ])
  assertEquals(node.per, { type: 'amount', amount: { value: 5, units: 'mL' } })
})
it('takes a per of hours as a time', () => { /* (per 24 "hour") → { type: 'time', time: { value: 24, units: 'hour' } } */ })
it('has no strengths, rather than none, when none are given', () => { /* strengths === null, per === null */ })
it('rejects a strength without its ingredient, and per without strength', () => { /* (strength 10 "mg"); (per 1 "mL") alone */ })
```
`test/models/patient_findings_taking_medication.test.ts`: update `FULL_CETIRIZINE` to `(strength (snomed_concept "Cetirizine" "substance") 10 "mg")` and `AMOXICILLIN_CLAVULANIC_ACID` to named strengths plus `(per 5 "mL")`; their round-trip tests then cover storage and read-back. `test/shared/medication_options.test.ts`: fixtures use `strength_of: { name, category: 'substance' }` and `per`; `withImplied` fills `per`.

- [ ] **Step 2: Run and see them fail**

Run: `deno task test ./test/shared/medications.test.ts`
Expected: FAIL (strength without ingredient parses; no `per`).

- [ ] **Step 3: Implement**, then run `deno task check 2>&1 | tail -40` and fix every site it lists (inverse, options model and functions, island, insert, reader).

- [ ] **Step 4: Run the tests**

Run: `deno task test ./test/shared/medications.test.ts ./test/shared/medication_options.test.ts ./test/models/patient_findings_taking_medication.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add shared/s_expression_schemas.ts shared/s_expression_inverse.ts shared/medications.ts shared/snomed_concepts.ts shared/patient_records.ts types.ts db/models/snomed_concept_medicinal_product_options.ts shared/medication_options.ts islands/triage/MedicationsSelfReported.tsx db/models/patient_findings_taking_medication.ts test/shared/medications.test.ts test/shared/medication_options.test.ts test/models/patient_findings_taking_medication.test.ts
git commit -m "Strengths name their ingredient; medications carry what they are per"
```

---

### Task 5: The lines a medication is shown in

**Files:**
- Modify: `shared/medications.ts`
- Test: `test/shared/medications.test.ts`

**Interfaces:**
- Consumes: `perDisplay`, `ingredientStrengthsDisplay` (Task 4).
- Produces:
  ```ts
  export type MedicationInFull = {
    ingredients: string[]                          // SNOMED names, product order: ['Amoxicillin', 'Clavulanic acid']
    strengths: Lang['medication']['strengths']
    per: Lang['medication']['per']
    form: string | null                            // 'Conventional release oral suspension' | 'Suspension' | 'oral' | null
    basic_dose_form: string | null                 // for the icon: 'Suspension'
    intended_site: string | null                   // for the icon: 'Oral'
    brand_name: string | null
  }
  export type MedicationLines = { title: string; detail: string | null; schedule: string | null }
  export function medicationLines(in_full: MedicationInFull, schedules: TakingMedicationSchedule[]): MedicationLines
  export function medicationShortDisplay(m: { snomed_concept: Lang['medication']['snomed_concept']; form: Lang['snomed_concept'] | null; strengths: MedicationMeasurement[] }): string
  // medicationDisplay(...).short now delegates to medicationShortDisplay
  ```

- [ ] **Step 1: Write the failing tests**

```ts
const AMOXICILLIN = { atom: 'snomed_concept', name: 'Amoxicillin', category: 'substance' } as const
const BARE = { ingredients: [], strengths: null, per: null, form: null, basic_dose_form: null, intended_site: null, brand_name: null }

it('names the medication, then its strength and form, then how it is taken', () => {
  assertEquals(medicationLines({ ...BARE, ingredients: ['Amoxicillin'], strengths: [{ value: 25, units: 'mg', ingredient: AMOXICILLIN }],
    per: { type: 'amount', amount: { value: 1, units: 'mL' } }, form: 'Conventional release oral suspension' },
    [{ dosage: { value: 10, units: 'mL' }, frequency: 'qd', duration: null, start: null }]),
    { title: 'Amoxicillin', detail: '25 mg/mL conventional release oral suspension', schedule: '10 mL every day' })
})
it('leaves a strength per tablet to the form', () => { /* per null, 500 mg, form 'Conventional release oral tablet' → detail '500 mg conventional release oral tablet' */ })
it('names each ingredient of a combination with its strength', () => {
  /* ['Amoxicillin','Clavulanic acid'], 200 mg + 28.5 mg, per null, tablet →
     title 'Amoxicillin + clavulanic acid', detail 'Amoxicillin 200 mg + clavulanic acid 28.5 mg conventional release oral tablet' */
})
it('gives a release rate per time', () => { /* 100 mcg, per { time 24 hour }, 'Prolonged-release transdermal patch' → '100 mcg/24 h prolonged-release transdermal patch' */ })
it('puts the brand after the medication', () => { /* brand 'Augmentin' → title 'Amoxicillin + clavulanic acid (Augmentin)' */ })
it('is just the title when nothing else is known', () => { /* ['Cetirizine'], [] → { title: 'Cetirizine', detail: null, schedule: null } */ })
it('does not pluralise measured units', () => {
  assertEquals(scheduleDisplay({ dosage: { value: 10, units: 'mL' }, frequency: 'qd', duration: null, start: null }), '10 mL every day')
  assertEquals(scheduleDisplay({ dosage: { value: 2, units: 'tablet' }, frequency: 'bd', duration: null, start: null }), '2 tablets 2 times daily')
})
```

- [ ] **Step 2: Run and see it fail**

Run: `deno task test ./test/shared/medications.test.ts`
Expected: FAIL (`medicationLines` not exported; `10 mLs`).

- [ ] **Step 3: Implement** in `shared/medications.ts`. Title: ingredients lower-first after the first, joined ` + `, first letter capitalised, then ` (${brand_name})`. Detail: one strength `${value} ${units}` + `/${perDisplay}` when per; several via `ingredientStrengthsDisplay`; then the form lower-cased. Measured units (`isMeasuredDosage`) are never pluralised.

- [ ] **Step 4: Run the tests**

Run: `deno task test ./test/shared/medications.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add shared/medications.ts test/shared/medications.test.ts
git commit -m "The lines a medication is shown in"
```

---

### Task 6: Medications in full, from the record and from SNOMED

**Files:**
- Create: `shared/medication_in_full.ts`
- Modify: `db/models/patient_medications.ts` (two selects; `in_full` and `lines` replace `display`), `types.ts` (`RenderedPatientMedication`)
- Test: `test/shared/medication_in_full.test.ts` (create), `test/models/patient_medications.test.ts` (create), `test/models/patient_findings_taking_medication.test.ts` (`display.*` assertions → `lines.*`)

**Interfaces:**
- Consumes: Task 3 `baseQuery(trx, { snomed_concept })` (`PredefinedAttributeGroup[]`); Task 5 `MedicationInFull`, `medicationLines`; Task 4 `unitDisplay`.
- Produces:
  ```ts
  // shared/medication_in_full.ts
  export type AttributeGroup = { relationship_group: number; attributes: Lang['attribute'][] }
  export function medicationInFull(
    medication: Lang['medication'],
    // concept: group 0 is the whole product, each other group one ingredient.
    // dose_form: null when the concept has no manufactured dose form; a dose form has exactly one group
    snomed: { concept: AttributeGroup[]; dose_form: AttributeGroup | null },
    brand_name: string | null,
  ): MedicationInFull
  // RenderedPatientMedication: `display` removed; adds `in_full: MedicationInFull; lines: MedicationLines`
  ```
  Rules, the record first: strengths = `medication.strengths`, else per group ≥ 1 the numerator value + `unitDisplay(numerator unit)` with that group's basis of strength substance. `per` = `medication.per`, else the denominator, asserted the same in every group: unit category `unit of presentation` → `null`; unit `hour` → `time`; else `amount` with `unitDisplay`. Ingredients = the strengths' ingredients, else "Has active ingredient" values. Form = recorded form's name, else "Has manufactured dose form" (a name ending " dose form" shows as its lower-cased start: "Oral dose form" → "oral"). Basic dose form = recorded form when its category is `basic dose form`, else the dose form's "Has basic dose form". Intended site = recorded route, else the dose form's "Has dose form intended site". Concrete values not named "… strength … value" are ignored.

- [ ] **Step 1: Write the failing tests**

`test/shared/medication_in_full.test.ts` (literal attribute lists): the amoxicillin suspension, the two-ingredient tablet (strengths paired by group, also with group 2 listed before group 1), a count value present and ignored, a recorded form and route winning over SNOMED's.

`test/models/patient_medications.test.ts` (real SNOMED, inserted as in `patient_findings_taking_medication.test.ts`):
```ts
itParallel('reads a clinical drug in full from SNOMED', async () => {
  // insert (taking_medication (medication (snomed_concept "Product containing precisely amoxicillin 25 milligram/1 milliliter conventional release oral suspension" "clinical drug")) (schedule (dosage 10 "mL") (frequency qd)))
  assertEquals(medication.lines, { title: 'Amoxicillin', detail: '25 mg/mL conventional release oral suspension', schedule: '10 mL every day' })
  assertEquals([medication.in_full.basic_dose_form, medication.in_full.intended_site], ['Suspension', 'Oral'])
})
itParallel('pairs each strength of a combination with its own ingredient', async () => {
  // AMOX_CLAV_TABLET from Task 3 → detail 'Amoxicillin 200 mg + clavulanic acid 28.5 mg conventional release oral tablet', per null
})
itParallel('gives a patch its release rate', async () => {
  // "Product containing precisely estradiol 100 microgram/24 hour prolonged-release transdermal patch" → per { type: 'time', time: { value: 24, units: 'hour' } }, detail '100 mcg/24 h prolonged-release transdermal patch'
})
itParallel('takes a medicinal product form\'s route from its dose form', async () => {
  // "Product containing only amoxicillin in oral dose form" → form 'oral', intended_site 'Oral', basic_dose_form null
})
itParallel('uses what was recorded of a medicinal product', async () => {
  // FULL_CETIRIZINE → title 'Cetirizine', detail '10 mg tablet', basic_dose_form 'Tablet', intended_site 'Oral'
})
itParallel('is just its name when only the medicinal product is known', async () => {
  // JUST_CETIRIZINE → { title: 'Cetirizine', detail: null, schedule: null }
})
```

- [ ] **Step 2: Run and see them fail**

Run: `deno task test ./test/shared/medication_in_full.test.ts ./test/models/patient_medications.test.ts`
Expected: FAIL (module missing; no `lines`).

- [ ] **Step 3: Implement** `medicationInFull`, then in `patient_medications.baseQuery` select `predefined_attributes` (on `patient_records_aggregated.specific_snomed_concept_id`) and `dose_form_attributes` (on the concept's active "Has manufactured dose form" destination, passed as an expression). `formatResult` asserts `dose_form_attributes` has at most one group (`assert(dose_form_attributes.length <= 1)`; none when there is no dose form), parses each group's s-expressions with the `attribute` schema, and returns `in_full` and `lines`.

- [ ] **Step 4: Run the tests and type check**

Run: `deno task test ./test/shared/medication_in_full.test.ts ./test/models/patient_medications.test.ts ./test/models/patient_findings_taking_medication.test.ts` then `deno task check 2>&1 | tail -40`
Expected: PASS; no errors.

- [ ] **Step 5: Commit**

```bash
git add shared/medication_in_full.ts db/models/patient_medications.ts types.ts test/shared/medication_in_full.test.ts test/models/patient_medications.test.ts test/models/patient_findings_taking_medication.test.ts
git commit -m "Medications in full, from the record and from SNOMED"
```

---

### Task 7: History and triage show medications as medications

**Files:**
- Create: `islands/MedicationListItem.tsx`
- Modify: `components/library/icons/medication_forms.tsx` (add `MedicationIcon`, the drawer's Medications section icon moved out of `components/drawer-v4/History.tsx`)
- Modify: `components/drawer-v4/History.tsx`, `db/models/patient_history.ts`, `types.ts` (`RenderedPatientHistory.medications: RenderedPatientMedication[]`; delete `RenderedMedicationHistoryItem`)
- Modify: `routes/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/triage/brief_history.tsx` (`existingMedications`), `components/triage/BriefHistorySection.tsx`, `islands/triage/MedicationsSelfReported.tsx` (`existing_medications: RenderedPatientMedication[]`)
- Modify: `db/models/patient_findings.ts` (remove `self_reported_medications` option and its `medication_schedules` select; always exclude medications), `db/models/patient_findings_taking_medication.ts` (delete `medicationSchedules`), `shared/medications.ts` (delete `MedicationScheduleRow`, `scheduleFromRow` if unused), `shared/patient_records.ts` (`medicationRecordDisplay` returns `medicationShortDisplay(...)`, no schedules)
- Modify: mocks as the compiler lists them (`shared/consultation-tutorial/mock-data.ts`, `shared/tutorial/mock-data.ts`, `mocks/data/patients.ts`, `islands/ExamplePatientView.tsx`)
- Test: `test/models/patient_history.test.ts`, `test/models/patient_findings_taking_medication.test.ts`, `test/web/patients/open_encounter/triage/brief_history.test.ts`

**Interfaces:**
- Consumes: `patient_medications.findAll` (Task 1), `RenderedPatientMedication` with `lines` and `in_full` (Task 6), `medicationFormIcon`.
- Produces: `MedicationListItem({ medication, organization_id }: { medication: RenderedPatientMedication; organization_id: string })`: a headlessui `Popover` whose button shows the icon (`medicationFormIcon({ form: in_full.basic_dose_form, route: in_full.intended_site })`, else `MedicationIcon`), the title, and the detail and schedule lines below it when present; its panel is `RecordPanel`. Its root has `id={'medication-' + medication.id}`.

- [ ] **Step 1: Update the tests**

`patient_history.test.ts`: delete the "History of drug therapy" and the two prescription tests; the self-reported test asserts `medication.lines` equals `{ title: 'Cetirizine', detail: '10 mg tablet', schedule: '1 tablet once a day for 5 days' }`. `patient_findings_taking_medication.test.ts`: the "not returned by patient_findings.findAll" test keeps only its first half. `brief_history.test.ts:627`: assert `listed` includes `'Metformin'` and `'1 tablet 2 times daily'`.

- [ ] **Step 2: Run and see them fail**

Run: `deno task test ./test/models/patient_history.test.ts`
Expected: FAIL (`lines` undefined on history medications).

- [ ] **Step 3: Implement.** `patient_history.medications()` returns `patient_medications.findAll(trx, { patient_id, health_worker_id })`. In `History.tsx` the `medications` item renders the step header as `WorkflowStep` does, "No findings entered" when empty, else a `MedicationListItem` per medication. `existingMedications` reads `patient_medications.findAll` and the island lists them with `MedicationListItem` instead of `MostRecentRecord`.

- [ ] **Step 4: Run every affected test and type check**

Run: `deno task test ./test/models/patient_history.test.ts ./test/models/patient_findings_taking_medication.test.ts ./test/models/patient_medications.test.ts` then (servers running) `deno task test ./test/web/patients/open_encounter/triage/brief_history.test.ts` then `deno task check 2>&1 | tail -40`
Expected: PASS; no errors.

- [ ] **Step 5: Look at it**

Open the patient drawer for a patient with the amoxicillin suspension recorded and see the bottle icon, "Amoxicillin", "25 mg/mL conventional release oral suspension", "10 mL every day"; click it and see the record panel.

- [ ] **Step 6: Commit**

```bash
git add islands/MedicationListItem.tsx components/library/icons/medication_forms.tsx components/drawer-v4/History.tsx db/models/patient_history.ts types.ts "routes/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/triage/brief_history.tsx" components/triage/BriefHistorySection.tsx islands/triage/MedicationsSelfReported.tsx db/models/patient_findings.ts db/models/patient_findings_taking_medication.ts shared/medications.ts shared/patient_records.ts shared/consultation-tutorial/mock-data.ts shared/tutorial/mock-data.ts mocks/data/patients.ts islands/ExamplePatientView.tsx test/models/patient_history.test.ts test/models/patient_findings_taking_medication.test.ts test/web/patients/open_encounter/triage/brief_history.test.ts
git commit -m "History and triage show medications as medications"
```
