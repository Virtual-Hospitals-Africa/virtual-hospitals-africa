# Page 36 – Abnormal thoughts or behaviour: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** One list of 42 became eight short ones, following the
  page's arrows:
  - The complaint asks only the red box: sudden or recent onset (4).
  - A Yes to any of them (Urgent) opens the "Manage urgently" questions as four lists: stroke/TIA
    signs, delirium and poisoning (7); mania and lack of insight (5); stimulant and alcohol
    intoxication (8); stopped/reduced alcohol or drug use (3).
  - Lack of insight → **possible psychosis** → `Check for psychosis` (hallucinations, delusions,
    disorganised speech: 3, `rules_out_diagnosis`).
  - Stopped/reduced intake → **possible alcohol/drug withdrawal** → `Check for alcohol/drug
    withdrawal` (tremor, sweating, severe restlessness, severe agitation, hallucinations: 5,
    `rules_out_diagnosis`; nausea is a common symptom and also counts).
  - A No to all four onset forms (the "not needing urgent attention" approach) opens the dementia
    list (4).
  - So a patient whose behaviour is not sudden/recent sees 4 + 4 items, not 42; an urgent patient
    sees 4 + 23 open items, plus a gated follow-up only with lack of insight or stopped intake.
- **Fires less often:** the delirium, mania, psychosis, intoxication, withdrawal, poisoning and
  stroke questions are now asked only for sudden/recent onset, as the page places them inside the
  red box under "Manage urgently". The rules themselves are unchanged (they need only the
  complaint), so a finding recorded elsewhere still diagnoses; but a patient with gradual-onset
  symptoms is not asked about them here. The page's answer for that patient is "if unsure of
  diagnosis, refer for further assessment".
- **Stroke/TIA signs** are now four items, reusing page 21's wording for the same bullet: `Muscle
  weakness` and `Numbness` with `Sudden onset` **and** `Asymmetry`, and sudden `Difficulty
  talking` / `Visual disturbance` (before: six site-specific weakness/numbness items without
  asymmetry). The face/arm/leg sites are descendants of `Muscle weakness` / `Numbness`. This
  models "asymmetric", so the possible rules no longer fire on symmetric weakness (**less often**,
  as the page intends).
- **Dementia items fixed (unused before).** They were used only inside `(onset …)`, which does not
  count as evidence. The possible rule now reads `(and X (>= (onset X) (time_ago 6 months)))` for
  each, which means the same thing.
- **Presenting complaint** is `Abnormal behavior` (finding) **or** `Disturbance in thinking` (finding), used as the
  trigger of the check task and as the first conjunct of every rule. It is not a recorded common symptom or
  warning sign, so the task fires only if one of these is recorded.
- **Recent onset** is the `Recent` qualifier value on the complaint. SNOMED has no "Recent onset" qualifier, and
  the page gives no time window that would allow an onset comparison. **Sudden onset** uses `Sudden onset`.
- **Priority:** only the two red-box items (sudden or recent onset) set `Urgent`. The "likely" boxes under
  "Manage urgently" do not add priorities of their own. (`Poisoning` is already a Very urgent warning sign.)
- **Every "likely" box is a `probable` rule conjoined with the complaint**, because the boxes sit inside the red
  box for patients with abnormal thoughts or behaviour.
- **Lists with no quantifier** (mania, stimulant intoxication, alcohol intoxication boxes) are read as "any of".
  Only the psychosis box says "≥ 1 of" explicitly.
- **Delirium** needs fluctuating consciousness **and** temperature ≥ 38 °C, as the box writes "and".
- **BP ≥ 140/90** is read as systolic ≥ 140 **or** diastolic ≥ 90, following Will's convention for BP pairs.
- **Withdrawal:** one rule for `Substance withdrawal syndrome` (`Alcohol withdrawal syndrome` is a descendant).
  "Known alcohol/drug user who has stopped/reduced intake" is `Stopped drinking alcohol`, `Decreased alcohol
  consumption` or `Abstinent from drug misuse`. "Severe" is applied to both restlessness and agitation.
- **Poisoning:** exposure to `Drug or medicament` or, for "unknown substance", to the generic `Substance`.
- **"Consider stroke or TIA"** and **"consider dementia"** are encoded as `possible` rules. "New sudden" is the
  `Sudden onset` qualifier. "For at least 6 months" is `(>= (onset …) (time_ago 6 months))`.
- No `measure` task: pulse, BP, temperature and glucose are routine vitals.
- **Reconciled build:** this is builder B's build, with B's encodings kept for every difference from builder A
  (see `reconcile.json`). Builder A's stand-ins for "reckless" (`Disinhibited behavior`), "disorganised
  speech" (`Disorganized thinking`) and "disorganised behaviour" (`Bizarre behavior`) were not used.

## Could not model

- **"asymmetric"** weakness/numbness is the `Asymmetry` qualifier the health worker records; the
  sites (face/arm/leg) are not checked, since any site is a descendant of the general concept.
- **Route of exposure** (ingestion/inhalation/absorption) is not modelled: any exposure counts.
- **"Unknown substance"** as the generic `Substance`: descendant matching makes it match exposure to *any*
  substance (e.g. a food recorded for page 20), so the poisoning rule may fire **more often** than intended.
- **"over hours/days"** (delirium) is taken as implied by `Fluctuation of level of consciousness`; no time comparison.
- **"Known" user** is not a separate condition: having stopped or reduced intake is taken to imply it.
- **Manage urgently** steps (oxygen, fluids, glucose → 19, involuntary admission, LP referral), drug doses in
  the boxes, "Check for head injury", ECG advice and the "Refer urgently unless" exceptions are management.

## SNOMED gaps

- **"reckless"** (mania box): only `Reckless character` / `Reckless driving` exist (traits or specific
  behaviours). Not encoded, so the mania rule may fire **less often**.
- **"talkative"**: no concept; `Pressure of speech` used (narrower). `Logorrhea` was the alternative.
- **"Disorganised speech"**: no concept; `Incoherent speech` used. **"Disorganised behaviour"**: no concept;
  not encoded (`Bizarre behavior` was considered and rejected as a different idea).
- **Reduced (not stopped) drug intake**: no concept; only `Abstinent from drug misuse` is encoded.
- **"less able to cope with daily activities and work/social function"**: no direct concept; `Difficulty coping`
  used.
- **"Recent onset"** qualifier: none; `Recent` used.
- **"Psychosis"** (disorder): no concept; `Psychotic disorder` used.
- **"Abnormal thoughts or behaviour"**: no single concept; `Abnormal behavior` or `Disturbance in thinking` used.
- **"Disorientation"**: the FSN is `Disorientated`.

## Checker issues left in place

- None.

## Questions for a clinician

- Should the "look for delirium, mania, psychosis, intoxication, withdrawal or poisoning" questions
  also be asked when the onset is neither sudden nor recent? They now follow the page, which puts
  them only under "Manage urgently".
- Is lack of insight the right key finding to make psychosis "possible", or should hallucinations
  or delusions on their own make it possible too?
- Should the stimulant box need more than one feature? With "any of", nausea or sweating alone in a patient
  with abnormal behaviour gives probable stimulant intoxication.
- Should delirium really need fever? The box joins fluctuating consciousness and temperature ≥ 38 °C with "and".
- Should a probable delirium, psychosis, mania, intoxication or withdrawal diagnosis by itself make the patient
  Urgent, even without a recorded sudden or recent onset?
- "reckless" (mania) and "disorganised behaviour" (psychosis) are not encoded for lack of a matching concept.
  Would `Disinhibited behavior` (for reckless) or `Bizarre behavior` (for disorganised behaviour) be acceptable
  stand-ins? Without them, mania and psychosis fire **less often** than the page intends.
- "Disorganised speech" is encoded as `Incoherent speech`. Is that right, or is `Disorganized thinking` (the
  thought disorder that disorganised speech expresses) the better concept?
- Should exposure to any substance count toward probable poisoning, or only medication and truly unknown
  substances?
- Is `Recent` an acceptable recording of "recent onset", or should a time window (e.g. onset within 2 weeks) be set?
