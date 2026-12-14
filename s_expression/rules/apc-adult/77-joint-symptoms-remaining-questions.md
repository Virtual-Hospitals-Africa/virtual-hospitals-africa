# Page 77 – Joint symptoms: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** The first task (21 items before) now asks 8: the Q1 signs
  (warm, tender, swollen, limited movement), extremely painful joint, recent injury, unable to
  weight-bear and known gout. Septic arthritis and unable to weight-bear are decided from these
  alone. Gates:
  - Injury in past 48 hours → `Fracture of bone` possible → `Check for fracture after joint injury`
    (severe pain, severe swelling, deformity; `rules_out_diagnosis`) on this page. Page 30 has no
    gated fracture follow-up (it asks `Fracture of bone` as a finding), so the follow-up stays here.
  - Known gout → `Acute gout` possible → `Check for acute gout in known gout` (big toe, midfoot,
    ankle, wound) on this page. No `rules_out_diagnosis`: a No to all four (no wound included)
    does not make acute gout improbable, because the flowchart's Q5 can still reach it.
  - Flowchart Q4 (genital discharge / painless rash) is its own task, opened by Q1 = Yes, no
    injury and joint pain < 6 weeks; Q5 (sudden red, extremely painful joint) is its own task,
    opened by Q4 = No. Before, all of these were in the first task.
  - "No fever" in the known-gout bullet is now temperature < 38 °C from vitals, so `Fever` is no
    longer asked.
  - **Fires less often:** a fracture is possible only once the injury's onset is within 48 hours;
    known gout from a previous encounter counts through `(active (condition Gout))`.
- **Presenting complaint.** "Joint symptom/s" is anchored on `Pain of joint` (finding). It is not a
  recorded common symptom (it is commented out in `common_symptoms.ts`), so the check task and the
  priority rule fire only once a health worker records joint pain. `Joint finding` was rejected as
  too broad (it includes `Joint normal` and `Arthropathy`).
- **Septic arthritis = `Infective arthritis` (disorder)**; there is no "Septic arthritis" FSN.
  "Extremely painful" = `Pain of joint` with the `Severe (severity modifier)` qualifier.
- **Fracture likely** = traumatic injury with onset ≤ 48 hours ago and any of severe joint pain,
  severe joint swelling ("severe pain/swelling" read as severe pain or severe swelling) or
  deformity. Deformity is the generic `Deformity` finding, since the deformity after injury may be
  of bone rather than joint. Diagnosis concept `Fracture of bone`.
- **Urgent priority** = joint pain and any of: probable septic arthritis, temperature ≥ 38 °C,
  probable fracture, unable to weight-bear, or the red box's known-gout criteria. The known-gout
  criteria are written inline rather than as `(active_condition Acute gout)`, because the
  non-urgent flowchart also reaches "Acute gout likely" and should not become urgent by that route.
- **Acute gout** has one probable rule with two branches: the red box's known-gout branch and the
  flowchart's Q5 branch.
- **Big toe / midfoot / ankle** are `finding_site`s on `Pain of joint`: `Structure of joint of
  hallux`, `Structure of midfoot region of foot` (no midfoot joint structure found), `Ankle joint
  structure`. All three resolve.
- **Q1 gate** ("joint warm/tender/swollen or unable to do all actions comfortably") = any of `Joint
  warm`, `Tenderness of joint`, `Joint swelling`, `Limitation of joint movement`. It is required in
  the sprain, chronic arthritis and gonococcal rules.
- **No-branches.** Q2 = No is `(no Traumatic injury)`; Q3 = No ("< 6 weeks") is `(<= (onset Pain of
  joint) (time_ago 6 weeks))` because only `>=`/`<=` are accepted in onset comparisons, so the
  6-week boundary falls in both branches. Q4 = No is required in the flowchart gout branch as no vaginal
  discharge, no urethral discharge and no painless rash.
- **"Recent" injury and "recent" genital discharge** are read as recorded in the current encounter.
- **Genital discharge** = `Vaginal discharge` or `Urethral discharge`; `Abnormal urogenital
  discharge` has no descendants, so it would not match either.
- **Painless non-itchy skin rash** = `Eruption` with the `Painless` qualifier and `(no Itching)`.
- **Sprain/strain** = `Sprain of ligament of joint` (one concept for both).
- **Red joint** = `Erythema` with `finding_site Joint structure` (SNOMED has only site-specific
  "X joint red" concepts).
- **No fever** (known-gout bullet) is temperature < 38 °C, a routine vital, rather than a recorded
  No to `Fever`.

## Could not model

- **Septic arthritis, "short history" and "single" joint**: no number for the window and no way to
  count joints. The rule fires more often than the page intends (any warm, swollen, severely
  painful joint with limited movement).
- **Acute gout (flowchart), "1-3" joints**: joint count not expressible; fires more often.
- **"Non-itchy" in the Q4 = No branch**: `(no …)` cannot negate "painless and not itchy" as a
  whole, so the No branch is written as "no painless rash". A patient with a painless but itchy
  rash does not reach acute gout (fires less often in that edge case).
- **"Unable to do all actions comfortably"** (the screening manoeuvres) is approximated by
  `Limitation of joint movement`.
- **"Often big toe or knee"**: descriptive, not a criterion; not encoded.
- **"Surgery or injection into joint"** (red-box gout exclusion): only procedure concepts exist
  (`Operation on joint`, `Intra-articular injection`), and no "History of joint surgery/injection"
  situation was found. Not encoded, so the red-box gout branch fires more often than the page
  intends.
- **"Joint problem unlikely"** and its pointers (75, 78, 79, 80, 81): routing only.
- **Management** (sprain care, analgesia, HIV test, review, referral, "Manage and refer urgently"
  including suspected secondary gout and known gout with CKD): out of scope.

## SNOMED gaps

- "Septic arthritis" (disorder): absent; `Infective arthritis` used.
- "Gonococcal arthritis" (disorder): absent; `Gonococcal infection of joint` used.
- "Sprain"/"Strain" (disorder): absent; `Sprain of ligament of joint` used.
- "Genital discharge" (finding): absent; vaginal or urethral discharge used.
- Midfoot joint body structure: absent; `Structure of midfoot region of foot` used.
- Joint redness (general): absent; `Erythema` + `Joint structure` used.
- Surgery or injection into a joint as a finding/situation: absent; not encoded.

## Checker issues left in place

- None.

## Questions for a clinician

- Should the sprain/strain rule exclude patients who already meet the red-box fracture criteria?
  The language has no "not diagnosed" form, so both can be probable at once.
- Is "short history" for septic arthritis a defined window (e.g. days)? If so, it could be added as
  an onset comparison.
- Should "Unable to weight-bear" apply to any joint symptom (as written), or only to lower-limb joints?
- Should "joint symptom/s" (the presenting complaint) be joint pain only, as encoded, or also
  joint swelling or stiffness on their own? (Builder A used a possible-Arthropathy pre-screen on
  pain, swelling or stiffness.)
- `(active_condition Fracture of bone)` and `(active_condition Infective arthritis)` also match a
  fracture or septic arthritis in the patient's history. Should the priority use the current
  probable diagnosis only?
- Sprain/strain: is a single sprain diagnosis enough, or should muscle strain also be recorded?
- Is "no fever" in the known-gout item temperature < 38°C (as encoded), or the patient's report?
- Should a painless *itchy* rash count as a No to the gonococcal question (leading on to the acute
  gout question)?
- Does "wound" in the gout exclusion mean a wound over the affected joint only? It is encoded as any
  recorded wound.
