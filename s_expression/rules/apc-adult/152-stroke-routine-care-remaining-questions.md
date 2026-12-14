# Page 152 – Stroke: routine care: remaining questions

Reconciled from two independent builds (A and B); base B. See `reconcile.json` for every difference.

## Decisions made

- **Gate, then follow up (2026-12-13).** Before, one task opened on any of the 15 symptoms (or a
  recorded stroke) and asked "sudden onset?" for all 15 plus a new TIA (16 items): every dizzy
  patient (Dizziness is a common symptom) and everyone the mobility assessment records as
  "Difficulty walking" saw all 16. Now:
  - One task per bullet of the page's symptom list, opened only by a symptom from that bullet,
    asking whether that bullet's symptoms started suddenly: weakness or numbness of face/arm/leg
    (6), vision (3), speaking or understanding (2), walking/dizziness/balance/co-ordination (4).
    A dizzy patient now sees 4 questions.
  - `Check for new TIA in suspected stroke`, gated on `(diagnosis Cerebrovascular accident
    possible)`, asks the new-TIA question (1). The page reads "suggests a stroke (or a TIA if …)",
    so the TIA question follows the possible stroke that the sudden-onset symptoms make. Page 148's
    stroke rule (probable) does not open it unless a sudden symptom has also made stroke possible.
  - A recorded stroke (`Cerebrovascular accident`, the Focal neurology warning sign) no longer
    opens a list: it is Urgent on its own (and Very urgent as a warning sign), so asking the 15
    onsets could not change anything.
  - Fires less often: a patient whose transient, resolved symptoms are recorded **without**
    "Sudden onset" is not asked about a new TIA. Before, any one of the symptoms opened that
    question.
- **Possible, not probable.** "Sudden onset of one or more of the following suggests a stroke" →
  `possible` Cerebrovascular accident (`Diagnose possible stroke from sudden-onset neurological
  symptoms`), an `or` of 15 symptom concepts, each with the `Sudden onset` qualifier. The page gives
  no confirming logic for a probable rule.
- **Red box → `Urgent: new stroke/TIA: <bullet>`** at `Urgent`, the page's word. Every bullet in the box is a
  management step (oxygen, nil by mouth, glucose → 19, BP handling, referral by time since onset,
  aspirin), so there is no "and any of" list. A new stroke/TIA is any one of the 15 sudden-onset
  symptoms, a recorded stroke (the `Focal neurology` warning-sign form, `Cerebrovascular
  accident`), or a `New` TIA. The warning sign itself already carries `Very urgent`; this rule does
  not lower it.
- **Triggers.** Each per-bullet task fires on any of its symptoms recorded without an onset
  qualifier. Of the symptoms, Dizziness is a recorded common symptom and Difficulty walking a
  mobility-assessment value; the others fire only if another page or the intake records them. The
  possible-stroke diagnosis opens only the TIA question.
- **Symptom mapping.** "Weakness or numbness of face/arm/leg" → six concepts (weakness and
  numbness × face, upper limb, lower limb). "Blurred or decreased vision … or double vision" →
  Blurring of visual image, Reduced visual acuity, Diplopia. "Difficulty speaking or
  understanding" → Difficulty talking, Difficulty understanding verbal language. "Difficulty
  walking, dizziness, loss of balance or co-ordination" → Difficulty walking, Dizziness, Impairment
  of balance, Decreased coordination.
- **"Especially on one side of the body"** is emphasis, not a criterion; laterality is not encoded.
- **No `measure` task:** SpO₂, RR, glucose and BP are routine vitals.
- **Lower half of the page not modelled.** Assess / advise / treat the patient with previous
  stroke/TIA is routine care, education and medicines, as on gold page 20.
- **Shock and BP < 90/60** do not appear on this page.

## Could not model

- **TIA vs stroke.** "TIA if symptoms lasted < 24 hours and resolved completely" needs how long
  the symptoms lasted and whether they resolved; `onset` gives only when a symptom started. No
  separate TIA diagnosis is written. The possible-stroke rule also fires for TIAs (fires more often
  for stroke than the page intends; never less often for urgency). A TIA is caught directly only
  if the health worker records a `New` TIA.
- **"Within 3 hours of onset of symptoms"** only decides the referral route (management); not encoded.
- **Red-box thresholds** (SpO₂ < 94% or RR ≥ 30; glucose < 3, or < 4 with diabetes; BP ≥ 140/90
  and ≥ 220/120) only control management steps, so none are encoded as criteria.
- **Cholesterol > 7.5 / triglycerides > 10** (routine-care table) lead only to TSH and referral; not encoded.

## SNOMED gaps

- "Weakness of arm", "Weakness of leg", "Facial weakness": no FSN → `Muscle weakness of upper
  limb`, `Weakness of muscle of lower limb`, `Weakness of face muscles`.
- "Numbness of arm": no FSN → `Numbness of upper limb`.
- "Blurred vision" is only a synonym → `Blurring of visual image`.
- "Decreased vision": no FSN → `Reduced visual acuity` (alternative: `Sight deteriorating`).
- "Difficulty speaking": no FSN → `Difficulty talking`.
- "Difficulty understanding": no FSN → `Difficulty understanding verbal language` (alternative:
  `Difficulty comprehending speech`; the two are siblings, neither is-a the other).
- "Loss of balance": no FSN → `Impairment of balance`, the parent of `Poor balance` and `Unable to
  balance` (which has "loss of balance" as a synonym).
- "Loss of co-ordination": → `Decreased coordination`, the term already in the vocabulary
  (`Incoordination` also exists; siblings).
- "Hemiparesis" exists only as a disorder; not used.

## Checker issues left in place

- None.

## Questions for a clinician

- Should "suggests a stroke" be `probable` rather than `possible`?
- Should the red box be `Very urgent` (matching the Focal neurology warning sign) rather than the page's "urgent"?
- Is any single sudden-onset symptom on its own (e.g. sudden dizziness) enough to make the patient
  Urgent, as the page reads? Sudden dizziness alone may over-trigger.
- Should "difficulty speaking" also cover `Dysarthria` / `Aphasia` explicitly? (Neither is a
  descendant of `Difficulty talking`, so neither matches the current rule.)
- Is `Decreased coordination` the right reading of "loss of … co-ordination", or should
  `Incoordination` or `Ataxia` be used?
- Should "decreased vision" be `Reduced visual acuity` or `Sight deteriorating`?
- Should the routine-care table (fasting cholesterol and triglycerides at diagnosis, ECG, HIV)
  become `measure` tasks in a later pass?
