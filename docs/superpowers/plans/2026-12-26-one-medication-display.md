# One medication display: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Medications read the same everywhere, built synchronously from one function that uses the whole brand.

**Architecture:** Search results carry a product's options and brand. Shared pure functions narrow, drop the implied, and describe. The modal describes on Add, the server on read, and one component renders both.

**Tech Stack:** Deno 2.8, Kysely, PostgreSQL 16, Fresh 2 + Preact Signals, Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-26-one-medication-display-design.md`

## Global Constraints

- Kysely builders; raw `sql` only for what Kysely cannot express, kept small.
- `snake_case` data, `camelCase` functions, `PascalCase` types. Edit source with the Edit tool.
- Long s-expressions are one multi-line template literal, wrapped in `normalForm` where compared.
- No migrations, and no changes under `db/seed/`: seed problems are being handled separately.
- No explanatory copy in the UI.
- No commits unless Will asks. Each task ends with `deno task check` (errors are at the bottom) and its tests passing.

## Review Focus

- A strength chosen, then an unmatched brand that states its own: the brand's is shown, and the chosen one is not recorded (Task 2).
- Ear and eye drops recorded with a route of Ocular: accepted, not refused (Task 2).
- An unmatched brand with no registered strength, of a product with no clinical drugs: can still be added, and reads as its title and form (Task 2).
- A brand sent with a concept that is not its own: 400, nothing inserted (Task 3).
- The same medication added twice, then one removed: one row stays and one is submitted (Task 4).

---

### Task 1: Brands and options carry structured details

**Files:**
- Modify: `types.ts`, `db/models/snomed_concept_medicinal_product_brands.ts`, `db/models/snomed_concept_medicinal_product_options.ts`, `db/models/snomed_concept_medicinal_product.ts`
- Test: the three matching files in `test/models/`

**Interfaces, produces:**
- `MedicinalProductBrand = { medication_id: string; name: string; detail: string; clinical_drug_id: string | null; form: string; strengths: MedicationStrength[] | null; per: MedicationPer; dosage_units: string | null }`. `form` is lower case. `dosage_units` comes from the strengths' denominator: "mL", "tablet", or null for a time or when there are no strengths.
- `MedicinalProductOption` gains `manufactured_dose_form: { name: string; category: SnomedCategory } | null`. `route` is null when the dose form has several intended sites.
- `MedicinalProductDetails = { options: MedicinalProductOption[]; brand: MedicinalProductBrand | null }`
- `MedicinalProductSearchResult = { id; name; snomed_concept } & MedicinalProductDetails & ({ type: 'medicinal product'; brand: null } | { type: 'brand'; brand: MedicinalProductBrand })`
- `snomed_concept_medicinal_product.detailsOf(trx, { snomed_concept, medication_id }: Pick<Lang['medication'], 'snomed_concept' | 'medication_id'>): Promise<MedicinalProductDetails>`

- [ ] **Step 1: Remove `.only`** from `test/models/patient_findings_taking_medication.test.ts:279`, which keeps every other test in the file from running. Run the file and note any failure that predates this work.
- [ ] **Step 2: Save today's display.** Copy `medicationLines`, basic dose form and intended site for every clinical drug, "Product containing only" medicinal product and medicinal product form to JSON in the scratchpad, one process per category run together. Task 3 compares against it.
- [ ] **Step 3: Write failing tests**
  - Brands: `ADCO-AMOXYCILLIN 125 mg/5 ml` has form `'suspension'`, one strength `{ value: 25, units: 'mg' }` of `Amoxicillin`, per 1 mL, dosage_units `'mL'`. `BETACLAV 375` has strengths 250 and 125, per `null`, dosage_units `'tablet'`. `ATTENTRA 40` and `CLAMENTIN SF` have strengths `null`. Drop the `strength_stated` assertions.
  - Options: the amoxicillin 25 mg/mL suspension has manufactured_dose_form `'Conventional release oral suspension'`. The chloramphenicol and dexamethasone ear and eye drops have route `null`.
  - Search: `cetirizine` gives its options and brand `null`. `betaclav 375` gives exactly one option, whose clinical drug is the brand's. `ZOLPIDEM 5 MG CAMOX` gives clinical_drug_id `null` and all of zolpidem's options.
  - `detailsOf`: a clinical drug gives itself as the only option. A brand's medication_id gives that brand even when it is not available in South Africa.
- [ ] **Step 4: Run them** with `deno task test` and the three files. Expected: FAIL.
- [ ] **Step 5: Implement.** The brand query selects the basis substance's category. Search narrows a brand row's options with `coalesce(brand.clinical_drug_id, clinical_drug.id) = clinical_drug.id`. `detailsOf` reads the brand with `getById(trx, medication_id, { all_countries: true })`.
- [ ] **Step 6: Run them.** Expected: PASS. The first page for `panado` should be well under the 395 KB it is without narrowing; report its size and time.

### Task 2: Shared functions: narrowed, withoutImplied, medicationInFull

**Files:**
- Modify: `shared/medication_options.ts`, `shared/medication_in_full.ts`, `shared/medications.ts`
- Test: `test/shared/medication_options.test.ts`, `test/shared/medication_in_full.test.ts`, `test/shared/medications.test.ts`

**Interfaces:**
- Consumes: Task 1's types.
- Produces, in `shared/medication_options.ts`:
  - `brandClinicalDrug(details: MedicinalProductDetails): MedicinalProductOption | null`
  - `narrowed(medication: Lang['medication'], details: MedicinalProductDetails): Lang['medication']`, with the form, route and strengths entered left on it
  - `withoutImplied<T extends Lang['taking_medication']>(taking_medication: T, details: MedicinalProductDetails): T`
  - `dosageUnitsFor(medication: Lang['medication'], details: MedicinalProductDetails): string[]`
  - `medicationChoices(details: MedicinalProductDetails, chosen: Chosen): MedicationChoices`, which gains `single_is_implied: boolean`, false for an unmatched brand
- Produces, in `shared/medication_in_full.ts`: `medicationInFull(medication: Lang['medication'], details: MedicinalProductDetails): MedicationInFull`
- `MedicationInFull.brand_name` becomes `brand: MedicinalProductBrand | null`. `medicationLines` titles with `brand.name`.

These live in `medication_options.ts`, not `medications.ts`, which it already imports.

- [ ] **Step 1: Write failing tests**, one for each cell of the spec's table, plus:
  - An unmatched brand of a product with one option: `narrowed` keeps the medicinal product, and `route` stays null when not chosen.
  - `drops a strength chosen before an unmatched brand that states its own`: `withoutImplied` gives strengths and per `null`, and the lines show the brand's strength.
  - `is its title and form for an unmatched brand with no strength or options`: detail is `'lozenge'` for a brand of that form.
  - `accepts a route for a dose form that is for several sites`: `matching` keeps an option whose route is null when Ocular is given, and `withoutImplied` keeps Ocular.
  - A medicinal product form without options, `Product containing only amoxicillin in parenteral dose form`: form `'parenteral'`, intended_site `'Parenteral'`.
  - `Product containing only oxygen in conventional release gas for inhalation`: title `'Oxygen'`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The form shown is, in order: the unmatched brand's, the manufactured dose form every remaining option agrees on, the form recorded, the basic form they agree on, the product form's own word. Keep `inNameOrder` for ingredients. `per` is recorded only with strengths. Leave the old functions in place for their callers until Task 4.
- [ ] **Step 4: Run them.** Expected: PASS.

### Task 3: The server drops and reads back through them

**Files:**
- Modify: `db/models/patient_findings_taking_medication.ts`, `db/models/patient_medications.ts`, `types.ts`, `mocks/data/patients.ts`
- Test: `test/models/patient_findings_taking_medication.test.ts`, `test/models/patient_medications.test.ts`, `test/models/patient_history.test.ts`

**Interfaces:**
- Consumes: `detailsOf`, `withoutImplied`, `dosageUnitsFor`, `medicationInFull`.
- Produces: `RenderedPatientMedication` with `brand: MedicinalProductBrand | null` in place of `brand_name`, and `displays.full` and `displays.finding` equal to the title and detail joined by a space.

- [ ] **Step 1: Write failing tests**
  - `reads an unmatched brand by its registered form and strength`: ZOLPIDEM 5 MG CAMOX with the zolpidem medicinal product gives title `'Zolpidem (ZOLPIDEM 5 MG CAMOX)'` and detail `'5 mg tablet'`, with no strength or form attribute on record.
  - `reads a matched brand recorded only as its medicinal product`: BETACLAV 375 gives the detail of its clinical drug.
  - `refuses a brand of another medication`: BETACLAV 375 with cetirizine, and with another clinical drug of its own product, is a 400 and nothing is inserted.
  - `titles the popover as the row`: `displays.full` is title and detail.
  - `reads the same before and after withoutImplied`: over every clinical drug, and every South African brand with its medicinal product, compare `medicationInFull`. Load options and brands in bulk, not one query each.
  - Existing details naming a basic form become the full form where the options agree: levamlodipine reads `'conventional release oral tablet'`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** `consistentWithSnomed` keeps its 400s, adds the brand check, and returns `withoutImplied(...)`. For an unmatched brand it checks only the route and dosage units, and strengths when the brand has none. `patient_medications` selects options for every concept and the brand as JSON, in place of the predefined and dose form attributes. Delete `console.log({ row })` there and `logReadableJson` in `takingMedicationFromRecord`: both log patient records.
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Compare with Task 1's saved display.** Expected: clinical drugs differ only for the two ciprofloxacin salts. Less specific concepts differ only in the ways the spec lists. Report anything else before going on.

### Task 4: One row, below the search

**Files:**
- Create: `components/library/MedicationRow.tsx`
- Modify: `islands/MedicationListItem.tsx`, `islands/medication/Modal.tsx`, `islands/medication/SelfReported.tsx`, `islands/Search.tsx`, `islands/SelectedRecordChip.tsx`
- Delete: `islands/medication/Pill.tsx`, `islands/medication/shared.ts`, `routes/app/snomed/medicinal-product-options.ts` and its tests in `test/web/snomed-medicinal-product.test.ts`
- Test: `test/web/patients/open_encounter/triage/brief_history.test.ts`

**Interfaces:**
- Consumes: `narrowed`, `medicationInFull`, `medicationLines`, `medicationChoices`, `dosageUnitsFor`.
- Produces: `MedicationRow({ in_full, lines }: { in_full: MedicationInFull; lines: MedicationLines })`, the icon and three lines with the classes `MedicationListItem` has today. It has no hooks and fetches nothing.
- `AddedMedication = { id: string; taking: Lang['taking_medication']; taken_for_record_id: string | null; in_full: MedicationInFull; lines: MedicationLines }`

- [ ] **Step 1: Write the failing web test:** medications on record render `.medication-title`, `.medication-detail` and `.medication-schedule` with the same text in `#medications-self-reported` and `#patient-drawer-history`.
- [ ] **Step 2: Implement the row.** `MedicationListItem` is `MedicationRow` in its popover. A medication just added is `MedicationRow` beside a button labelled `Remove <title>`, listed above those on record, and removed by `id`.
- [ ] **Step 3: Implement the modal.** It takes the search result picked, so options need no fetch. The brand is the one picked, else the one chosen in the dropdown; the dropdown still loads its brands. On Add it submits `narrowed` with everything entered, plus `in_full` and `lines`. An unmatched brand's form is shown read-only, and its route is a select even with one choice.
- [ ] **Step 4: Remove what is unused:** `withImplied`, `fillImplied`, `mostSpecificMedication`, `medicationDisplay` and their tests, `SelectedContent` in `Search.tsx`, `children` in `SelectedChip`, and the `medication_id` search term of the options model. Keep `medicationShortDisplay`, which logs use.
- [ ] **Step 5: Run** `deno task check` and the brief history, medicinal product and shared medication tests. Expected: PASS.
- [ ] **Step 6: Check in the browser** at desktop and phone width, on a patient's brief history page:
  - Add amoxicillin 25 mg/mL suspension with a schedule. It appears below at once with no request, and reads the same there and in the drawer after saving.
  - Add ZOLPIDEM 5 MG CAMOX. It shows 5 mg tablet, before and after saving.
  - Add the same medication twice and remove one. One row stays, and one is saved.
  - Pick a brand in the dropdown after choosing a strength. The brand's strength is shown.
