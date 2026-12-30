# Consultation Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A health worker can take a patient through all seven consultation steps and close the consultation, on pages that follow the Figma prototype.

**Architecture:** Server-rendered pages nested under each step's route, with forms posting to zod-validated `postHandler`s. Findings and diagnoses use the existing record models. Prescriptions, orders and reviews read fixed data from `db/models/dummy/`, behind functions shaped like models, so real models replace them without touching pages.

**Tech Stack:** Deno, Fresh 2, Preact and Signals, Tailwind, Kysely, zod.

**Spec:** `docs/superpowers/specs/2026-12-27-consultation-workflow-design.md`

## Global Constraints

- No schema changes, codegen or database rebuilds.
- Step keys keep their names. Only titles change.
- Dummy data never appears in the patient drawer, and a dummy form says its entry was not saved.
- No business rules as copy.
- Desktop keeps the sidebar and drawer. Mobile gets triage's compact layout.
- Repo rules in `.cursor/rules/shared/`: snake_case data, no `as` upcasts, no array indexing, no `await` in loops, signals over `useState`, islands only where hooks are needed.
- Web tests assert on rendered DOM, and never on exactly one diagnosis per concept.
- Will has not asked for commits, so tasks end at green tests.

## Review Focus

- A nested page (`findings/:record_id`) opened for another patient's record: 404. Test in Task 2.
- Systolic blood pressure entered without diastolic: 400 and nothing saved, because `findAndCombineBloodPressure` throws on every later page. Test in Task 2.
- Certainty saved unchanged: no new record. Test in Task 3.
- A rule firing on a concept the health worker already assessed: their certainty stands. Test in Task 3.
- Closing with earlier steps incomplete: sent to the incomplete step, encounter stays open. Test in Task 1.

## Files

`R` is `routes/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/consultation`.

| Path | Responsibility |
|---|---|
| `R/<step>.tsx` | The step's list page and its Next |
| `R/<step>/...` | Details, add and edit pages for the step |
| `components/consultation/` | `StepHeading`, `BackLink`, `DetailRows`, `CertaintyPill`, one file per step's list and details |
| `islands/consultation/` | Search modals, diagnosis form, review tracker |
| `db/models/dummy/{prescriptions,orders,review_requests}.ts` | Fixed data |
| `shared/consultation/review_progress.ts` | Progress from elapsed time |
| `test/web/patients/open_encounter/consultation/_setup.ts` | `setupConsultation()` |

---

### Task 1: Get through it

**Files:** Modify `shared/snomed_concepts.ts`, `shared/workflow.ts`, `R/close_visit.tsx`, `components/OpenEncounterWorkflowLayout.tsx`, `components/library/sidebar/Steps.tsx`, `open_encounter/_middleware.tsx`. Test: `taking_no_action.test.ts`, new `_setup.ts`.

**Interfaces, produces:**
- `CONSULTATION`, `DIAGNOSTIC_ASSESSMENT` concepts, set as the step concepts of `findings` and `diagnoses`.
- `setupConsultation(steps?)` returning `{ shcp, patient_id, patient_encounter_id, organization_id, consultationRoute(path), openEncounterRoute(path), completeStepsBefore(step) }`.
- The layout form's id is the step name on nested routes too.

- [ ] Extract `setupConsultation` from `taking_no_action.test.ts`.
- [ ] Extend that test: POST `close_visit`, expect a redirect to the waiting room with "Consultation closed", and `patient_encounters.isOpen` false. Run it, expect the `assertNotEquals` failure.
- [ ] Test: POST `close_visit` with only `findings` completed redirects to `diagnoses` with a warning and leaves the encounter open.
- [ ] Test: POST `clinical_finding` with a consultation `findings` referer, then GET `findings` responds 200 and shows the finding.
- [ ] Fix `close_visit` with `postHandler`, `assertAllPriorStepsCompleted`, `completeLastStep`, `patient_encounters.close`.
- [ ] Titles: "Clinical Notes", "Request Review", "Close Consultation". Mobile: "Notes", "Review", "Close".
- [ ] `compact_mobile = workflow === 'triage' || workflow === 'consultation'`.
- [ ] Run the consultation and triage web tests and `deno task check`.

### Task 2: Findings

**Files:** Modify `R/findings.tsx`. Create `R/findings/[record_id].tsx`, `R/findings/measurement.ts`, `routes/app/snomed/consultation-findings.ts`, `components/consultation/{FindingGroups,FindingDetails}.tsx`, `islands/consultation/AddFinding.tsx`. Test: `findings.test.ts`.

**Interfaces, produces:** `StepHeading({ title, add })`, `BackLink({ href, children })`, `DetailRows({ rows })`; `POST findings/measurement` taking `{ vital, value, diastolic? }`.

- [ ] Tests: consultation and triage findings render in separate groups, each pill linking to its details. Details show recorded by, during, at and date. Edit shows only on the viewer's own record. Another patient's record is 404. Posting temperature 38.2 shows on the list. Systolic without diastolic is 400.
- [ ] Search returns the warning signs search plus the vitals in `VITAL_MEASUREMENTS_UNITS` whose name matches, labelled "Observable entity". Blood pressure is one result asking for both values.
- [ ] A finding opens the existing `FindingModal` and posts to `clinical_finding`. A vital opens the measurement form.
- [ ] Edit returns to `findings?edit=<record_id>`, which opens the modal, so the referer still ends in the step.
- [ ] Routine measurements and negative findings are collapsed groups.

### Task 3: Diagnoses

**Files:** Modify `db/models/diagnoses.ts`, `db/models/rule_effects.ts`, `db/models/system_diagnosis_rules.ts`, `R/diagnoses.tsx`. Create `R/diagnoses/{add,[record_id],[record_id]/edit}.tsx`, `components/consultation/{DiagnosisList,DiagnosisDetails,CertaintyPill}.tsx`, `islands/consultation/DiagnosisForm.tsx`. Test: `diagnoses.test.ts`, `test/models/diagnoses.test.ts`.

**Interfaces, produces:**
- `diagnoses.getWithHistory(trx, { encounter, health_worker_id })`: each current diagnosis with `history`, newest first.
- `diagnoses.insertByHealthWorker(trx, { patient_id, patient_encounter_id, patient_age_determination, employment_id, procedure_id, snomed_concept, certainty, evidence_record_ids })`.

- [ ] Model tests: insert writes the evidence relations and an `EvaluationAdded` event. `replacesPresentDiagnosis` is false for a health worker's diagnosis made in this encounter. `insertImprobable` returns a message, not an assertion error, when the possible diagnosis has no `rule_id`.
- [ ] Web tests: add a probable diagnosis with evidence and see both. Change possible to probable and see possible struck through. Saving unchanged makes no record. Evidence from another patient is 400.
- [ ] Certainty colours: definite green, probable teal, equivocal blue, possible purple, improbable grey.
- [ ] Evidence tabs "This visit" and "History" list real records as checkboxes.

### Task 4: Prescriptions and orders

**Files:** Create `db/models/dummy/{prescriptions,orders}.ts`, `R/prescriptions/...`, `R/orders/...`, search routes under `routes/app/dummy/`, matching components. Modify the two step pages. Test: `prescriptions.test.ts`, `orders.test.ts`.

**Interfaces, produces:** `prescriptions.findAll/getById/search`, `orders.findAll/getById/search(type)`, async and taking `trx` first, as models do.

- [ ] Tests: the list shows dummy prescriptions with the patient's real self-reported medications. Details, add, edit and stop each respond. A valid POST returns to the list with a not-saved message and the list unchanged. An invalid one is 400. The drawer contains no dummy item.
- [ ] Orders: "+ Add" offers Regime / therapy, Laboratory and Diagnostic test, each with its own search and form fields.

### Task 5: Clinical notes

**Files:** Modify `R/clinical_notes.tsx`. Create `components/consultation/ConsultationSummary.tsx`. Test: `clinical_notes.test.ts`.

- [ ] Test: findings, diagnoses with "was possible" where changed, prescriptions and orders all show, and nothing is editable.

### Task 6: Request review

**Files:** Create `db/models/dummy/review_requests.ts`, `shared/consultation/review_progress.ts`, `R/request_review/...`, `islands/consultation/ReviewTracker.tsx`. Modify `R/request_review.tsx`. Test: `request_review.test.ts`, `test/shared/review_progress.test.ts`.

**Interfaces, produces:**
- `ReviewRequest = { type: 'urgent_video_call' | 'scheduled_video_call' | 'chart_review' | 'in_person', recipient_id, slot?, sent_at }`, carried in the query string.
- `reviewProgress(request, now): { steps, outcome: 'waiting' | 'confirmed' | 'declined' | 'unanswered' }`.

- [ ] Unit tests: every type reaches its confirmed outcome, the declining recipient declines, the silent one is unanswered after 3 minutes, a future `sent_at` is waiting.
- [ ] Web tests: search, recipient, request and tracker for each type. Skip, "Ask someone else", "Move to waiting room" and "Join call" go where they say.
- [ ] Next carries the request's query string to `close_visit`.

### Task 7: Close

**Files:** Modify `R/close_visit.tsx`. Create `components/consultation/DischargeNotes.tsx`. Test: `close_visit.test.ts`.

- [ ] Tests: each of the five first blocks (advice, waiting, appointment, declined, none) renders for its query string. A malformed query string renders the skipped version. Closing works from each.
- [ ] Run the whole consultation and triage web suites, `deno task check` and `deno fmt`, then look at every page at 390px and desktop.
