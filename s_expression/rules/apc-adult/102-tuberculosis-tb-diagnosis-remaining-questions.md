# Page 102 – Tuberculosis (TB): Diagnosis: remaining questions

(Final build, reconciled from two independent builds A and B; see `reconcile.json`.)

## Decisions made

- **Gate, then follow up (2026-12-13).** Page 102 is the hand-off target for TB: a page that
  makes `(diagnosis (snomed_concept "Tuberculosis" "disorder") possible)` gets this page's red-box
  follow-ups and Urgent rules without duplicating them (pages 130 and 196 do so today). Two tasks:
  - `Check for urgent suspected TB conditions`, triggered by possible TB: drowsy, neck stiffness,
    new limb weakness, severe malnutrition, wasted (5 items, down from 12).
  - `Check for urgent breathing signs in suspected TB`, triggered by possible TB **and** `Dyspnea`
    (common symptom): breathless at rest, unable to complete a sentence, breathing muscles (3).
    `Dyspnea at rest` and `Unable to complete a sentence in one breath` are kinds of `Dyspnea`,
    so a patient with either has Dyspnea; one who denies breathlessness is not asked.
  - No longer asked, because they are already recorded: `Hemoptysis` and `Persistent vomiting`
    (adult warning signs), `Unable to walk` (mobility assessment), and confusion. Confusion is now
    `Clouded consciousness`, the consciousness assessment's "Confused"; `Acute confusion` is a kind
    of it, so a recorded acute confusion still matches. The `Acute confusion` priority rule is
    replaced by a `Clouded consciousness` one.
  - Nothing fires less often, except that the breathing items are asked only when Dyspnea is
    recorded (see Could not model).
- **"Suspected TB" is a `possible` TB diagnosis.** The page's opening line ("Check for TB if the
  patient has any TB symptoms: current cough, weight loss, drenching night sweats or fever. Also
  test for TB … if … TB contact, abnormal findings on digital CXR + CAD screening") is encoded as
  `Diagnose possible TB from TB symptoms, TB contact or abnormal screening CXR`. The red-box check
  task and the Urgent priority rule both key off `(diagnosis Tuberculosis possible)`.
- **Red box → Urgent**, as `(and (diagnosis Tuberculosis possible) (or …all 12 items…))`. The page
  does not escalate beyond "urgent attention", so `Urgent` throughout, even where an item's own
  warning sign carries a higher level (Acute confusion, Hemoptysis).
- The tasks' `check_for` hold only red-box items. The TB symptoms and TB contact feed the
  possible-TB rule that triggers the task, so checking for them inside that task could not change
  any rule's result (both builds' reasoning was weighed; see `reconcile.json`).
- Vitals (RR ≥ 30, pulse > 120, temperature > 39 °C) are routine and get no measure task; the page's
  comparison directions are kept exactly (≥ 30, > 120, > 39).
- "Breathlessness at rest or while talking" = `Dyspnea at rest` or `Unable to complete a sentence in
  one breath`. "Drowsy/confused" = `Drowsy` or `Clouded consciousness` (which covers `Acute
  confusion`). "Severe malnutrition or wasted" =
  `Deficiency of macronutrients` (protein-energy malnutrition) + Severe, or `Nutritional wasting`.
  "Unable to walk unaided" = `Unable to walk` (the app's mobility-assessment form).
- **TB contact** is encoded with Will's exposure pattern (page 20): `(finding Exposure to
  (contextual qualifier) Mycobacterium tuberculosis complex)`.
- No `probable` diagnosis rules: every "diagnose" on this page (TB on urine LAM, MTB detected,
  INH-resistant TB, RR-TB) rests on a lab result.
- No shock / BP < 90/60 criteria appear on this page.

## Could not model

- **PLHIV screening** (at diagnosis, at re-engagement if ART interrupted > 90 days, yearly when viral
  load checked, at first antenatal visit) and **DS-TB in last 2 years** (yearly for 2 years after
  treatment): the schedule cannot be expressed. Encoding the bare condition would make possible TB
  fire at every visit of every PLHIV, so they are left out; the possible-TB rule fires **less often**
  than the page intends for asymptomatic people in these groups.
- **Lab-based workup and diagnoses**: TB NAAT (positive / trace / unsuccessful), urine LAM, CD4 ≤ 200,
  WHO stage 3/4, DST (rifampicin/INH), culture, interrupted treatment > 2 months. No observables or
  units exist for these, and SNOMED has no "MTB detected" result finding (only a "not detected" PCR
  finding). Diagnose INH-resistant TB, Diagnose RR-TB and "diagnose TB on urine LAM" are therefore
  not encoded. All flowchart endpoints are management (start treatment, sputum, review results).
- "Coughs up ≥ 1 tablespoon of fresh blood": volume and "fresh" not expressible; plain `Hemoptysis`
  is used, which fires **more often** than the page intends.
- "Drenching" night sweats: plain `Night sweats`, fires **more often**.
- "Unable to walk unaided": `Unable to walk`; a patient who walks only with help may be missed
  (fires **less often**).
- Breathless at rest/while talking and use of breathing muscles are asked only when `Dyspnea` is
  recorded. A breathless patient whose dyspnoea was never recorded is not asked (fires **less
  often**); RR ≥ 30 from the vitals still makes them Urgent.
- TB contact definition (footnote 1: enclosed space, ≥ 1 night or frequent/extended daytime
  periods, 3-month window) is not expressible; any recorded exposure counts.
- "Digital CXR + CAD": only an abnormal screening chest X-ray finding
  (`Plain X-ray of chest for tuberculosis screening abnormal`) is expressible; "digital" and "CAD"
  are dropped.
- Management box (oxygen to keep saturation ≥ 92 %, ceftriaxone, refer) and the whole workup /
  treatment section: management steps, not modelled in this pass.

## SNOMED gaps

- `Weight loss` (finding): not an active FSN; used `Weight decreased` (finding).
- `Drenching sweats`: none; used `Night sweats`.
- `Confusion` (finding): none; used `Clouded consciousness`, the consciousness assessment's
  "Confused", which has `Acute confusion` as a descendant.
- `Severe malnutrition` / `Malnutrition` (disorder): none; used `Deficiency of macronutrients` +
  `Severe (severity modifier)` (broader than `Malnutrition (calorie)`, which is its descendant).
- Dyspnoea while talking: none; used `Unable to complete a sentence in one breath` (narrower).
- "Unable to walk unaided": used `Unable to walk`.
- No "TB contact" situation; `Exposure to Mycobacterium tuberculosis` exists only as an `event`, so
  the exposure qualifier + organism form was used.
- No "massive/large haemoptysis" concept.
- No concepts for TB NAAT/Xpert result, urine LAM result, DST result or CXR with CAD.

## Checker issues left in place

- None.

## Questions for a clinician

- Is "suspected TB" from any single symptom (e.g. cough alone) the right trigger for the urgent
  check, given that cough is a very common complaint?
- Should a known TB patient (on treatment) with the red-box signs also be Urgent here? Only
  *suspected* TB (possible) is keyed; a recorded active TB diagnosis without new symptoms does not
  trigger the check.
- Should PLHIV and patients treated for DS-TB in the last 2 years trigger possible TB at all, given
  the schedule cannot be modelled?
- Is any haemoptysis acceptable as the urgent criterion in place of "≥ 1 tablespoon of fresh blood"?
- Is `Unable to complete a sentence in one breath` an acceptable stand-in for "breathless while
  talking"?
- Weight loss, night sweats, TB contact and an abnormal screening CXR are not common symptoms or
  warning signs, and no task on this page asks for them. Where should they be recorded so the
  possible-TB rule can fire on them? (Builder B had added the first three to the urgent check task;
  the final build does not, because that task only runs once TB is already suspected.)
