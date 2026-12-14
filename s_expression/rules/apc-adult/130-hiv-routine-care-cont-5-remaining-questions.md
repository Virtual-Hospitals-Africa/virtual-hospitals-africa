# Page 130 – HIV: Routine care (cont. 5): remaining questions

Final build reconciled from builders A and B (base: A). See `reconcile.json` for each difference.

## Decisions made

- **Gate, then follow up (2026-12-13).** The red box is a list of stand-alone danger signs and
  names no diagnosis, so it stays open on HIV. Before: two open tasks of 15 and 7 items. After:
  - `Check for HIV: danger signs before starting ART` (HIV): 7 items. No longer asked, because
    already recorded: `Unable to walk` (mobility assessment), `Seizure`, `Hemoptysis`,
    `Aggressive behavior` (adult warning signs), and confusion: `Clouded consciousness` is the
    consciousness assessment's "Confused", and `Acute confusion` is its descendant, so the
    separate `Acute confusion` item and priority rule are gone.
  - `Check for HIV: breathlessness danger signs before starting ART` (HIV **and** `Dyspnea`):
    dyspnoea at rest, unable to complete a sentence (2). Both are kinds of `Dyspnea`.
  - The flowchart's TB questions now follow the arrows, one task per question (as page 86):
    `Check for HIV: known TB before starting ART` asks Q1 (`Tuberculosis`); a No opens
    `Check for HIV: TB symptoms before starting ART` (weight decreased, night sweats, bloodstained
    sputum). Cough (common symptom), chest pain (warning sign) and fever (vitals) are already
    recorded. A patient known with TB is no longer asked the TB symptoms.
  - Q2 = Yes makes TB `possible`, which hands off to page 102 (`Check for urgent suspected TB
    conditions` and its Urgent rules). Page 130 keeps no TB follow-ups of its own.
  - `Check for HIV: severe headache before starting ART` (HIV **and** `Headache`) asks only the
    severity, for the meningitis rule.
  - Fires less often: the breathing signs and the severe-headache question need a recorded
    `Dyspnea` / `Headache`.
- **Hand-off target.** No page makes HIV `possible` today, so page 130 has no
  `(diagnosis Human immunodeficiency virus infection possible)` follow-up; every task opens on a
  recorded `Human immunodeficiency virus infection`. Pages 21, 23, 40 and 78 ask for, or read,
  that same `clinical_finding` / `active` form, so a Yes there opens page 130's tasks.
- **Trigger.** The page is Step 4 of starting ART, so it applies to an HIV-positive patient about to
  start ART. Both tasks and all rules are keyed on
  `(clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))`, the same
  form in the trigger and the rules (no rule diagnoses HIV at `probable`). HIV infection is not a
  recorded common symptom or warning sign.
- **Red box → Urgent.** "Delay starting ART and refer same day" becomes `Urgent: HIV danger signs
  before starting ART`: HIV **and** any red-box item. The page doesn't escalate further, so seizure,
  haemoptysis and aggression stay at `Urgent` here (their global warning signs carry their own,
  higher levels; this rule doesn't change those). Respiratory rate ≥ 30 and pulse ≥ 120 use the
  routine vitals (`Respiratory rate`, `Pulse, function`, bpm), so they need no `measure` task.
- **Red-box wording.** Breathlessness at rest or while talking → `Dyspnea at rest` or `Unable to
  complete a sentence in one breath`. Unable to walk unaided → `Unable to walk` (VHA's mobility
  vital) or `Dependent for walking` (covers "unaided"). Drowsy/confused → `Drowsy` or `Clouded consciousness` (VHA's ACVPU "Confused" form), which also
  matches a recorded `Acute confusion`, its descendant. Aggressive or agitated → `Aggressive behavior` or `Feeling agitated`. Neck stiffness →
  `Stiff neck`. New sudden weakness/numbness or visual disturbance → `Muscle weakness`, `Numbness`,
  `Visual disturbance`, each with the `Sudden onset` qualifier (the gold standard's way of writing
  "sudden").
- **"Exclude TB" → possible Tuberculosis.** Q1 = No (not known with TB) and Q2 = Yes (cough, weight
  loss, night sweats, fever, chest pain or blood-stained sputum) → `possible` Tuberculosis, per Will's
  briefing ("exclude X" → possible). Known TB is asked as plain `Tuberculosis`; its No is read as
  `(no (active (condition Tuberculosis)))`, as page 19 does for diabetes.
  Fever is `(active_condition Fever)`, per the anchoring rules.
- **Signs of meningitis → Urgent.** "Signs of meningitis (severe headache with neck
  stiffness/vomiting)" → "If signs of meningitis, refer urgently" is encoded as `Urgent: HIV with
  signs of meningitis before starting ART`: HIV and severe headache and (stiff neck or vomiting).
  It is **not** gated on the branches that lead to that question (no known TB, no TB symptoms, no
  known cryptococcal meningitis, CD4/CrAg path), because the CD4 and CrAg conditions can't be
  expressed. So it fires more often than the flowchart path does. Builder B left this node
  unencoded as management; the reconciler kept it because "refer urgently" is triage. This is
  **unsettled**: see the clinician questions.
- **Not encoded (management or ART timing):** the known-TB branch (TB meningitis/tuberculoma,
  CD4 < 50 / RR-TB / pregnant or breastfeeding → when to start ART), known cryptococcal meningitis
  (start ART after 4-6 weeks), jaundice (check ALT and bilirubin), other acute illness such as
  pneumonia or PJP (treat 1-2 weeks first), "start ART same day", Step 5 dosing and the footnote.
- No shock or BP < 90/60 criteria appear on this page.

## Could not model

- **"About to start ART" / not on ART.** The language has no state for this. The rules fire for any
  patient with recorded HIV infection, including patients already on ART (**more often** than the
  page intends).
- **"Coughs up ≥ 1 tablespoon of fresh blood".** The volume and "fresh" can't be expressed;
  `Hemoptysis` fires for any amount (**more often**).
- **CD4 count and CrAg result** ("Is CD4 result available?", "If CD4 < 200, check CrAg",
  "CD4 ≥ 200", "CD4 < 50") are lab values with no observable or unit in the language. The
  CrAg-positive branch ("If symptomatic (headache, confusion, blurred/double vision, neck
  stiffness) or pregnant, refer urgently") depends on the CrAg result and isn't encoded.
  Symptomatic patients with neck stiffness or confusion are still caught as Urgent by the red-box
  rule; headache or blurred/double vision alone with a positive CrAg is not (**less often**).
- **Path gating of "signs of meningitis"** (see Decisions made): the rule fires **more often** than
  the flowchart path.

## SNOMED gaps

- "Confusion" (finding) doesn't exist. Used `Clouded consciousness`, which covers `Acute confusion`.
- "Agitation" (finding) doesn't exist. Used `Feeling agitated`.
- "Weight loss" (finding) doesn't exist. Used `Weight decreased` (finding).
- "Neck stiffness" is a synonym only. Used the FSN `Stiff neck` (finding).
- There's no concept for breathlessness while talking. Used `Unable to complete a sentence in one breath`.
- There's no "unable to walk unaided" concept. Used `Unable to walk` or `Dependent for walking`.

## Checker issues left in place

- None. (The earlier `Tuberculosis` + `Known present` issue is gone: the known-TB question is plain
  `Tuberculosis`, and its No opens the TB-symptoms task.)

## Questions for a clinician

1. Should "signs of meningitis → refer urgently" apply on every branch (as encoded), only on the
   flowchart path that reaches that question, or not be a priority rule at all?
2. Is `Urgent` the right level for the red box ("refer same day"), or should some items be higher?
3. Is the consciousness assessment's "Confused" (`Clouded consciousness`, which also matches
   `Acute confusion`) a good enough record of "confused", now that confusion is no longer asked?
4. Should a recorded `Difficulty walking` also count as "unable to walk unaided"?
5. Should "New sudden" also add the `New` qualifier, or is `Sudden onset` alone enough?
6. Should the danger-sign check be limited to patients not yet on ART? If so, which recorded concept
   would mark that?
7. Should the possible-TB rule also apply to a patient known with TB? The page sends those patients
   down a different branch, so they are excluded here.
