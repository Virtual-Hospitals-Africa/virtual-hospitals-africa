# Page 82 – Skin symptoms: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** The page 82 check task asks only for the findings that
  make a red-box diagnosis possible (8 items, down from about 45 across two tasks), plus any rash
  (`Eruption of skin`) for the routing tree: a No to it, with itching, opens page 86. Each possible
  diagnosis brings its own follow-up `check_for` (gated on `(diagnosis X possible)`) and its own
  probable and priority rules:
  - Anaphylaxis → page 28 (`Check for anaphylaxis`, `Diagnose probable anaphylaxis`, Urgent on
    `(active Anaphylaxis)`). Page 82 keeps no anaphylaxis priority rules: the red box says "check
    for anaphylaxis 28", and the cases that matter are handled there.
  - Serious drug reaction → page 88. Page 82 asks for `Generalized rash`; page 88 asks for a new
    medication, makes `Eruption caused by drug` possible, and checks the severity markers. The
    "serious drug reaction likely" probable rule lives in page 88 because its evidence is checked
    for there.
  - Meningococcal disease → a gated task on this page, with `rules_out_diagnosis`. Temperature ≥ 38
    still makes it probable, and a probable diagnosis is never ruled out.
  - Mpox → page 40. Nothing is asked here: the systemic features are common symptoms (headache,
    backache, fatigue, sore throat, cough) or the temperature vital, so they are already recorded.
- **Trigger.** "Skin symptoms" is not a recorded common symptom or warning sign. The task is
  triggered by `(or (clinical_finding Skin finding) (clinical_finding Itching) (clinical_finding
  (finding_site Skin structure)))`, relying on descendant matching. `Itching` is added because
  SNOMED does not file it under `Skin finding`.
- **"Sudden"** is the `Sudden onset` qualifier on the generalised itch, generalised rash and
  face/tongue swelling. These satisfy page 28's `Itching`/`Eruption` + `Sudden onset` forms through
  descendant matching, so page 28 shows them as already answered.
- **Purple/red rash** = `Purpuric rash` or `Non-blanching rash`. `Erythematous rash` is deliberately
  excluded: any red rash with a headache would otherwise make meningococcal disease possible.
- **Within 3 months of starting a new medication**: page 88's
  `(<= (onset (clinical_finding New medication commenced)) (time_ago 3 months))`.
- **Serious drug reaction** = `Adverse reaction caused by drug` (disorder), diagnosed `probable`.
- **Mpox lesion sites** use page 40's concepts (`Lesion of genitalia`, `Lesion of rectum`,
  `Oral lesion`, `Lesion of eye`, `Skin lesion` @ `Anal structure`), so a lesion recorded on page 40
  counts here.

## Could not model

- "**Unexplained** rash or lesion/s" (mpox): no way to express "unexplained". The rule fires on any
  rash plus one systemic feature, i.e. **more often** than the page intends (it is only `possible`).
- Mpox features that are not common symptoms (`Lymphadenopathy`, `Nasal congestion`) count only if
  recorded elsewhere, since page 82 no longer asks for them (**less often**).
- "Diffuse rash appearing within 3 months **of starting** a new medication": see page 88.
- "**Serious**" in "serious drug reaction": diagnoses cannot carry a qualifier yet (see below).
- "If rash is extensive, recurrent or difficult to treat, test for HIV 124": a test instruction,
  not a diagnosis; not modelled.
- The routing tree (pages 83–95): routing to other pages, not modelled.
- All management (fluids, ceftriaxone, notification, contact prophylaxis, stop medication, burns).

## SNOMED gaps

- No "Mpox" FSN: used `Monkeypox` (disorder).
- No "serious/severe drug reaction" concept: used `Adverse reaction caused by drug` (disorder).
  The intent is `Adverse reaction caused by drug` with the `Severe (severity modifier)` qualifier,
  but `(diagnosis …)` takes no qualifier today: `system_diagnosis_rules` stores only concept and
  certainty, and `diagnosisNodeOf` rebuilds the node from that.
- No "Confusion" (finding): used `Acute confusion`.
- "Skin symptoms": no concept; `Skin finding` or `Itching` is used.

## Checker issues left in place

- None.

## Questions for a clinician

- Should "eyes" in "involves mouth, eyes or genitals" include the eyelids and periorbital skin
  (page 88 uses `Eye region structure`)?
- For mpox, how should "unexplained" be recorded by the health worker?
