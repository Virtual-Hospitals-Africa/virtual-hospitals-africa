# Consultation interactive prototype (Figma) — design

Date: 2026-12-19
Status: awaiting approval

## Intent

Build a clickable mobile prototype of the consultation workflow in the
Figma file "💜 VHA - UI for All Modules", to the standard of the existing
triage prototype (section "Triage – Warning Signs (mobile)", 15854:7792).

Consultation is not finished in the codebase: most step pages are `TODO`
stubs. The prototype therefore defines how consultation *should* work. It
is the reference the pages will later be built from, and the async
referral prototype (a separate, later project) picks up from its Request
Review step.

## Who and when

Consultation follows triage and is generally for non-urgent cases. The
patient arrives with findings and vital measurements already recorded in
triage. A senior nurse at the clinic (or a doctor, if one is on staff)
picks the case up from the waiting room and works through seven steps.
This visit and the patient's history are always available in the patient
drawer.

## Goals

- Every one of the seven consultation steps drawn at full depth: every
  state, every modal, every branch (approach A below).
- Request Review designed for the first time, covering four kinds of ask.
- Reusable Figma components for everything that repeats.
- Clickable end to end from the waiting room pick-up to the closed
  consultation.

## Non-goals

- The receiving side of a request (what the specialist or reviewing
  doctor sees). That is the referral prototype.
- Desktop layouts.
- Any change to the codebase.
- Redesigning triage, the patient drawer, or the Finding modal.

## Anti-goals

- Printing business rules as screen copy. Things that happen in the
  background (what gets attached to a request, how units are chosen, how
  diagnoses are suggested) are not explained on screen.
- A second, divergent design for something that already exists (Finding
  modal, medication form, patient drawer, mobile header, step bar).

## Constraints

- Figma file key `c8JSz13cub3juUJ0j415kX`; components and variables come
  from the published library "💟 VHA - Design System". Use its text
  styles, colour variables and icon sets, never hardcoded values.
- Frames are 360 wide Android frames built like the triage ones: status
  bar, Mobile Header, Steps bar, Screen (Content + Bottom bar), patient
  card pinned at the bottom which opens the drawer.
- Overlay position and backdrop cannot be set through the plugin API.
  Modals and bottom sheets are therefore drawn inside their own frame
  (dimmed screen behind) and reached with navigation, as triage does;
  sliding sheets use the same sheet instance parked low vs raised with
  Smart Animate.
- Triage-style frames are vertical auto-layout, so anything floating
  needs absolute positioning.
- Write access needs the morehumaninternet.org Figma account.

## Approaches considered

- **A. Full depth everywhere** — every step with every state. Roughly 70
  to 90 frames. Slowest, with some repetition of the list-plus-modal
  pattern. **Chosen by Will**, because the modals differ enough from step
  to step that each needs to be drawn properly.
- **B. One patient story, deep only where new** — one scripted case end to
  end, one filled modal per step, full depth only on Request Review.
  About 40 to 50 frames. Rejected: leaves dead-end branches and
  under-draws the modals.
- **C. Request Review only** — about 25 frames. Rejected: cannot demo a
  consultation.

## The demo patient (builder's call, stated here)

The triage prototype's patient (Lukman Mohammed, Emergency burn) does not
fit a non-urgent consultation. Use a new adult patient triaged
Non-urgent, with a plausible primary-care story that exercises every
step: a few findings from triage, vitals, one self-reported medication,
one system-suggested diagnosis, one that the nurse adds, and a reason to
ask for outside input. Mock content should be clinically coherent across
every frame (same findings, same values, same names).

## The steps

Step bar labels: Findings, Diagnoses, Prescriptions, Orders, Clinical
Notes, Request Review, Close Consultation.

Steps 1 to 4 share one pattern:

```
[ list of what is there so far ]   tap a row → details → Edit
                               ( + ) → bottom sheet (pick a type) → modal
```

### 0. Lead-in

Waiting room with the patient awaiting consultation; tapping picks up the
case and lands on Findings.

### 1. Findings

- List of findings accumulated so far (from triage and this
  consultation), observations and measurements together.
- Tap a row: its details. Edit opens the existing Finding modal
  (component "Finding Modal" in the triage section), reused as is.
- "+" slides up a bottom sheet: Observation or Measurement.
  - Observation → Finding modal.
  - Measurement → new **Measurement modal**: search for the concept,
    enter a number; the unit sits read-only beside the input and comes
    from the chosen concept.
- States: populated list, row details, edit, sheet, each modal empty /
  searching / filled, list after adding.

### 2. Diagnoses

- List of diagnoses so far; system-suggested and health-worker-entered in
  one list, visibly distinguishable.
- Tap a row: details including its supporting findings. Edit available.
- Builder's call: a system-suggested diagnosis carries Confirm and
  Dismiss on its row and in its details (the existing Doctor Review
  frames already use Confirm / Modify / Reject). Only confirmed and
  entered diagnoses reach the discharge notes. Edit on any diagnosis
  changes its supporting findings.
- "+" opens the **Diagnosis modal**: select the diagnosis, then tick the
  findings (from this visit or from history) that are evidence for it.
- States: list, details, edit, modal empty / diagnosis search / evidence
  picking (this visit, history) / filled, list after adding.

### 3. Prescriptions

- One list holding both the medications the patient already takes and
  those prescribed in this visit, not split into groups (decided by
  Will). The text under each medication gives its schedule(s) and says
  whether it is self-reported or prescribed.
- "+" prescribes. Builder's call: in the modal "Taken for" offers this
  visit's diagnoses and the start date defaults to today; an existing
  medication can be changed or stopped from its row, and that appears in
  the discharge notes.
- "+" opens the **Medication modal**. Its fields follow the
  `MedicationsSelfReported` island on branch
  `patient-medications-self-reported` (PR 1351): medication search that
  also returns brands; form, route and strength shown as plain text when
  only one option exists and as a select otherwise; one or more
  schedules (dosage + units, frequency, duration + unit, start date);
  "Taken for"; notes.
- States: list, modal empty / search results / narrowing form and
  strength / one schedule / two schedules / filled, list after adding,
  row details and edit.

### 4. Orders

- List of outstanding orders.
- "+" slides up a bottom sheet: Regime/therapy, Laboratory, Diagnostic
  test. Each opens its own modal, drawn separately because their fields
  differ. Field sets are the builder's call, guided by the older desktop
  pages "🔴 Regime/Therapy (Orders)", "🟡 Diagnostic Tests" and "🔴 Point
  of care tests" in the same file.
- States: list, sheet, each of the three modals empty and filled, list
  after adding, row details and edit.
- Builder's call: orders are placed only; entering results or marking
  them done is outside this prototype.

### 5. Clinical Notes

For now, a read-only summary of this encounter: what was found,
diagnosed, prescribed and ordered, from triage through consultation
(decided by Will). There is no note-writing affordance on the other
steps.

### 6. Request Review

Optional. The health worker can skip it and go straight to Close
Consultation. Triage's Route Patient page is the starting inspiration;
the difference is that here the health worker can look beyond their own
facility.

**Finding someone.** One search across facilities, individual health
workers and specialties. Each result shows how far away the facility is,
whether the office is online, whether they are accepting new patients,
and how fast they typically respond.

**Four asks.** Decided by Will: the two video paths. Best-effort by the
builder: chart review and in-person referral.

1. **Urgent video call.** The patient stays in the room. After sending,
   the health worker watches the request progress: sent → seen → case
   being reviewed → video call confirmed (or not). On confirmation they
   are dropped into Google Meet with that person. If the request is not
   honoured within 3 minutes, the person shows as unavailable. "Call
   someone else" is always available and restarts the search.
   Builder's call: an explicit decline looks the same as unavailable.
2. **Scheduled (non-urgent) video call.** Same search, then book a time
   from the recipient's availability. Their office confirms or denies.
   While waiting, the health worker chooses to keep the patient in the
   room or move them back to the waiting room.
   Builder's call: if the patient went back to the waiting room, the
   answer arrives as a notification that reopens the consultation at
   this step.
3. **Chart review, no call** (best effort). Pick a person or facility,
   write the reason, send. Same progress tracker, ending in "orders
   received" rather than a call. What comes back shows up in Orders and
   the Clinical Notes summary, attributed to the reviewer. Patient stays
   or returns to the waiting room.
4. **In-person referral** (best effort). Pick a facility or specialist,
   choose urgency, give a reason, then either book a slot or send
   without one. The facility confirms or denies. The where, when and
   what to bring flow into the discharge notes.

For all four, the visit's findings, diagnoses and orders travel with the
request without the health worker assembling them; they only write the
reason.

**Recipients** (builder's call). A request goes to exactly one
recipient at a time; "Call someone else" replaces that recipient. When
the health worker picks a facility or a specialty rather than a named
person, the request goes to that office and the tracker shows the person
who picks it up once they have seen it. The 3-minute limit applies to
the request.

**Progress tracker** (builder's call). One timeline per request, built
on what the code already records for a referral recipient
(`islands/referral/ReferralRecipients.tsx`: not seen yet, seen, busy,
reviewing chart, chart reverted). Mapping:

| Code state | Shown as | Applies to |
|---|---|---|
| not seen | Sent | all four asks |
| seen | Seen | all four |
| reviewing | Reviewing case | all four |
| busy | Unavailable (same screen as timeout and decline) | all four |
| reverted | Orders received | chart review only |
| (new) | Call confirmed / Appointment confirmed / Denied | video calls, in-person |

After a call or a returned review, the health worker is back in the
consultation to finish it.

States: empty search, typing, results by facility / person / specialty,
recipient details, choosing the ask, each ask's form, sent, each tracker
state, the 3-minute timeout, unavailable, call confirmed, Google Meet
hand-off, slot picker, awaiting confirmation with the keep-or-move
choice, confirmed, denied, orders received, skip.

### 7. Close Consultation

Named "Close Consultation", not "Close Visit" (decided by Will): closing
ends this consultation, and another workflow may start later from what
comes back.

System-generated discharge notes with instructions for the patient,
matching one for one what the health worker declared during the
consultation (diagnoses, prescriptions, orders, any referral or booked
call). Confirming closes the consultation and returns to the app with a
confirmation.

The consultation can be closed while a scheduled call, chart review or
in-person referral is still unanswered (decided by Will). The copy then
makes clear the patient is to wait for a response, and the notes show
what is pending or booked. Builder's calls: the slot picker spans days;
the prototype ends at "confirmed" for a scheduled call (joining it later
is out); an urgent video call must resolve before closing, since the
patient is in the room.

States: everything settled, a request pending, a call or appointment
booked, a request denied, closed confirmation.

## Reusable components to create

Record row (finding / diagnosis / medication / order variants), record
details view, "+" bottom sheet, Measurement modal, Diagnosis modal,
Medication modal, three Order modals, recipient card, request progress
tracker, slot picker, discharge note block. Reuse: Finding Modal, Mobile
Header, Steps, patient card and drawer, Search Focused + Keyboard,
Standard Buttons, Text/Search Input Field, Checkbox Row, Triage Level
chip.

## Where it goes

A new page "Pager App — Consultation" next to "Pager App — Triage" and
"Pager App — Referral", one section per step, frames named
`NN – Name (state)` like triage. Local components live in a "Components"
section on that page.

## Left to the builder

- Exact frame count and ordering inside each section.
- Mock content, within the demo-patient brief above.
- Field sets of the three Order modals.
- Visual treatment of system-suggested vs entered diagnoses, and of the
  progress tracker.
- Whether a state is a separate frame or a component variant swapped
  with "Change to".
- Build order and batch size; show Will screenshots after each batch.

## After this

The referral prototype (sender hand-over from triage, and the receiving
doctor's side that today exists as "Referral – Doctor Review (mobile)")
is a separate project, brainstormed once this design is approved.
