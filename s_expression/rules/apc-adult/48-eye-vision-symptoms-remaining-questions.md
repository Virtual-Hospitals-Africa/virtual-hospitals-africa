# Page 48 – Eye/vision symptoms: remaining questions

Final build, reconciled from two independent builds (base A). Every resolved difference is in
`reconcile.json`.

## Decisions made

- **Gate, then follow up (2026-12-13).** Before, two tasks opened on every eye complaint: 42
  red-box items and 13 approach items. Now the red-box task asks 16, and everything else is asked
  only once the finding its arrow leads from is Yes:
  - **Gonococcal conjunctivitis:** excessive eye discharge → `possible` → follow-up asks sudden
    redness and recent STI symptoms, with `rules_out_diagnosis`. Probable and Urgent rules stay on
    this page (it owns the diagnosis).
  - **Orbital cellulitis:** swollen eyelid → asks eyelid redness and pain (no possible diagnosis:
    a swollen eyelid alone doesn't warrant "consider orbital cellulitis").
  - **One painful red/watery eye:** unilateral eye pain → asks unilateral red / watery eye.
  - **Acute glaucoma:** painful red eye (`Pain in eye` and `Red eye`, matched by the unilateral
    records and by page 47's `Pain in eye`) → asks blurred vision, haloes, fixed dilated pupil.
    Headache, nausea and vomiting are common symptoms and are not asked.
  - **Eye injury:** `Injury of eye region` → asks penetrating wound, penetrating wound with foreign
    body, eyelid laceration (all three are descendants of it). `Metal foreign body in eye region`
    is not a descendant, so it stays in the red-box task.
  - **Shingles:** `Herpes zoster` → asks eye (`Herpes zoster ophthalmicus`) or nose.
  - **Pre-eclampsia:** pregnancy and postpartum are asked only once BP ≥ 140/90.
  - **Chemical burn** is a warning sign: no longer asked, still used by the Urgent rule.
  - **Stroke/TIA** (8 → 4): same wording as page 47 (`Muscle weakness` + Sudden onset, `Numbness`
    + Sudden onset, `Difficulty talking`), so a patient with headache and eye symptoms is asked
    once. Face/arm/leg concepts are descendants and still match. The `New` and `Asymmetry`
    qualifiers are dropped. "Visual disturbance" and "sudden loss or change in vision" share
    `Visual disturbance` + Sudden onset; `Sudden visual loss` is a descendant, so its separate
    question and Urgent rule are removed.
  - **Approach section** follows the arrows: discharging/watery eyes → itch? → Yes: both eyes or
    atopy; No: clear or pus. Lump on eyelid → painful? Sore throat and fever are not asked (common
    symptom / vital).
  - The red-box task stays over 8 (16): every item left is a stand-alone red-box sign or a key
    finding that opens a follow-up.
- **Trigger:** `Eye / vision finding` (finding) for both tasks and the priority rule. Any recorded eye finding (a descendant) fires them. "Eye or vision symptoms" isn't a recorded common symptom or warning sign.
- **Stroke/TIA:** one `probable` rule for `Cerebrovascular accident`, because a rule has one diagnosis and TIA has no separate rule.
- **BP ≥ 180/110 and not pregnant:** systolic ≥ 180 or diastolic ≥ 110 (Will's convention for BP
  pairs), with `(no Pregnancy)` as the page says. The batch rework dropped the clause, as on
  page 47; the coordinator restored it (2026-12-13) because the pregnancy question now opens once
  BP ≥ 140/90, so the No is recorded, and `test/models/rules_negative_evidence.test.ts` uses this
  rule as its real `(no X)` example. A pregnant patient with BP ≥ 180/110 meets the pre-eclampsia
  line instead. Open question: if pregnancy is left unanswered, this rule doesn't fire.
- **Pre-eclampsia ("treat as"):** written into the priority rule as (Pregnancy, or Postpartum state with onset `(<= … (time_ago 1 weeks))`) and (SBP ≥ 140 or DBP ≥ 90). There is no diagnosis rule, because the page says "treat as", not "likely".
- **Acute glaucoma:** the "Manage and refer urgently" line says "acute glaucoma likely", so it gets a `probable` rule using `Acute angle closure` (`Acute angle-closure glaucoma` isn't an FSN). The rule requires every listed feature (an `and`), with headache/nausea/vomiting as an `or`. It is also in the urgent priority, since it sits in the red box under "refer urgently".
- **One painful red/watery eye:** `Pain in eye`, `Red eye` and `Watery eye` each carry the `Unilateral` qualifier: unilateral pain AND (unilateral red eye OR unilateral watery eye).
- **Shingles involving eye or nose:** `Herpes zoster ophthalmicus`, or `Herpes zoster` with `finding_site Nasal structure` (broader than the precoordinated `Herpes zoster involving tip of nose`, matching "nose").
- **Chemical burn:** the general `Chemical burn`, as the page words it. It is also a warning sign.
- **Eczema, hayfever, asthma:** plain `clinical_finding` forms. Hayfever is `Allergic rhinitis caused by pollen`, the FSN behind the synonym "hay fever".
- **Both eyes involved:** the `Right and left` qualifier on discharge or watery eye, because `Bilateral` isn't a qualifier FSN.
- **Viral conjunctivitis:** no itch, and clear watery discharge, and at least one of fever, sore throat or enlarged lymph nodes. The page puts all four features in one node and doesn't say how many are needed.
- **Stye:** `Lump in eyelid` (finding) and `Pain` with `finding_site Eyelid structure`.
- **"No" to prominent itch:** written as `(no Itching of eye)`, so it needs a recorded absence.

## Could not model

- **"stroke or TIA likely":** one rule gives one diagnosis, so only `Cerebrovascular accident` is diagnosed; TIA is not.
- **"Whole" eyelid (orbital cellulitis):** only eyelid swelling, redness and pain are modelled, so the rule fires more often.
- **"Prominent" itch:** any itch counts, so the rule fires more often.
- **"STI symptoms":** approximated by `Sexually transmitted infectious disease` + `Recent`.
- **"One painful red/watery eye":** the language can't say that the painful eye and the red or watery eye are the same eye.
- **Less often since 2026-12-13:**
  - Redness is now asked only after unilateral eye pain (or excessive discharge), so acute
    glaucoma in a patient whose eye pain was recorded as bilateral isn't followed up.
  - "Asymmetric", "of face, arm or leg" and "new" are no longer required for stroke/TIA (**more
    often**: any sudden weakness or numbness).
  - A penetrating injury or eyelid laceration is asked only after "Injury of eye region" is Yes.
- **"If one eye involved and no eczema, hayfever or asthma, localised cause likely":** there is no SNOMED concept for a localised cause, so this isn't encoded.
- **Poor vision**, "Check vision using Snellen E chart and pinhole test": visual acuity has no unit or observable in the language, so there is no `measure` task. The referral steps and "check for diabetes / hypertension" are pointers.
- **Management or referral only:** superficial foreign body box, itchy/swollen eyelids, "Discuss/refer if eyelashes touching cornea / eyelids bent in/out".

## SNOMED gaps

- `Difficulty speaking` → `Difficulty talking`.
- `Pain of eyelid` and `Erythema of eyelid` → `Pain` / `Erythema` with `finding_site` `Eyelid structure` (body structure, verified).
- `Acute angle-closure glaucoma` → `Acute angle closure`.
- `Yellow sclera` → `Scleral icterus`.
- `Proptosis` → `Exophthalmos`.
- `Bilateral` (qualifier) → `Right and left`.
- `Hay fever` → `Allergic rhinitis caused by pollen`.
- `Purulent/watery discharge from eye` → `Purulent conjunctival discharge` / `Serous conjunctival discharge`.
- "STI symptoms" → `Sexually transmitted infectious disease` + `Recent`.
- No concept for a chemical burn of the eye (`Chemical burn of eyelid` is too narrow); general `Chemical burn` used.
- No concept for shingles of the nose as a whole; `Herpes zoster` + `finding_site Nasal structure` (verified) used.
- "Localised cause" (of conjunctivitis): none found.

## Checker issues left in place

- None.

## Questions for a clinician

- Acute glaucoma: should it need all the listed features (current encoding), or a painful red eye plus any one of the others? (The two builders split on this.)
- Viral conjunctivitis: should fever, sore throat or enlarged lymph nodes be required alongside clear discharge (current encoding), or is clear watery discharge alone enough? (The two builders split on this.)
- Does "New sudden" apply to "difficulty speaking or visual disturbance" too? As encoded, a new sudden visual disturbance alone gives probable stroke/TIA, although "sudden change in vision" is also its own urgent criterion.
- Is excessive eye discharge alone a fair trigger for "consider gonococcal conjunctivitis"?
- Is it acceptable that any sudden muscle weakness or numbness makes stroke/TIA probable here?
