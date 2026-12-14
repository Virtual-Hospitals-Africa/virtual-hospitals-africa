# Page 58 – Diarrhoea: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** Before: page 58 asked 10 items on every diarrhoea, and page
  59 asked 2 of the same (watery diarrhoea, cholera outbreak area) again. Now one open task of 8
  items; the prolonged-constipation question opens only on watery diarrhoea, and the rectal check
  only for bed-bound or palliative patients.
- **Cholera is diagnosed here.** The red box's "watery diarrhoea and cholera outbreak area in past 5
  days: cholera likely" is also page 59's first bullet. Page 59's duplicate "Check for cholera" task
  and its probable cholera rule are removed; this page asks both questions for every diarrhoea and
  holds the one probable cholera rule, with two branches: the red box (watery diarrhoea and outbreak
  area) and the flowchart (diarrhoea ≤ 2 weeks, no blood, outbreak area). Page 59's dehydration
  tasks open on `(active Cholera)` from here. The flowchart branch also makes the patient Urgent.
- **Overflow diarrhoea**: `Chronic constipation` is asked only once the stool is watery ("prolonged
  constipation followed by watery stool"), and both are needed for probable `Chronic constipation
  with overflow`. Page 60's rectal check opens on that diagnosis.
- **Faecal impaction → page 60.** This page's rectal-check task asks `Fullness of rectum due to
  feces`; page 60 owns the one probable `Fecal impaction` rule (the finding itself; who is examined
  is decided by each page's task trigger). This page's impaction rule is removed.
- **Bed-bound** comes from the mobility assessment in the vitals (`Unable to walk`, "Stretcher/
  Immobile"), or `Bed-ridden` if recorded (page 60 asks it). `Bed-ridden` is no longer asked here.
  "Receiving palliative care" is still asked (`Seen by palliative care service`).
- **Shock / SBP < 80** encoded as written: `(or Shock (< SBP 80))`.
- **Cholera outbreak area** = exposure to *Vibrio cholerae*. "In past 5 days" is not checked (page
  59's old rule required `(<= (onset exposure) (time_ago 5 days))`, which never fires if the answer
  carries no onset).
- **Durations.** "≤ 2 weeks" is `(<= (onset Diarrhea) (time_ago 2 weeks))`. The "> 2 weeks" branch
  has no "likely" or "consider" diagnosis.
- **Blood in stool = No** and **cholera area = No** use `(no …)`, so they need an explicit No.
- **"Treat for giardiasis"** is a treatment instruction; not encoded.
- **Gastroenteritis** uses `Inflammation of stomach and intestine`.

## Fires more or less often than before

- **Less often:** overflow diarrhoea is asked only after a Yes to watery diarrhoea (it always needed
  watery diarrhoea).
- **More often:** the rectal check now also opens for patients recorded as stretcher/immobile at
  vitals; **less often** for bed-ridden patients who walk at triage and have no `Bed-ridden`
  recorded elsewhere.
- **More often:** probable impaction no longer requires the gate findings, only the rectal finding
  (which is asked only behind the gate).
- **More often:** cholera no longer checks the 5-day window for the exposure (page 59's rule did).

## Could not model

- "Confirm patient has diarrhoea: ≥ 3 loose stools/day": stool frequency has no unit or observable.
- "In past 5 days" for the cholera outbreak area (see above).
- "> 65 years" for the impaction check: no age comparison in the language.
- "Prolonged constipation **followed by** watery stool": the order in time is not modelled.
- The "> 2 weeks" branch: stool tests, HIV test, HIV-status routing, *Isospora belli* /
  *Cryptosporidium* stool results and "Treat for giardiasis" lead only to treatment.
- "Solid immobile bulk of stool": `Fullness of rectum due to feces` does not carry "solid immobile".
- All management: ORS, IV fluids, medicines, referral, stool tests, HIV test, advice.

## SNOMED gaps

- No `Dysentery` concept: `Dysenteric diarrhea` (disorder).
- No `Gastroenteritis` FSN: `Inflammation of stomach and intestine` (disorder).
- No `Blood in stool` FSN: `Hematochezia` (finding).
- No `Watery diarrhea`: `Diarrhea` with the `Watery` qualifier.
- No `Thirst` finding: `Increased thirst` (now also on pages 57 and 59).
- "Dry mouth": `Xerostomia` (finding).
- No "overflow diarrhoea": `Chronic constipation with overflow`.
- No "receiving palliative care" finding: `Seen by palliative care service`.
- No "bed-bound" vital: `Unable to walk` (mobility assessment) or `Bed-ridden`.
- No cholera-outbreak-area situation: exposure to `Vibrio cholerae`.
- No "solid immobile bulk of stool in rectum": `Fullness of rectum due to feces`.

## Checker issues left in place

- None.

## Questions for a clinician

- Should the flowchart's cholera branch (non-watery diarrhoea ≤ 2 weeks, no blood, outbreak area)
  make the patient Urgent, as it does now through `(active Cholera)`?
- Is exposure to *Vibrio cholerae* an acceptable stand-in for "has been in a cholera outbreak area
  in the past 5 days", and can the answer carry a date so the 5-day window can be checked?
- Is "Stretcher/Immobile" on the mobility assessment a fair reading of "bed-bound"?
- Should "Treat for giardiasis" be a `possible` giardiasis diagnosis?
- Is `Fullness of rectum due to feces` the right finding for "solid immobile bulk of stool"?
- Is `Dysenteric diarrhea` the intended concept for "dysentery"?
