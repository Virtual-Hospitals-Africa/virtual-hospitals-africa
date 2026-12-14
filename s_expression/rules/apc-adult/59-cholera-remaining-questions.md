# Page 59 – Cholera: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** Before: a 2-item cholera task on every diarrhoea (the same
  2 items page 58 asks) and a 12-item dehydration task on cholera. Now: Q1 (6 items) on cholera, and
  Q2 (3 items) only on Q1's No, following the arrows.
- **Cholera likely is diagnosed on page 58.** The first bullet here is page 58's red-box bullet.
  Page 58 asks watery diarrhoea and the outbreak area for every diarrhoea and holds the one probable
  cholera rule; this page's duplicate task and rule are removed. The dehydration tasks open on
  `(active Cholera)`.
- **Drowsy/decreased consciousness/confused come from the consciousness assessment** in the vitals
  (reacts to voice, confused, reacts to pain, unresponsive), so `Drowsy`, `Decreased level of
  consciousness` and `Acute confusion` are no longer asked.
- **Q1 = No is written with answers that exist**: `Mentally alert` on the consciousness assessment,
  a recorded No for difficulty breathing and weak pulse, and `any2` of Nos over the three "≥ 2 of"
  groups (at most one present). Before, it needed a No to `Drowsy`, `Decreased level of
  consciousness` and `Acute confusion`; the vitals never record those Nos.
- **Q1 = Yes → probable `Severe dehydration`** (new), and Urgent on `(active Severe dehydration)`
  with cholera. Before, Q1 = Yes was seven per-sign Urgent rules and no diagnosis, because the page
  says "manage as severe dehydration", not "likely". The diagnosis tells the health worker which
  management box applies and lets one priority rule carry it. See the questions below.
- **Q1 = No → Q2 = Yes → probable `Moderate dehydration`** ("Some dehydration likely", red box 1),
  then `Urgent: cholera with some dehydration`.
- **"Unable to drink (or drinking poorly)"** is one group, `Unable to drink` or `Difficulty
  drinking`, counted once inside the `any2`.

## Fires more or less often than before

- **Less often:** a `Drowsy`, `Decreased level of consciousness` or `Acute confusion` finding
  recorded elsewhere no longer makes severe dehydration; the consciousness assessment does.
- **More often:** Q2 and some dehydration now open once the patient is alert on the consciousness
  assessment and the Q1 answers say No; before, they also needed Nos that the vitals never record.
- **Unchanged:** Urgent for severe dehydration (now through the diagnosis) and for some
  dehydration.
- Cholera itself now comes from page 58 without page 59's 5-day check on the exposure (see page 58).

## Could not model

- **Red box 4 and the hourly reassessment.** The language cannot tell a reassessment after ORS from
  the first assessment. Not encoded, so the rules fire **less often** than the page intends for
  patients who do not improve.
- **Red box 3** (reassess every 15–30 minutes) is a response to treatment plus management.
- **"Dehydration unlikely"** has no form in the language.
- **Fingerprick glucose < 3 (< 4 if diabetes) ↻ 19** is left to page 19 (glucose is a vital).
- **Transport/discharge, ciprofloxacin criteria, stool specimen, isolation and notification** are
  management.

## SNOMED gaps

- **"Drinking poorly":** `Difficulty drinking`.
- **"Thirsty":** `Increased thirst` (also on pages 57 and 58).
- **"Some dehydration":** `Moderate dehydration` (VHA's "Some Dehydration" warning sign).
- **"Severe dehydration":** `Severe dehydration` (disorder).
- **"Dry mouth":** `Xerostomia`.
- **"Weak pulse":** `Weak arterial pulse`. `Thready pulse` is not a descendant of it.
- **"Drowsy/confused":** the consciousness-assessment concepts; "alert" is `Mentally alert`.

## Checker issues left in place

- None.

## Questions for a clinician

- Is a probable `Severe dehydration` diagnosis right for "manage as severe dehydration and refer
  urgently" (new in this pass), or should it stay a priority only?
- Is the consciousness assessment (reacts to voice or worse, or confused) the right reading of
  "drowsy/decreased consciousness, confused"?
- Should severe dehydration in cholera be Urgent, as written, or Very urgent / Emergency?
- Is "some dehydration" better recorded as `Moderate dehydration`, `Mild dehydration`, or the
  general `Dehydration`?
- How should the hourly reassessment (red box 4) be represented once the app can record
  reassessment after treatment?
