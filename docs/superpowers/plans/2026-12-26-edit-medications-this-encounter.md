# Edit medications this encounter: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Medications recorded in the current encounter can be corrected or removed on the brief history page.

**Architecture:** Pure functions turn a recorded medication back into what was chosen in the modal. A route gives the product it is of. The page keeps one list and submits only changes, which the handler enters in error and replaces.

**Tech Stack:** Deno 2.8, Kysely, PostgreSQL 16, Fresh 2 + Preact Signals, Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-26-edit-medications-this-encounter-design.md`

## Global Constraints

- Kysely builders. `snake_case` data, `camelCase` functions, `PascalCase` types. Edit source with the Edit tool.
- No migrations, nothing under `db/seed/` or in `test/db/import_medications.test.ts` (another session is editing them).
- No explanatory copy in the UI.
- No commits unless Will asks.

## Review Focus

- Saving before the brands have loaded: the recorded brand is kept (Task 4).
- Saving an edit with nothing changed: nothing submitted (Task 4).
- An id from an earlier encounter, or already replaced: 409, nothing saved (Task 3).
- Removing the only change on a page submitted before: accepted with no new findings (Task 3).
- A course from 31 January for a month: an end date in February, not March (Task 1).

### Task 1: Turn what is recorded back into what was entered

**Files:** `shared/medication_options.ts`, `test/shared/medication_options.test.ts`

**Produces:**
- `asEntered(schedule: TakingMedicationSchedule): EnteredSchedule`, the inverse of `enteredSchedule`
- `chosenOf(taking_medication: Lang['taking_medication'], details: MedicinalProductDetails): Chosen` (`Chosen` exported)

- [ ] Failing tests: `enteredSchedule(asEntered(schedule))` equals each schedule (counted, custom frequency, 1 week, 3 months, 1 year). 31 January for 1 month ends 27 February. `chosenOf` gives form, route and strength for a clinical drug, and all null for a matched brand.
- [ ] Implement, run, pass.

### Task 2: The product a recorded medication is of

**Files:** `db/models/snomed_concept_medicinal_product.ts`, create `routes/app/snomed/medicinal-product-of.ts`, `types.ts`; tests in `test/models/snomed_concept_medicinal_product.test.ts`, `test/web/snomed-medicinal-product.test.ts`

**Produces:**
- `MedicinalProductOfMedication = { product: MedicinalProductSearchResult; details: MedicinalProductDetails }`, `product` being of type `'medicinal product'` and `details` as `detailsOf` gives
- `snomed_concept_medicinal_product.productOf(trx, { snomed_concept, medication_id }): Promise<MedicinalProductOfMedication>`
- `GET /app/snomed/medicinal-product-of?name&category&medication_id`

- [ ] Failing tests: a cetirizine clinical drug gives cetirizine with every option. An aminophylline clinical drug gives aminophylline. A brand gives its own product and the brand. No name is a 400.
- [ ] Implement, run, pass.

### Task 3: Replacing and removing on submit

**Files:** `routes/.../triage/brief_history.tsx`, `test/web/patients/open_encounter/triage/brief_history.test.ts`

**Produces:** `taking_medications[].replaces_record_id?: uuid`, `removed_medication_ids?: uuid[]`

- [ ] Failing tests: one replaced and one removed leaves the replacement and what was untouched. A removal alone is accepted. An earlier encounter's id is a 409 and nothing is saved, and so is an id already replaced.
- [ ] Implement, run, pass.

### Task 4: One list, and the modal opened to edit

**Files:** `islands/medication/Modal.tsx`, `Schedule.tsx`, `SelfReported.tsx`, `components/triage/BriefHistorySection.tsx`; create `test/web/patients/open_encounter/triage/medication_list.test.ts`

- [ ] Failing browser tests: edit a recorded medication's schedule, then submit: one record, corrected. Save unchanged: nothing submitted. Edit one of a brand: the brand is still selected and others are offered. Edit one just added. Remove one on record. An earlier encounter's has no buttons.
- [ ] Implement, run, pass. Then `deno task check`, and the medication and brief history tests together.
