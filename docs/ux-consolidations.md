# UX consolidations

Which shared component to reach for, and what is still duplicated. It began as an audit of what the consultation workflow (PR #1382) built that we already had, or built more than once.

## What to use

| For                                                      | Use                                                            |
| -------------------------------------------------------- | -------------------------------------------------------------- |
| A modal, or choices rising from the bottom of the screen | `islands/StandardModal.tsx`, `islands/Sheet.tsx`               |
| The footer of a modal that saves a record                | `components/library/modals/CancelSave.tsx`                     |
| Confirming something that takes effect at once           | `islands/ConfirmModal.tsx`                                     |
| Searching for one thing to add                           | `islands/SearchModal.tsx`                                      |
| Posting from a modal                                     | `islands/useSave.ts`                                           |
| A button in the bar at the bottom of a step              | `components/library/StepButton.tsx`                            |
| The title of a step's page, or the link back from one    | `components/library/StepHeading.tsx`, `BackLink.tsx`           |
| A white block on a page                                  | `components/library/OutlinedCard.tsx`                          |
| A list of things leading to their details                | `components/library/RecordRow.tsx`                             |
| The details of a record, or of anything else             | `components/library/RecordPanel.tsx`, `DetailsPanel.tsx`       |
| A section that expands                                   | `components/library/Disclosure.tsx`                            |
| Tabs within a page                                       | `components/library/TabList.tsx`                               |
| A coloured pill                                          | `components/library/Badge.tsx`, `components/PriorityBadge.tsx` |
| Choosing one of a few pills                              | `islands/form/inputs/pill_radios.tsx`                          |
| Checking several of a list                               | `components/library/CheckboxList.tsx`                          |

## Still to do

### One medication row

Wait until prescriptions save real data, since the sample data lacks the fields this needs.

- **Now:** `MedicationList`, in `components/consultation/Medications.tsx`
- **Use:** `components/library/MedicationRow.tsx`
- **Edit:** let `RecordRow` titles be more than text
- **People would notice:** prescriptions gain the form icon and detail lines

### One set of schedule fields

Wait for real prescriptions here too.

- **Now:** `ScheduleFields`, in `islands/consultation/AddPrescription.tsx`
- **Use:** `useSchedules`, `ScheduleFields` and `AddSchedule` from `islands/medication/Schedule.tsx`
- **Edit:** allow future start dates, required fields and an id prefix, and map its end date to a duration
- **People would notice:** prescriptions gain custom frequencies, totals and removing a schedule

### The complaint recorder's dialog

`islands/chief-complaint/RecordDialog.tsx` is not a `StandardModal`. Its X should cancel the recording, and cancelling isn't implemented yet. Only the parked route `zzchief_complaint.tsx` uses it.

## Looked alike, but keep separate

- **`library/Tabs` and `TabList`:** links between pages against tabs within one.
- **`PainLevelSelect` and `PillRadios`:** pain level can be deselected and is specific to pain.
- **`Calendar` and `SlotPicker`:** a month of links against a choice of times.
- **`ReferralRecipients` and `ReviewTracker`:** a list of people against a timeline.
- **`Person` and `ReviewerCard`:** revisit once reviewers are real employees.
- **`AsyncSearch` and `SearchModal`:** a dropdown against a list on the page. They already share `useAsyncSearch`.
