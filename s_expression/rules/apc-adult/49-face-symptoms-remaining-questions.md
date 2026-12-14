# Page 49 – Face symptoms: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** The red-box task asks only key findings: 8 items, down
  from 25.
  - **Anaphylaxis → page 28.** Sudden face or tongue swelling alone makes anaphylaxis `possible`;
    page 28's `Check for anaphylaxis` asks the features (difficulty breathing, dizziness/collapse,
    abdominal pain, vomiting) and exposures, and its probable and Urgent rules decide. Page 49
    drops its 9 anaphylaxis feature items and its anaphylaxis priority rule, as page 82 did.
  - **Facial cellulitis:** redness is asked only for painful facial swelling with T ≥ 38.
  - **Orbital cellulitis:** the eyelid questions are asked only once facial cellulitis is probable
    (the page: "If likely facial cellulitis with whole eyelid swollen, red and painful").
  - **Kidney disease:** blood/protein in urine is asked only for new facial swelling.
  - **Stroke:** `Upper facial weakness` (forehead) moved out of the red-box task: the facial
    weakness task, which opens on any face weakness, already asks it, and the stroke face arm
    needs its No. Face and limb numbness are one question, `Numbness` + Sudden onset + Unilateral
    (`Numbness of face` and `Numbness of limbs` are descendants).
  - **Face pain:** the stabbing-pain and shingles questions are asked only for pain on one side.
  - Headache is a common symptom and is no longer asked (sinusitis, mumps).
- **Less often since 2026-12-13:**
  - Page 49's own Urgent rule for "sudden face/tongue swelling and any of …" is gone. Urgency now
    needs page 28's probable anaphylaxis (an exposure plus two symptom groups, or an exposure to a
    known allergen). Sudden swelling with only, say, dizziness and no exposure is no longer Urgent
    from this page. Same trade-off page 82 made; a question for the coordinator and page 28.
  - A face-weakness stroke needs the forehead question answered (as before; it is now asked only in
    the facial weakness task).

- **Presenting complaint.** "Face symptoms" is not a recorded common symptom or warning sign, and
  SNOMED has no "face symptom" concept. The tasks and the urgent priority are anchored to an `or`
  of the face findings the page's tree branches on: Swelling (finding site Face structure), Pain in
  face, Weakness of face muscles, Numbness of face, plus Lip swelling and Swelling around eyes
  (the angioedema branch). None of these is a recorded common symptom yet.
- **Four tasks.** One for the red box (`Check for urgent face symptom conditions`) and one per branch
  of the non-urgent tree (face pain, facial weakness, facial swelling). Splitting by branch keeps a
  finding out of its own task's `due_to` (e.g. Pain in face is checked for when the patient
  presents with swelling).
- **Stroke/TIA bullet.** "consider stroke or TIA" → two `possible` rules (Cerebrovascular accident,
  Transient ischemic attack) with the same evidence, plus the items inline in the urgent priority.
  "New sudden asymmetric" → `Sudden onset` + `Unilateral` qualifiers on weakness/numbness of face,
  arm or leg (sudden onset implies new). "with no/minimal
  forehead involvement" is modelled as `(no Upper facial weakness)` on the face-weakness arm.
  Difficulty speaking and visual disturbance carry no qualifier (the page puts them after a
  semicolon without "sudden").
- **Anaphylaxis bullet.** "check for anaphylaxis 28" is encoded as a `possible` Anaphylaxis rule on
  the sudden swelling alone, so that page 28's check task fires (see "Gate, then follow up").
- **Facial cellulitis / kidney disease.** `probable` rules; the urgent priority references them as
  `active_condition`, following Will's briefing. "Painful red facial swelling" = facial swelling
  **and** Pain in face **and** Redness of skin of face.
- **Orbital cellulitis** (in "Manage and refer urgently") is a "likely" statement, so it gets a
  `probable` rule that repeats the facial cellulitis evidence and adds eyelid swelling, eyelid
  erythema and eyelid pain. It gets no priority rule of its own; the patient is already Urgent via
  facial cellulitis.
- **Non-urgent tree.** Each "X likely" → `probable`; the evidence is the chain of boxes leading to it.
  No `(no …)` guards against the red-box items were added.
- "May have impaired taste or dry eye" (Bell's palsy) is optional on the page and is not encoded.
- Fever for mumps uses `(active_condition Fever)`; "body pain" = Generalized aches and pains.
- Bell's palsy "one side of face" → `Unilateral` qualifier on sudden-onset facial weakness.
- Reconciled from two independent builds (A as base); every difference and its reason is in
  `reconcile.json`.

## Could not model

- "asymmetric" (stroke) and "one side of face" (Bell's palsy) need a recorded `Unilateral`
  qualifier; a weakness recorded without it does not count (fires less often if not recorded).
- "minimal" forehead involvement: a patient with recorded upper facial weakness who has only
  minimal forehead involvement would be excluded from the stroke face arm (fires less often).
- "progressive" (Bell's palsy), "superficial" (trigeminal neuralgia), "whole" eyelid (orbital
  cellulitis): not encoded, so those rules fire more often.
- "on same side of face" (post-herpetic neuralgia): not representable; fires more often.
- "headache worse on bending forward": no concept; plain Headache used (fires more often).
- Footnote 1 "within the past few hours": not modelled (same as page 20).
- Management lines (oxygen, furosemide, amlodipine, pulse > 100 / RR > 30 / BP > 150/100 thresholds,
  "If delay in transfer, discuss with doctor") are management steps.

## SNOMED gaps

- No "face symptom" concept: an `or` of face findings is used.
- "Postnasal drip" (finding) does not exist; `Posterior rhinorrhea` (disorder) used.
- "Post-herpetic neuralgia" does not exist; `Postherpetic neuralgia` (disorder) used.
- No concept for headache worse on bending forward; `Headache` used.
- No "unable to wrinkle forehead" concept: `Upper facial weakness` (finding) used.
- No precoordinated eyelid pain concept; `Pain` with finding site `Eyelid structure` (verified).

## Checker issues left in place

- None.

## Questions for a clinician

- Sinusitis: should all features (tenderness, headache, thick nasal/postnasal discharge, recent
  common cold) be required, as encoded, or would two of them suffice? The page lists them as one
  description box.
- `(active_condition Kidney disease)` in the urgent priority also matches a patient with known
  kidney disease who presents with any face symptom. Is that acceptable, or should the priority use
  the page's evidence (new facial swelling and blood/protein in urine) directly?
- Is `(no Upper facial weakness)` an acceptable way to express "no/minimal forehead involvement"?
- Should "asymmetric" weakness require a recorded Unilateral qualifier, as encoded (fewer false
  stroke alerts, but missed strokes if the qualifier is not recorded)?
- Does "new sudden" also apply to difficulty speaking and visual disturbance? They follow a
  semicolon on the page and are encoded without a qualifier.
- Mumps: should all of fever, headache and body pain be required, as encoded?
