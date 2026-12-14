# Page 23 – Cough or difficulty breathing: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** Open items went from 37 (two tasks of 19 and 18) to at
  most 8 per task, and a cough-only patient now sees 8 + 2 (recurrence) + one branch (4 or 8):
  - **Heart failure:** `Orthopnea` → possible `Heart failure` → `Check for heart failure` (leg
    swelling) on this page. Pages 22 and 26 ask `Orthopnea` and hand off here. The probable rule
    now uses `Leg swelling symptom` (as pages 22, 26, 43 and 148 do) instead of `Swelling of
    lower limb`. No `rules_out_diagnosis`: orthopnoea without leg swelling still warrants
    considering heart failure. Other pages that ask `Orthopnea` (43, 80, 148) will now also see
    possible heart failure and the leg-swelling question.
  - **Tension pneumothorax:** sudden breathlessness → possible `Tension pneumothorax` → `Check for
    tension pneumothorax` (four signs, `rules_out_diagnosis`). Page 24 asks the same key finding and
    hands off here, so its probable rule and priority moved here. The probable rule accepts chest
    pain in place of BP < 90/60, because page 24's version has no BP criterion.
    **Fires more often:** sudden breathlessness alone now shows possible tension pneumothorax until
    the four signs are answered.
  - **Breathlessness signs** (orthopnoea, sudden breathlessness, breathless at rest or while
    talking) are asked only when difficulty breathing (or Dyspnea) is recorded, not for cough alone.
  - **Calf:** pain in one calf is asked only once one swollen calf is recorded; the Urgent rule
    needs both, as before.
  - **Coughing blood** is no longer asked: it is the `Hemoptysis` "Coughing blood" warning sign
    (Very urgent), already recorded. The Urgent rule stays.
  - **Wheeze/tight chest:** still asked (they route to page 22), but the two Urgent rules were
    removed: page 22's `Urgent: wheeze/tight chest` gives the same priority.
  - **Not-urgent approach** follows the page's two branches: recurrence is asked first; the
    "< 2 weeks and not recurrent" questions open on a short cough and a No to recurrent cough; the
    "≥ 2 weeks or recurrent" questions open on a long or recurrent complaint. Dry cough is asked
    only with known HIV, weight loss only for a smoker or ex-smoker. Chest pain is no longer asked
    (a warning sign); tight chest comes from the first task. **HIV is no longer asked here:** the
    PJP question opens on `(active (condition HIV))` from the record, since "HIV with CD4 < 200"
    presumes a known result. PJP fires **less often** if HIV status was never recorded.
- **Trigger.** `Cough` or `Difficulty breathing`. `Dyspnea` (the recorded "Shortness of breath"
  common symptom) is a descendant of `Difficulty breathing`, so both recorded complaints fire the tasks.
- **Shock/SBP < 80** is encoded as this page's own `or` of `(clinical_finding Shock)` and systolic
  BP < 80. Footnote 1 (pulse ≥ 100, RR > 30, …, "shock likely") is not built into a shock rule.
- **BP < 90/60** (tension pneumothorax) is systolic < 90 **or** diastolic < 60.
- **Heart failure likely** = orthopnoea **and** `Leg swelling symptom`. The priority rule
  references `(active_condition Heart failure)`.
- **Tension pneumothorax likely** is read as one clinical picture: sudden-onset dyspnoea **and** a
  one-sided sign (hyperresonance, decreased breath sounds or chest pain, each with `Unilateral`)
  **and** displaced trachea **and** BP < 90/60 (or chest pain, page 24's version). The priority
  rule `Urgent: tension pneumothorax` references `(active_condition Tension pneumothorax)`.
- **Confused** = `Clouded consciousness` (VHA's ACVPU "Confused" finding); agitated = `Feeling agitated`;
  reduced consciousness = `Decreased level of consciousness`.
- **Breathless while talking** = `Unable to complete a sentence in one breath`.
- **Swelling and pain in one calf** = `Swollen calf` and `Pain in calf`, both with `Unilateral`.
- **Rapid deep breathing → fingerprick glucose** (management list) has no `measure` task: glucose is
  a routine vital in Will's briefing, so it needs no task. "If > 11.1 → 19" is a cross-reference.
  The element is accounted for as `management_step`. (Reconciler: builder B's choice over builder A's
  Kussmaul-triggered measure task.)
- **Laterality.** "more resonant/decreased breath sounds/pain on 1 side" is read with "on 1 side"
  applying to all three signs, so each carries `Unilateral`.
- **Persistent snoring** = `Habitual snoring`; **frequent throat clearing** = `Clearing throat - hawking`
  (a finding, a descendant of `Cough`).
- **Acute viral infection** = `Acute viral disease` (closest to the page's words; the page does not say
  "respiratory"). Builder B used `Viral respiratory infection`; see Questions for a clinician.
- **Nose problems** = `Disorder of the nose` (the page does not mention the nasopharynx).
- **Duration and recurrence.** "Cough < 2 weeks" is `(<= (onset Cough) (time_ago 2 weeks))`, and
  "≥ 2 weeks" is `(>= (onset …) (time_ago 2 weeks))`. The database accepts only `>=`/`<=` in onset
  comparisons, so a cough of exactly 2 weeks matches both branches. "Recurrent" is the finding with the
  `Recurrent` qualifier. "Not recurrent" is an explicit `(no Cough + Recurrent)`.
- **Crackles/bronchial breathing = No** is an explicit `(no …)` for both findings.
- **Acute bronchitis** is read as "recent cold **and** (tight chest, sore chest or coughing sputum)",
  inside the short-cough, no-crackles branch.
- **Long branch.** Every right-hand rule except probable COPD carries the "≥ 2 weeks or recurrent"
  gate. Probable COPD has its own ≥ 2-year onset. Post-infectious cough uses only the cough part of
  the gate, because the page requires no difficulty breathing.
- **"Consider"** items (nose problems, asthma, COPD, lung cancer) are `possible` rules. The **"likely"**
  items (acute viral infection, acute bronchitis, pneumonia, PJP, OSA, post-infectious cough, COPD)
  are `probable` rules.
- **Severe pneumonia** (red box, management list) only selects ceftriaxone, so it is accounted for as
  `management_step`. Its age > 65 criterion could not be expressed anyway.

## Could not model

- **SpO₂ "drops to < 87% on exertion (walking 15–20 m)"**: a measurement has no exertion context.
  Only SpO₂ < 92% at rest is encoded, so the rule fires **less often** than the page intends.
- **"Coughs ≥ 1 tablespoon fresh blood"**: the amount and "fresh" are not expressible. Any
  `Hemoptysis` matches, so the rule fires **more often**. (Hemoptysis is also a Very urgent warning sign.)
- **CD4 < 200** (PJP): a lab value with no unit or observable in the language. PJP is diagnosed from known
  HIV + dry cough + dyspnoea + the long gate, so it fires **more often** than the page intends.
- **COPD "most days of 3 months for ≥ 2 years"**: only "cough onset ≥ 2 years ago" is encoded. The
  rule fires **more often** (any long-standing cough in a smoker) and can also miss a cough recorded
  without an onset date.
- **"Recent"** cold, URTI or stopping smoking: no time comparison. Any recorded common cold, URTI or
  ex-smoker status matches (fires **more often**).
- **Frequent** throat clearing: frequency not encoded.
- **Severe pneumonia's** age > 65: no age comparison in the language (management only, see above).
- **Treatment-selection question** for pneumonia (HIV, > 65 years, comorbidities, alcohol): management.

## SNOMED gaps

- **Sore chest**: no concept found; `Chest pain` is used.
- **Post-infectious cough**: no direct concept; `Persistent cough after viral respiratory infection`
  (disorder) is used.
- **Itchy nose**: no precoordinated concept; `Itching` with finding site `Nasal structure` (resolves) is used.
- **Persistent snoring**: `Habitual snoring` is used.
- **Weight loss** (finding) does not exist; `Weight decreased` is used.
- `Chest structure` (body structure) does not resolve, so no chest finding site is used.

## Checker issues left in place

- None.

## Questions for a clinician

- Tension pneumothorax: should the urgent rule need the whole picture (as encoded), or should sudden
  breathlessness plus any one-sided sign be enough to make the patient urgent?
- `(active_condition Heart failure)` makes any patient with known heart failure and a cough urgent. Is
  that acceptable, or should the urgent rule use only the orthopnoea + leg swelling findings?
- Is `Clouded consciousness` the right concept for "confused" (or `Acute confusion`)? And should the ACVPU findings
  (responds to voice/pain, unresponsive) also count as "reduced consciousness"?
- Is "post-infectious cough" → `Persistent cough after viral respiratory infection` an acceptable SNOMED choice?
- Should a cough of exactly 2 weeks count as short or long (the encoding currently allows both)?
- Should PJP stay `probable` without CD4 < 200, or be `possible` until a CD4 form exists?
- "Acute viral infection likely": `Acute viral disease` (page's words, as encoded) or
  `Viral respiratory infection` (more specific to a cough page)?
- "Swelling and pain in one calf": both findings carry `Unilateral`, but nothing ties them to the
  same calf. Is that acceptable?
- Is possible tension pneumothorax on sudden breathlessness alone acceptable as the gate (it is
  cleared by a No to all four signs)?
- Post-infectious cough needs a recorded No to `Difficulty breathing`, which no task asks for on a
  cough complaint, so it rarely fires (unchanged by this rework).
