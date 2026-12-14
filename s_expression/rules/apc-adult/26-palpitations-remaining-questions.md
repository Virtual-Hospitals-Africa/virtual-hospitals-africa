# Page 26 – Palpitations: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** The open red-box task went from 19 items to 6:
  - **Already recorded, no longer asked:** dizziness and difficulty breathing (common symptoms
    `Dizziness` and `Dyspnea`; the difficulty-breathing Urgent rule now uses `Dyspnea`), chest pain
    (warning sign), known diabetes (the glucose < 4 rule uses `(active (condition Diabetes
    mellitus))`, made probable on page 19 or recorded in the history).
  - **Faint:** `Syncope` is a descendant of `Loss of consciousness`, so one item and one Urgent
    rule cover both.
  - **Light-headedness** is no longer asked and its Urgent rule was removed: it is taken to be
    reported as dizziness. **Fires less often** if a patient is recorded as light-headed but not
    dizzy.
  - **Calf or thigh:** one leg-pain and one leg-swelling question open the four calf/thigh
    questions; the four Urgent rules are unchanged.
  - **Heart failure:** `Orthopnea` → possible heart failure → page 23's `Check for heart failure`
    (leg swelling) and probable rule. This page's probable rule was removed; `Urgent: palpitations
    with heart failure` stays.
  - **Stroke/TIA:** the four sudden-onset neurological items, the two `possible` rules and four
    Urgent rules were removed. The bullet is the Focal neurology warning sign ("acute; Stroke",
    recorded as `Cerebrovascular accident`), which the triage nurse records first and which is
    already Very urgent, above this page's Urgent. **Fires less often:** no `possible` stroke/TIA
    diagnosis from this page when the nurse records the individual signs without the warning sign.
- **Reconciled build.** Builder B's encoding was taken as the base; see `reconcile.json`.

- **Trigger.** Both tasks and every rule are anchored on `(clinical_finding Palpitations)`.
  Palpitations is not a recorded common symptom or warning sign, so these rules only fire once the
  complaint is recorded as a finding.
- **Red box → one `Urgent` priority rule** (`Urgent: palpitations with <bullet>`),
  `(and Palpitations (or …))`. The page does not escalate any item, so nothing is `Very urgent` or
  `Emergency` here (chest pain keeps its own warning-sign level elsewhere).
- **BP ≥ 180/110 or < 90/60**: systolic ≥ 180 or diastolic ≥ 110; systolic < 90 or diastolic < 60
  (Will's convention for the pair).
- **Pulse > 150 / < 50**: strict comparisons on `Pulse, function` (bpm), as written.
- **Glucose < 3 (< 4 if diabetes)**: `< 3 mmol/L` or (known diabetes and `< 4 mmol/L`). Diabetes is
  `(active (condition Diabetes mellitus))`, from the record.
- **Faint or loss of consciousness**: `Loss of consciousness` (a recorded `Syncope` matches by descent).
- **Confusion**: `Clouded consciousness` (VHA's AVPU "Confused" record).
- **Calf or thigh pain and/or swelling**: Pain in calf, Thigh pain, Swollen calf, and Swelling at
  Thigh structure, asked once `Pain in lower limb` or `Swelling of lower limb` is recorded. A
  calf or thigh finding recorded elsewhere is shown as already answered.
- **Heart failure likely** → `probable` Heart failure (Orthopnea + Leg swelling symptom) on page 23,
  referenced from this page's priority rule as `(active_condition Heart failure)`.
- **Dehydration likely** → `probable` Dehydration: Palpitations and any of thirst, dry mouth, poor
  skin turgor, decreased urine output. A second task, `Check for causes of palpitations`, checks for
  these four.
- **Consider thyroid or electrolyte abnormalities ("if none of the above")** → two `possible` rules.
  The representable part of "none of the above" is temperature < 38 °C and an explicit No for each
  dehydration sign.
- **Fever ≥ 38 °C → 38, pregnant → 175, anxiety → 98**: these are cross-references to other pages and
  are not re-encoded here.
- No `measure` task: glucose, temperature, pulse, RR, BP and SpO₂ are routine vitals. Hb and ECG
  have no representation.
- Shock is not mentioned on this page.

## Could not model

- **Hb < 8** (red box). It has no observable or unit. It is left out of the priority rule, which
  therefore fires **less often** than the page intends (a patient whose only danger sign is Hb < 8 is
  not flagged).
- **ECG results** (PVCs, sinus tachycardia, sinus rhythm, atrial fibrillation, other arrhythmia).
  There is no ECG finding in the language, so the AF and "other arrhythmia" branches (blood
  thinners, cardiology appointment) are not modelled.
- **Anaemia likely** (pallor, then fingerprick Hb < 12 woman / < 13 man). It needs Hb. Pallor alone
  is not the page's criterion, so no rule is written.
- **Pregnancy** (urine pregnancy test for a woman of child-bearing potential). This is a test
  result and a cross-reference to 175. It is not in the thyroid/electrolyte exclusion, so those
  `possible` rules fire **more often** than intended (also when pregnancy explains the palpitations).
- **Medication side effects** (QT-prolonging drugs). This is a review and management step. It is
  not in the exclusion either, so those rules fire **more often**.
- **"Not needing urgent attention"** scoping: the thyroid/electrolyte and dehydration rules do not
  exclude red-box patients.
- **Anxiety** ("decide this only once all other causes are excluded"). The exclusion of ECG, Hb,
  pregnancy and medication causes cannot be expressed, so no `possible` anxiety rule is written.
- **Cardiology appointment** for known heart disease, history of fainting or family history of sudden
  death. This is referral (management).
- **Triggers** (smoking, alcohol, caffeine, stimulants) and the 2-day review. These are advice and
  follow-up.

## SNOMED gaps

- "Confusion" (finding) does not exist. `Clouded consciousness` is used.
- "Light-headedness" does not exist. `Lightheadedness` is used.
- "Thirst" (finding) does not exist. `Thirst due to water deprivation` (VHA vocabulary) is used;
  `Increased thirst` was the alternative.
- No precoordinated thigh-swelling concept exists. `Swelling` with finding_site `Thigh structure`
  is used, and the site was verified.
- "Dry mouth" does not exist. `Xerostomia` is used.

## Checker issues left in place

- None.

## Questions for a clinician

- Should the thyroid/electrolyte `possible` rules require an explicit "No" to each dehydration
  sign and a temperature < 38 °C? The alternative is to fire on any palpitations patient, since most
  of "none of the above" cannot be checked.
- Is it safe to rely on the Focal neurology warning sign for "new sudden asymmetric weakness or
  numbness, difficulty speaking or visual disturbance", rather than asking the four signs here?
- Is `Clouded consciousness` the right record for "Confusion", or should `Acute confusion` also
  count?
- Should a recorded history of heart failure with palpitations be Urgent? The priority rule uses
  `(active_condition Heart failure)`, which matches a known heart failure diagnosis as well as the
  current orthopnoea + leg swelling combination the page names. (Raised by builder A.)
- Should "Faint" also include `Feeling faint` (presyncope), or only syncope / loss of consciousness?
