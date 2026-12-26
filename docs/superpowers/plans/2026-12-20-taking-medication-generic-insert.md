# Taking medication through the generic finding insert: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `patient_findings.insertTakingMedication` maps the node to a finding and inserts it through `insertSansDueTo`; `taken_for` resolves by record id or by `buildExpression`.

**Architecture:** `insertSansDueTo` learns attributes with a measurement and attributes of their own. `takingMedicationAsFinding` (like `diagnosisToEvaluation`) produces that finding. The medication's own rows (`patient_medications`, schedule order, Due to relation) are CTEs chained after the generic insert.

**Tech Stack:** Deno, Kysely, Postgres, Fresh + Preact islands.

**Spec:** `docs/superpowers/specs/2026-12-20-taking-medication-generic-insert-design.md`

## Global Constraints

- Kysely builders over raw `sql` (raw only for interval arithmetic on `created_at`).
- The s-expression language (`Lang['attribute']`) does not change.
- Rows on disk keep today's shape, so `takingMedicationsQuery` / `medicationSchedules` are unchanged.
- No commits unless the user asks.

## Review Focus

- A `taken_for_record_id` belonging to another patient, or to another condition: 400, nothing inserted.
- A `taken_for_record_id` without a `taken_for`: 400.
- A common condition whose most recent answer on record is No, answered Yes on the page: sent without a record id, resolved by the node.
- Ordinary findings with several attributes: still inserted, attribute roots are `root_snomed_concept` (WIP regression).
- A single-statement `insertMany` (one medication alone) creates the procedure itself.

---

### Task 1: Generic insert takes measurement-valued and nested attributes

**Files:** Modify `db/models/patient_findings.ts`, `db/models/patient_records.ts`

**Interfaces — Produces:**
- `export type AttributeToInsert = { id?: string; root_snomed_concept: Lang['snomed_concept']; specific_snomed_concept: Lang['snomed_concept']; value: Lang['snomed_concept'] | EventValue | null; measurement?: MedicationMeasurement; attributes?: AttributeToInsert[] }`
- `export type FindingToInsert = Omit<InsertableFindingBase, 'attributes'> & { attributes: AttributeToInsert[]; notes?: string | null }`
- `insertSansDueTo` accepts findings whose `attributes` are `AttributeToInsert[]` and that may carry `notes`.
- `RecordInsertMany` gains `notes?: string | null`, written by `baseInsertMany`.

- [ ] Restore attribute root to `attribute.root_snomed_concept` (EVENT for event values); drop the duplicated `inserting_findings` CTE.
- [ ] Walk attributes recursively: each qualifies its parent; `measurement` → `patient_measurements` row in the existing measurements CTE; event → `patient_events`; `created_at = now() + n µs` in walk order.
- [ ] Run `deno task test ./test/models/patient_findings_insert.test.ts` → PASS.

### Task 2: takingMedicationAsFinding + insertTakingMedication on the generic insert

**Files:** Modify `db/models/patient_findings_taking_medication.ts`, `db/models/patient_findings.ts`, `db/models/s_expression.ts` (condition honours `record_id`). Test: `test/models/patient_findings_taking_medication.test.ts`

**Interfaces — Produces:**
- `export function takingMedicationAsFinding(taking_medication: Lang['taking_medication']): { finding: FindingToInsert; schedule_ids: string[] }`
- `export function takenForRecord(trx, { patient_id, taken_for, record_id }: { patient_id: string; taken_for: Lang['condition']; record_id?: string }): Promise<{ id: string } | undefined>`
- `TakingMedicationNodeToInsert = Lang['taking_medication'] & { id?: string; taken_for_record_id?: string }`
- Removed: standalone `insertTakingMedication`, `TakingMedicationToInsert`.

- [ ] Tests: `relates a medication to the record of the condition given by its record id` (two diabetes records, id of the older one → related to it); `cannot be taken for a record of another patient, or of another condition` (assertRejects 'The patient has no record of'); `cannot name a record without saying what it is taken for` (400). Run → FAIL.
- [ ] Implement; schedule attribute parts in order Frequency, Duration, Date treatment started. `{ every }` → Frequency with a measurement.
- [ ] Run the taking-medication tests and `due_to`, `tag_records`, `patient_history` model tests → PASS.

### Task 3: Page sends the record id

**Files:** Modify `routes/.../triage/brief_history.tsx`, `components/triage/BriefHistorySection.tsx`, `islands/triage/MedicationsSelfReported.tsx`. Test: `test/web/patients/open_encounter/triage/brief_history.test.ts`

- [ ] Schema: `taking_medications: z.object({ s_expression: sExpressionZodValidator(taking_medication), taken_for_record_id: z.string().uuid().optional() }).array().optional()`.
- [ ] Section passes `existing_conditions: { name, category, record_id }[]`: chronic conditions on record and common conditions whose most recent finding is Yes. Island keeps the chosen option's `record_id` per added medication and submits `{ s_expression, taken_for_record_id }`.
- [ ] Web test: existing medications test posts objects; new test relates a medication to a chronic condition recorded in an earlier submission, by record id.
- [ ] `deno task check` clean for touched files; run the brief history web test → PASS.
