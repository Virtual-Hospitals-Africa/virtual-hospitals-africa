# Consultation workflow, first pass: design

Date: 2026-12-27
Status: approved by Will, 2026-12-27

Figma: "Pager App — Consultation", page 16021:53 of `c8JSz13cub3juUJ0j415kX`.
Prototype spec: `2026-12-19-consultation-prototype-design.md`.

## Intent

A health worker can take a patient from the waiting room through all seven
consultation steps and close the consultation, on pages that follow the Figma
prototype. Where no model exists yet, the routes exist and return dummy data.

## Approaches

- **Fixed dummy data (chosen by Will).** Every patient sees the same sample
  prescriptions, orders and reviewers. Forms validate and submit, and the list
  does not change. Least code to throw away.
- **Additions kept in server memory.** Demos better, lost on restart, and all of
  it is deleted once the models exist. Rejected.

## What is real and what is dummy

| Step | Real | Dummy |
|---|---|---|
| Findings | List, details, add, edit, measurements we have units for | none |
| Diagnoses | List, details, add, change certainty, evidence | none |
| Prescriptions | Self-reported medications | Prescribing, editing, stopping |
| Orders | none | Everything, with the three searches |
| Clinical Notes | Findings, diagnoses, self-reported medications | Prescriptions, orders |
| Request Review | Move to waiting room | Recipients, slots, progress, video call |
| Close | Closing the encounter | Prescription, order and review blocks |

## Decisions

- Step keys keep their names (`close_visit`), only their titles change.
- Findings recorded in consultation belong to the SNOMED procedure
  "Consultation" (11429006), diagnoses to "Diagnostic assessment" (165197003).
- Changing a certainty records a new diagnosis of the same concept. The latest
  is current; the one before it is shown struck through.
- A diagnosis a health worker recorded in this encounter is not replaced by the
  rules. One from an earlier encounter can be, as today.
- Dummy data is shown only on the consultation pages, never in the patient
  drawer. A dummy form says its entry was not saved.
- Review progress is worked out from the time the request was sent, carried in
  the URL. One dummy recipient never answers and one declines.
- "Join call" goes to the after-call page. No Google Meet is created.
- Notes and reasons are plain text areas.
- Desktop keeps the sidebar and drawer. Mobile gets triage's compact layout.
- No business rules as copy.

## Not in this pass

Rich text with record pills, prescription and order models, the receiving side
of a review, sending discharge notes, measurements without known units, a
screen for tasks that new findings raise.
