# Page 111 – Rifampicin-resistant TB (RR-TB): routine care: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** The red box and the Symptoms row are stand-alone signs
  and the page names no diagnosis, so there is nothing to gate on and no possible diagnosis is
  invented. The open task drops to 6 items (from 14) by not asking what is already recorded and by
  asking the breathing signs only of a breathless patient:
  - `Check for RR-TB admission and urgent referral criteria` (RR-TB): drowsy, neck stiffness,
    severe headache, new limb weakness, difficulty with adherence, patient requests admission.
  - `Check for urgent breathing signs in RR-TB` (RR-TB **and** `Dyspnea`, a common symptom):
    breathless at rest, unable to complete a sentence, breathing muscles (3). Both breathlessness
    concepts are kinds of `Dyspnea`.
  - No longer asked, because already recorded: `Persistent vomiting` and `Hemoptysis` (adult
    warning signs), `Difficulty walking` and `Unable to walk` (mobility assessment), confusion. The
    confusion rule now uses `Clouded consciousness` (the consciousness assessment's "Confused"), of
    which `Acute confusion` is a descendant, so either record matches.
  - The duplicate priority rules (RR ≥ 30, drowsy, confused, neck stiffness and persistent vomiting
    were written once for the red box and again for the Symptoms row) are now one rule each: 16
    rules, from 21. Nothing fires less often, except the breathing signs for a patient whose
    dyspnoea is not recorded (see Could not model).
- **Trigger.** The page is routine care for a patient already known to have RR-TB, and the red-box
  header ("If any of the following, discuss or refer to hospital for admission") names no complaint.
  Every rule is anchored on `(clinical_finding (snomed_concept "Rifampicin resistant tuberculosis" "disorder"))`,
  cited to the page title. No rule on this page diagnoses RR-TB at `probable`, so the
  `clinical_finding` form is used in the task trigger and in both priority rules. RR-TB is not a
  recorded common symptom or warning sign; the rules fire only once RR-TB is recorded as a finding.
- **Two families of priority evaluations, all `Urgent`.**
  - `Urgent: RR-TB routine care with criteria for hospital admission: <bullet>` encodes the red box.
  - `Urgent: RR-TB with urgent symptoms at routine visit: <bullet>` encodes the Symptoms-row items
    that are not also in the red box ("If respiratory rate ≥ 30, breathless at rest or while
    talking, … give urgent attention and refer").
  The page does not escalate beyond "urgent attention", so neither rule uses `"Very urgent"` or `Emergency`.
- **"Unable to walk unaided"** = `Difficulty walking` OR `Unable to walk`: these are the two abnormal
  values of the adult mobility vital assessment ("Difficulty walking", "Stretcher/Immobile").
- **"Difficulty with adherence"** = `Noncompliance with treatment` (finding).
- **"Patient requests admission"** = `Patient requests a hospital referral` (situation). This is the closest concept.
- **BMI < 18** is encoded as `(< (measurement "Body mass index" kg/m²) 18)`, exactly as the red box
  writes it (the Weight and BMI row's "< 18.5, refer for nutritional support" is management and is not encoded).
  A `measure` task for BMI ("Weight and BMI, every visit") makes it checked for.
- **"Breathless while talking"** = `Unable to complete a sentence in one breath`. **"Prominent use of
  breathing muscles"** = `Accessory respiratory muscles used`. **"New weakness of arm/leg"** =
  `Muscle weakness of limb` + `New` qualifier.
- **No diagnosis rules.** The page has no "X likely" or "consider X" statements. Its other rows are
  management steps or cross-references (adherence 195, side effects 118, family planning 170/175,
  mental health 98, alcohol 165, palliative care 191, BP 148/149, HIV 124/126). None is encoded.
- No flowchart file: the page has no flowchart or Yes/No algorithm.

## Could not model

- **Hb < 8**: there is no haemoglobin observable or unit. Only the BMI half is encoded. The admission rule
  fires **less often** than the page intends.
- **"Any condition that would be better managed in an inpatient setting"**: open-ended clinical judgement.
  Not encoded, so the rule fires **less often**.
- **Breathing signs need a recorded `Dyspnea`.** Breathless at rest/while talking and use of
  breathing muscles are asked only when dyspnoea is recorded; RR ≥ 30 (a vital) still makes the
  patient Urgent without it (fires **less often** only for unrecorded dyspnoea).
- **"Coughs up ≥ 1 tablespoon fresh blood"**: the volume can't be expressed, so it is encoded as plain
  `Hemoptysis`. The rule fires **more often** than the page intends (any haemoptysis).
- "Persistent episodes of coughing blood, consider referral for surgical review"; "if not improving …";
  "no clinical improvement at 3-4 months or month 3 culture positive"; "If losing weight on treatment":
  these are management or lab/culture-based. The page triggers no diagnosis from them. Not encoded.

## SNOMED gaps

- "Infection control challenges at home": nothing found (searched infection control, home environment,
  housing). Not encoded, so the rule fires less often.
- "Unstable social circumstances": nothing specific (searched social circumstances, social instability,
  unstable, housing). `Social problem not due to a mental disorder` is too broad. Not encoded.
- "Patient requests admission": no exact concept. The substitute is `Patient requests a hospital referral` (situation).
- "Difficulty with adherence": no exact concept. The substitute is `Noncompliance with treatment` (finding).
- "Breathless while talking": no "dyspnea on talking" concept. The substitute is
  `Unable to complete a sentence in one breath` (finding).

## Checker issues left in place

- None.

## Questions for a clinician

- Should the red box ("discuss or refer for admission") really raise the priority to `Urgent`? Some of its
  criteria aren't time-critical: difficulty with adherence, BMI < 18 and social circumstances.
- "Difficulty with adherence" is encoded as `Noncompliance with treatment`; the narrower
  `Noncompliance with medication regimen` was the other builder's choice. Is the broader concept right?

- Is `Patient requests a hospital referral` an acceptable stand-in for "patient requests admission"?
- Should any haemoptysis in an RR-TB patient be urgent (current encoding), or only ≥ 1 tablespoon,
  which can't be expressed?
- Should "Difficulty walking" (walks with help) count as "unable to walk unaided"? The current encoding counts it.
- Should the Symptoms-row criteria (breathless at rest/talking, haemoptysis, new limb weakness) be
  `"Very urgent"` rather than `Urgent`?
