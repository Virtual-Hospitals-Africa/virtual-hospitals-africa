# Page 14 – Observation post vaccination: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** The page has no "consider D" gate: its question is "Are 2
  or more body systems involved?", so the open task now asks **one question per body system**
  (7 items, down from 35):
  - Faint/unwell → `Feeling faint` (the group's header). Dizziness, a common symptom, also counts.
  - Skin/mucosal → asked item by item (`Itching`, `Urticaria`, `Angioedema`, `Nasal congestion`),
    because the "isolated rash" branch has to tell the hives apart from the other skin signs.
  - Respiratory → `Respiratory finding`. Cough and shortness of breath (common symptoms) and
    sats < 92% (vital) also count. SNOMED files wheeze, stridor, throat tightness, cough and
    dyspnoea under `Respiratory finding`, so a recorded cough shows the question as answered.
  - Gastrointestinal → `Gastrointestinal symptom`. Nausea, vomiting and diarrhoea (common
    symptoms) also count.

  The questions the flowchart reaches only through a Yes are their own tasks, opened by that Yes:
  generalised urticaria (opened by `Urticaria`), significant tongue/lip swelling (opened by
  `Angioedema`) and respiratory distress (opened by any respiratory symptom). Hypotension is the
  `Low blood pressure` condition, diagnosed from the BP vital. No possible diagnosis is invented to
  hide questions; nothing hands off, since "treat as anaphylaxis" makes anaphylaxis probable and
  page 28 takes over from there.
- **Fires less or more often than before:**
  - Hoarseness, trouble swallowing and drooling are not SNOMED descendants of `Respiratory finding`.
    They count only if the health worker answers Yes to the respiratory question for them; a
    hoarseness recorded elsewhere no longer counts on its own (**less often**).
  - Palpitations, sweating, feeling warm/cold, blurring, reduced hearing and pallor count only
    through a Yes to `Feeling faint`. A health worker who reads `Feeling faint` narrowly may answer
    No for a patient with palpitations only (**less often**).
  - "Swelling of eyes, lips, tongue, face, or hands/feet" is now `Angioedema` instead of six
    site-specific `Swelling` findings. A swelling recorded elsewhere as plain `Swelling` with a
    site no longer counts (**less often**); the question is the same.
  - The pseudoallergic-rash rule needs 9 recorded Nos instead of 30, and no longer needs a No to
    "Generally unwell": "otherwise well" is read as a No to every other body system (**more
    often**, as intended by the page).
- **Pointer-only red box, but the page has its own logic.** The red box is only "Treat as
  anaphylaxis → 28" (accounted as `cross_reference_only`). The algorithm that leads to it sits
  outside the box, so it is encoded. **No priority evaluation** is written here: urgency and
  treatment of anaphylaxis belong to page 28. `(diagnosis Anaphylaxis probable)` from this page
  feeds page 28's Urgent rule.
- **Trigger.** "Post vaccination" is not a recorded common symptom or warning sign. The task fires on
  `(clinical_finding (snomed_concept "Vaccination given" "situation"))`. Alternative: the procedure
  `Administration of vaccine to produce active immunity`, if VHA records vaccinations as procedures.
- **"Treat as anaphylaxis" → `probable` Anaphylaxis** (rule "Diagnose probable anaphylaxis after
  vaccination"), with the page's three Yes branches: (1) `any2` of the four body-system groups, each
  an `or` so it counts once; (2) generalised urticaria (Urticaria + `Generalized`); (3) serious
  single-system signs: hypotension (`Low blood pressure`), respiratory distress, significant
  (`Severe`) swelling of tongue or lips. Oxygen sats < 92% is in the respiratory group, strict `<`
  as written.
- **Hypotension has no threshold on this page.** The page uses `(active_condition Low blood
  pressure)`, which the cross-cutting rule "Diagnose low blood pressure" (`other.lisp`) derives from
  SBP < 90 or DBP < 60. "No low blood pressure" in the pseudoallergic rash rule is written as
  SBP ≥ 90 and DBP ≥ 60, so that rule needs a BP measurement on record. **Clinician to confirm the
  90/60 cut-off.**
- **"Pseudoallergic self-limiting rash likely" → `probable` Non-allergic hypersensitivity
  reaction**: vaccination given, urticaria ("raised, red rash"), and a recorded No to generalised
  urticaria, itching, angioedema, nasal congestion, feeling faint, respiratory and GI symptoms.
- **Collapse → 15** is a cross-reference to page 15 and is not encoded here.

## Could not model

- **"Do symptom/s improve quickly (minutes)?"** The language cannot express the course of a symptom.
  Faint/unwell symptoms count as a body system in the `any2` whether or not they improved, so the
  anaphylaxis rule **fires more often** than the page intends (e.g. a vasovagal reaction plus nausea).
- **"Observe for at least 15 minutes / 30 minutes if known severe allergies"** and "monitor for at
  least 30 minutes" before calling the rash pseudoallergic: no duration of observation can be
  expressed. The pseudoallergic rule can fire before 30 minutes of monitoring (**more often**).
- **"If in doubt, treat as anaphylaxis"**: clinical judgment, not representable.
- The pseudoallergic rule does not require a No to dizziness, cough, shortness of breath, nausea,
  vomiting or diarrhoea, or sats ≥ 92%: they are common symptoms or a vital, not asked here, and a
  No to them may not be recorded. A Yes to any of them still makes `Respiratory finding` or the
  faint/GI group true for the anaphylaxis rule.
- Management (lean forward / lie flat, loosen clothing, cool cloth, reassure, oral antihistamines,
  safety-net advice, discuss with doctor, AEFI reporting) is out of scope.

## SNOMED gaps

- "Feeling faint/unwell symptoms": no grouping concept. Used `Feeling faint` (finding); its bullets
  (lightheadedness, palpitations, sweating …) are not its SNOMED descendants.
- "Respiratory symptoms": no "Respiratory symptom" finding. Used `Respiratory finding` (finding),
  which covers wheeze, stridor, throat tightness, cough and dyspnoea but not hoarseness, trouble
  swallowing or drooling.
- "Gastrointestinal symptoms": `Gastrointestinal symptom` (finding). Nausea, vomiting, diarrhoea and
  `Abdominal colic` are not its SNOMED descendants, so the rule lists the common symptoms as well.
- "Swelling of eyes, lips, tongue, face, or hands/feet": `Angioedema` (disorder).
- "Pseudoallergic self-limiting rash": no concept. Used `Non-allergic hypersensitivity reaction`
  (disorder), whose synonym is "pseudoallergic reaction"; broader than a rash.
- "Hypotension" (disorder) does not exist; FSN is `Low blood pressure` (disorder).
- "Generalised urticaria" has no precoordinated concept; used `Urticaria` + qualifier `Generalized`.

## Checker issues left in place

- None.

## Questions for a clinician

- Is one question per body system (feeling faint, respiratory symptoms, GI symptoms) clear enough
  for a health worker, or should the page's bullets be shown as separate items despite the longer
  list?
- Is `Angioedema` an acceptable label for "swelling of eyes, lips, tongue, face, or hands/feet"?
- Should the itch that usually comes with hives disqualify an "isolated rash"? The page says
  "without other symptoms", so the rule currently requires no itching.
- Is "Treat as anaphylaxis" here the same as anaphylaxis *probable*, or should this page only raise
  it as *possible* and let page 28 decide?
- Should faint/unwell symptoms that resolve within minutes be excluded from the body-system count?
  The rules cannot see the improvement; a clinician-entered "vasovagal reaction" might be a way.
- How does VHA record that a vaccine was just given (situation finding vs procedure)? The task's
  trigger depends on it.
