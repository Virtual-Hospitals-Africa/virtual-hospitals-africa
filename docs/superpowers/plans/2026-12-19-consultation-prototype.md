# Consultation Prototype (Figma) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A clickable mobile prototype of the seven-step consultation workflow on a new Figma page, at full depth, matching the triage prototype's standard.

**Architecture:** Everything is built in Figma through the plugin API (`use_figma`). Local components are built first on a "Components" section, then one section of frames per step, then prototype wiring. Each task ends with screenshots reviewed against the spec and shown to Will.

**Tech Stack:** Figma MCP (`mcp__plugin_figma_figma__*`), skills `figma:figma-use` (mandatory before every `use_figma`) and `figma:figma-generate-design`; library "💟 VHA - Design System".

**Spec:** `docs/superpowers/specs/2026-12-19-consultation-prototype-design.md`

## Global Constraints

- File key `c8JSz13cub3juUJ0j415kX`. New page named `Pager App — Consultation`, placed after `Pager App — Triage` (15013:406).
- Frames are 360 wide, structured like triage frame `15854:7793`: Android status bar, Mobile Header (title "Consultation"), Steps, Screen (Content + Bottom bar), patient card pinned at the bottom.
- Step bar labels, in order: Findings, Diagnoses, Prescriptions, Orders, Clinical Notes, Request Review, Close Consultation.
- Frame names: `NN – Name (state)`; sections named `Consultation – <Step> (mobile)`.
- Only library text styles, colour variables and icon sets (ids in memory note `vha-figma-design-system`). No hardcoded colours or fonts.
- No business rules printed as copy.
- Modals and sheets are drawn inside their own frame over a dimmed screen and reached by NAVIGATE (overlay position/backdrop are read-only in the API). Sliding sheets: same instance parked low vs raised + SMART_ANIMATE. Floating layers in vertical auto-layout frames need `layoutPositioning = 'ABSOLUTE'`.
- Reuse, never redraw: Finding Modal (15929:11054 is an instance of it), Mobile Header, Steps, patient card + drawer overlay (16005:17453), Search Focused + Keyboard, Standard Buttons, Text/Search Input Field, Checkbox Row, Triage Level chip.
- One demo patient and one clinically coherent story across every frame (fixed in Task 1).
- No codebase changes. No commits unless Will asks.

## Review Focus

Things the spec implies that are easy to miss; each is pinned in the task named.

1. A modal frame with no way out. Every modal and sheet frame has working Cancel/close and Save targets. (Task 11)
2. Mock data drifting between frames (a finding on Findings that is missing from the Diagnosis evidence picker or the summary). (Tasks 4, 7, 10)
3. The patient card not opening the drawer on some frames. (Task 11)
4. Request Review's "Call someone else" missing from one of the tracker states. (Task 8)
5. Skipping Request Review leaving Close Consultation showing a referral. (Task 10)

---

### Task 1: Access, page scaffold, demo story

- [ ] Load `figma:figma-use`. Call `whoami`; if the account is not the morehumaninternet.org one, stop and ask Will to re-auth `plugin:figma:figma`.
- [ ] Inspect triage frame `15854:7793` and the Mobile Header / Steps component properties (how the step labels and active step are set) and the patient card structure. Record the component keys used.
- [ ] Create page `Pager App — Consultation` after 15013:406 with empty sections: `Components`, then one per step (0 Lead-in through 7 Close Consultation).
- [ ] Fix the demo story and write it into a text block in the `Components` section (it is the source every later task copies from):
  - Patient: Thandiwe Nkosi, Female, 14 March 1988 (38yrs), Non-urgent.
  - Clinician: Sister Jane Smith, St. Luke Clinic.
  - From triage: Cough (3 weeks), Night sweats, Fatigue, Weight loss; Temp 37.8 °C, HR 92 bpm, BP 118/76 mmHg, SpO₂ 96 %, Weight 58 kg.
  - Self-reported medication: Metformin 500 mg tablet, 1 tablet twice daily, for Type 2 diabetes mellitus.
  - Added in consultation: observation Chest crackles (right upper zone); measurement Respiratory rate 22 /min.
  - System-suggested diagnosis: Suspected pulmonary tuberculosis (evidence: cough, night sweats, weight loss). Entered diagnosis: Lower respiratory tract infection (evidence: cough, crackles, temp).
  - Prescribed: Amoxicillin 500 mg capsule, 1 capsule three times daily for 5 days, for Lower respiratory tract infection.
  - Orders: Laboratory — Sputum GeneXpert MTB/RIF; Diagnostic test — Chest X-ray; Regime/therapy — Paracetamol 1 g as needed for fever.
  - Request Review recipients: Dr. Funani Dube, Pulmonologist, Gweru Provincial Hospital, 42 km, online, accepting new patients, typically responds in 5 min; Dr. Tariro Moyo, General physician, Mkoba Polyclinic, 8 km, offline, typically responds in 2 h; Gweru Provincial Hospital — TB Clinic (facility), 42 km, accepting new patients.
- [ ] Verify: `get_metadata` on the new page lists the nine sections; screenshot the story block.

### Task 2: Shared list components

Produces (component names later tasks instance): `Record Row`, `Record Details`, `Add Sheet`, `Step Screen`.

- [ ] `Record Row` — variant `Type` = Finding | Measurement | Diagnosis | Medication | Order; text props `Title`, `Subtitle`, `Meta`; boolean `Suggested` (Diagnosis only, shows Confirm / Dismiss buttons and a "Suggested" chip).
- [ ] `Record Details` — title, key/value rows, `Edit` button; one variant per `Type`.
- [ ] `Add Sheet` — bottom sheet with drag handle, title, 2 or 3 option rows (text props `Option 1..3`, boolean `Three options`).
- [ ] `Step Screen` — list container with header (title + round "+" button), slot for rows, bottom bar with `Next →`.
- [ ] Verify: screenshot the Components section; every variant renders, no hardcoded fills (`use_figma` check that fills/text styles are bound).

### Task 3: Modal components

Produces: `Measurement Modal`, `Diagnosis Modal`, `Medication Modal`, `Order Modal / Regime`, `Order Modal / Laboratory`, `Order Modal / Diagnostic Test`. All 328 wide with Header / Body / Footer (Cancel + Save) like `Follow Ups Modal` 15897:10091.

- [ ] `Measurement Modal` — variants `State` = Empty | Searching | Filled. Fields: concept search; numeric input with read-only unit to its right.
- [ ] `Diagnosis Modal` — `State` = Empty | Searching | Evidence (this visit) | Evidence (history) | Filled. Diagnosis search; tabs "This visit" / "History"; Checkbox Rows of findings.
- [ ] `Medication Modal` — `State` = Empty | Search results | Narrowing | One schedule | Two schedules | Filled. Fields per `MedicationsSelfReported` on branch `patient-medications-self-reported`: Medications search (brands included), Form / Route / Strength (plain text when single option, select otherwise), schedule block (Dosage + Units, Frequency, Duration + unit, Start date, remove), "Add schedule", Taken for, Notes. Read the island with `git show origin/patient-medications-self-reported:islands/triage/MedicationsSelfReported.tsx` for labels.
- [ ] Three `Order Modal` components, each `State` = Empty | Filled. Look at pages 3142:39310, 1731:15924, 3142:39311 for field sets. Minimum: Regime — therapy search, instructions, duration; Laboratory — test search, specimen, urgency; Diagnostic test — test search, body site, clinical question.
- [ ] Verify: screenshot each component set; labels match the island for Medication.

### Task 4: Lead-in + Findings section

Frames: `00 – Waiting room`, `01 – Findings (list)`, `02 – Finding details`, `03 – Edit finding (modal)`, `04 – Add sheet`, `05 – Observation (modal empty)`, `06 – Observation (modal filled)`, `07 – Measurement (modal empty)`, `08 – Measurement (search)`, `09 – Measurement (filled)`, `10 – Findings (after adding)`.

- [ ] Build `00` from the mobile waiting room pattern already in the file (search page 15013:406 and 3037:34616; if none is mobile, a simple list card "Awaiting consultation" with the patient row and a `Start consultation` button).
- [ ] Build `01`–`10` from Task 2/3 components and the Finding Modal, using the story's findings exactly.
- [ ] Verify: section screenshot; findings on `10` = triage findings + chest crackles + respiratory rate.

### Task 5: Diagnoses section

Frames: `01 – Diagnoses (list)` (one suggested, none entered), `02 – Diagnosis details (suggested)`, `03 – Diagnoses (suggested confirmed)`, `04 – Diagnoses (suggested dismissed)`, `05 – Add diagnosis (modal empty)`, `06 – (search)`, `07 – (evidence, this visit)`, `08 – (evidence, history)`, `09 – (filled)`, `10 – Diagnoses (after adding)`, `11 – Diagnosis details (entered)`, `12 – Edit diagnosis (modal)`.

- [ ] Build; verify by section screenshot that evidence rows are the Task 4 findings verbatim.

### Task 6: Prescriptions section

Frames: `01 – Prescriptions (list)` (Metformin, "Self-reported"), `02 – Medication details`, `03 – Add medication (modal empty)`, `04 – (search results)`, `05 – (narrowing)`, `06 – (one schedule)`, `07 – (two schedules)`, `08 – (filled)`, `09 – Prescriptions (after adding)` (Metformin "Self-reported" + Amoxicillin "Prescribed today", one unsplit list), `10 – Edit medication (modal)`, `11 – Stop medication (confirm)`.

- [ ] Build; verify the row subtitle carries schedule + origin and that there are no group headings.

### Task 7: Orders + Clinical Notes sections

Orders frames: `01 – Orders (empty)`, `02 – Add sheet`, `03/04 – Regime (empty/filled)`, `05/06 – Laboratory (empty/filled)`, `07/08 – Diagnostic test (empty/filled)`, `09 – Orders (after adding)`, `10 – Order details`, `11 – Edit order (modal)`.

Clinical Notes frames: `01 – Summary` (read-only cards: Findings, Diagnoses, Prescriptions, Orders, each listing the story's items; scrolls), `02 – Summary (scrolled)`.

- [ ] Build; verify the summary matches Tasks 4–7 item for item.

### Task 8: Request Review — search and urgent call

Produces components: `Recipient Card` (name, role, facility, distance, online dot, accepting chip, typical response), `Request Tracker` (variant `State` = Sent | Seen | Reviewing | Call confirmed | Appointment confirmed | Orders received | Unavailable | Denied; text prop `Timer`).

Frames: `01 – Request review (start)` (search + "Skip" + suggested recipients), `02 – Search focused`, `03 – Results (people)`, `04 – Results (facilities)`, `05 – Results (specialties)`, `06 – Recipient details`, `07 – Choose ask (sheet)` (Urgent video call, Schedule video call, Chart review, In-person referral), `08 – Urgent call (reason)`, `09 – Urgent (sent)`, `10 – (seen)`, `11 – (reviewing)`, `12 – (call confirmed)`, `13 – Google Meet` (reuse page 14440:387 imagery), `14 – (unavailable)`, `15 – Back in consultation (after call)`.

- [ ] Build components then frames. `09`–`12` and `14` each show `Call someone else`. `09`–`11` show the countdown from 3:00.
- [ ] Verify: screenshot; "Call someone else" present on 09, 10, 11, 12, 14.

### Task 9: Request Review — scheduled call, chart review, in-person

Produces component: `Slot Picker` (day strip spanning several days + time chips).

Frames: Scheduled `20 – Pick a time`, `21 – Reason`, `22 – Awaiting confirmation` (Keep in room / Move to waiting room), `23 – Confirmed`, `24 – Denied`, `25 – Notification (answer arrived)`. Chart review `30 – Reason`, `31 – Sent`, `32 – Seen`, `33 – Reviewing`, `34 – Orders received`, `35 – Unavailable`. In-person `40 – Urgency + reason`, `41 – Book a slot or send without`, `42 – Pick a time`, `43 – Awaiting confirmation`, `44 – Confirmed`, `45 – Denied`.

- [ ] Build; verify by screenshot against the spec's state list for step 6.

### Task 10: Close Consultation section

Component: `Discharge Note Block`. Frames: `01 – Close consultation (all settled)`, `02 – (request pending — patient to wait for a response)`, `03 – (call or appointment booked)`, `04 – (request denied)`, `05 – (skipped review — no referral block)`, `06 – Closed` (confirmation back in the app).

- [ ] Build; verify diagnoses listed are only confirmed/entered ones, prescriptions and orders match the story, and `05` has no referral block.

### Task 11: Prototype wiring

- [ ] Set the flow starting point on `00 – Waiting room`, flow name `Consultation`.
- [ ] Wire with `use_figma` reactions: `Next →` to the next step's first frame; step bar items to each step's list frame; rows → details; Edit → edit modal; "+" → sheet (SMART_ANIMATE) → modal; modal state progression on input taps; Save → after-adding list; Cancel/close → the frame it came from; patient card → OPEN_OVERLAY 16005:17453 on every frame; Request Review branches per Tasks 8–9; Skip → Close Consultation `05`; tracker frames advance with AFTER_TIMEOUT (≈1.5 s each) and `11` also times out to `14`.
- [ ] Verify with `get_interaction_context` per section: every frame has at least one outgoing interaction; every modal/sheet frame has both a dismiss and a forward target; every frame has the drawer overlay interaction. List any frame failing these and fix.

### Task 12: Full review and hand-off

- [ ] Screenshot every section; check against the spec section by section (states lists) and the Global Constraints; fix gaps.
- [ ] Send Will the page link, the section screenshots and a short list of builder's calls made along the way. Call `send_feedback` if any Figma tool needed a workaround.
