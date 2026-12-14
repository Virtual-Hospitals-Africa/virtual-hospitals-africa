# Page 88 – Drug rash: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).**
  - **Gate:** page 82 asks every skin complaint about a generalised rash (`Generalized rash`); this
    page asks about a new medication (1 item) on every generalised rash; a new medication within 3
    months makes drug rash possible. Pages 84 (drug rash likely → 88) and 87 (consider drug rash →
    88) hand off here; page 87's own drug-rash rule was removed.
  - **Severity task: 20 → 12 items.** It now leaves out the markers already recorded before the
    follow-ups appear: vomiting, diarrhoea and fatigue (common symptoms), abdominal pain (warning
    sign), temperature and BP (vitals), and shock (`(active (condition Shock))`, which takes a
    recorded Shock or the probable shock of pages 16, 18 and 30, built on footnote 1's signs).
    "Unwell, malaise" is now one question, `Malaise` (its synonyms include "feels unwell"), instead
    of `Malaise` and `Generally unwell`. The fixed drug eruption question moved to its own task
    (the approach section, not the red box) and is now one item (page 85's dark round macule)
    instead of two.
  - **Why 12 is left above 8:** every remaining item is a stand-alone red-box marker of severity
    ("drug rash and any of"), so none can gate another, and the brief says not to drop a red-box
    sign to hit the count. The checker counts the task as "open" because its trigger is an `or`;
    it opens only on a drug rash (recorded, possible or probable), never straight from the
    complaint.
  - **Trigger now includes a probable drug rash.** Page 84's "drug rash likely" rule and this
    page's "suspect" rule fire on the same answer (new medication), and only the higher certainty is
    inserted, so a trigger on `possible` alone would never open for page 84's patients. The task,
    the fixed drug eruption rule and every Urgent rule use
    `(or (clinical_finding Eruption caused by drug) (diagnosis … possible) (diagnosis … probable))`.
  - **Urgent rules:** one per red-box bullet (13, down from 22 per-concept rules); each bullet's
    concepts are `or`-ed. Difficulty breathing also accepts the recorded `Dyspnea` common symptom.
- **Presenting complaint.** "Drug rash" is `Eruption caused by drug` (disorder). It is not a recorded
  common symptom or warning sign.
- **Suspect drug rash** (`possible`): `Generalized rash` **and** `(<= (onset (clinical_finding New medication
  commenced)) (time_ago 3 months))`. The time comparison uses `<=`, per the decision for all pages
  ("within" → `<=`). A small task, `Check for new medication in generalised rash`, asks about new
  medication whenever a generalised rash is recorded, so that the finding exists for the rule to use.
- **Shock/SBP < 80** is encoded as `(active (condition Shock))` **or** systolic BP < 80. The
  probable serious-drug-reaction rule takes only SBP < 80 (shock is no longer asked here, and the
  checks require a probable rule's evidence to be asked in the same file).
- **BP < 90/60 added to the urgent rule.** The red box doesn't list it, but footnote 2 (markers of
  severity) does, and box 2 ("Patient unwell or markers of severity² → Stop all medication. Give
  urgent attention as above") sends those patients to the same urgent care. Encoded as systolic < 90
  **or** diastolic < 60 (Will's convention).
- **Involves mouth, eyes or genitals** is encoded as `Eruption caused by drug` with `finding_site`
  `Mouth region structure`, `Eye region structure` and `Genital structure`. All three were confirmed to resolve.
- **Blisters, peeling or raw areas** are `Blister of skin`, `Peeling of skin` and `Denuded skin` (for raw areas).
- **Unwell, malaise, fatigue, body pain** are `Malaise`, `Fatigue` and `Generalized aches and pains`.
- **Serious drug reaction likely** (`probable`, from page 82's red box): `Generalized rash` **and** a
  new medication within 3 months **and** any of page 82's features. It lives here, not on page 82,
  because page 82 now hands the diffuse rash to this page, and this page's severity task checks for
  every feature. Diagnosis is `Adverse reaction caused by drug`; "serious" should become the
  `Severe (severity modifier)` qualifier once `(diagnosis …)` supports qualifiers. No extra priority
  rule: the per-feature `Urgent: drug rash with …` rules already cover every feature.
- **Fixed drug eruption likely** (`probable`): drug rash (finding, possible or probable diagnosis)
  **and** `Macule of skin` with `Dark color` and `Round shape` ("dark coloured round flat spots"),
  the same question page 85 asks, so one answer serves both. Page 85 keeps its own rule for the
  localised itchy rash (macules plus exposure to a medication), outside a drug-rash context.
- The "Yes" branch box says "markers of severity¹"; footnote 1 is the shock definition, so this is
  read as footnote 2 (markers of severity), as used in the review step.
- No `measure` tasks: the only measurements the page asks for are ALT and eosinophil count (labs).

## Could not model

- **ALT and eosinophil count** ("Check ALT and eosinophil count"; "ALT or eosinophil count raised"):
  the language has no lab-value unit or observable, so these are `not_representable`. The branch only routes to
  management (discuss with MIC hotline/specialist), so no rule is lost.
- **Rash onset relative to medication start**: the page says the rash "appeared within 3 months of
  starting a new medication". The rule checks that the medication was started within the last 3
  months. It therefore misses a rash that appeared within 3 months of starting a drug begun more
  than 3 months ago, so it fires **less often** than the page intends, and it does not check that the rash
  came after the drug.
- **Fires less often (2026-12-13):** the serious-drug-reaction probable rule no longer takes a
  recorded or probable `Shock` (only SBP < 80), and no longer takes `Generally unwell` (only
  `Malaise`). The Urgent rules still take both shock forms. Markers no longer asked (vomiting,
  diarrhoea, fatigue, abdominal pain) count only if recorded at intake, which is when they are
  normally recorded.
- **Fixed drug eruption details**: "anywhere on body" and the "often start as itchy
  patches with red edges" are not encoded. The page reaches this diagnosis only on the "No" branch
  (not on ART, TB medication, co-trimoxazole or TPT). The rule does not apply that condition, so it
  fires **more often** than the page intends.
- **"Is patient on ART, TB medication, co-trimoxazole or TPT?"**: this routes management only, so it isn't modelled.
- **"Abacavir hypersensitivity reaction (AHR) likely 131"** is a cross-reference to page 131 and isn't modelled here.
- **"Review patient and result within 24 hours"** and the advice to return are follow-up/management.

## SNOMED gaps

- "Drug rash": `Drug eruption` (disorder) does not exist; used `Eruption caused by drug` (disorder).
- "Raw areas": no `Raw skin`; used `Denuded skin` (disorder).
- "Body pain": no `Body pain` (finding); used `Generalized aches and pains` (finding).
- "Unwell": no `Feeling unwell`; `Malaise` (finding) has "Feels unwell" as a synonym, so it covers
  "unwell, malaise".
- "Shock" exists only as a disorder: `Shock` (disorder).
- "Dark coloured round flat spots": there is no single concept; used `Macule of skin` (disorder)
  with `Dark color` and `Round shape` (page 85's form).

## Checker issues left in place

- None.

## Questions for a clinician

- Should BP < 90/60 (footnote 2, reached through the review step) make a drug-rash patient Urgent at
  first presentation, or only the red-box list (Shock/SBP < 80)?
- Is `Eye region structure` the right site for "involves eyes" (eyelids and conjunctiva), or should only the eye
  proper/conjunctiva count?
- Is it acceptable that "fixed drug eruption likely" fires for patients on ART/TB medication/co-trimoxazole/TPT,
  for whom the page instead routes to the doctor/MIC hotline?
- Footnote 1 "shock likely": does it mean any one of the signs, or all of them? This page encodes only
  Shock/SBP < 80.
- Is drug rash + a dark round `Macule of skin` an acceptable stand-in for "dark coloured round flat
  spots … following ingestion of a medication"? (Drug rash is the medication context rather than a
  separate drug-exposure finding.)
- Is it safe to rely on intake for vomiting, diarrhoea, fatigue and abdominal pain, which this page
  no longer asks once a drug rash is suspected?
- Should a generalised rash with any current medication (not only one started within 3 months)
  prompt the drug-rash checks?
