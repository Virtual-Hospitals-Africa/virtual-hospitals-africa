# Page 40 – Mpox: diagnosis and management: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).**
  - **Who to suspect: 19 → 4 items.** The task opened by a recorded lesion now asks only contact
    with a case and the three systemic features that are not common symptoms or vitals (swollen
    lymph nodes, body pain, nasal congestion). The 8 new-lesion-site items and the common symptoms
    (headache, sore throat, cough, muscle pain, backache, fatigue) are no longer asked.
  - **Gates.** Contact within 21 days → possible mpox (this page). A rash or lesion plus a systemic
    feature → possible mpox through **page 82's** rule, which uses findings already recorded (pages
    38, 42 and 78 have their own). This page's own "new lesion at a listed site and a feature" route
    was removed: it needed the 8 site questions, and page 82's rule covers any rash or lesion.
  - **Red box: 38 items in one task → 16 + 9**, split into the danger signs and the "at risk of
    severe disease" list, plus small follow-ups opened by a Yes: retracted foreskin → swollen/painful
    glans (2), eye lesion → vision changes (1), known HIV → unsuppressed / not taking ART (2). Not
    asked, as already recorded: shock (`(active (condition Shock))`: a recorded shock or the probable
    shock of pages 16, 18 and 30), nausea, persistent vomiting and chest pain (common symptom or adult
    warning sign), diabetes (`(active (condition Diabetes mellitus))`). Dry mouth, poor skin turgor,
    decreased consciousness, confusion and pregnancy are still asked: they are not adult warning
    signs.
  - **Anal symptoms**: the red box's severe and the approach's plain anal bleeding/pain/discharge
    were 6 items across two tasks. Now the plain three are asked (3), and any Yes opens "severe?"
    and "anal sex?" (4).
  - **Approach: 29 items in one task → the page's four columns.** "Generalised rash?" and "itchy?"
    are asked first (2, exact concepts so "None of the above" records the No). Each column is its own
    task opened by those answers (7, 4, 3 and 1 items); in the localised non-itchy column, "painful?"
    opens herpes simplex, hand-foot-and-mouth and shingles (6). Localised is now a No to
    `Generalized rash` (was a `Localized skin lesion` Yes).
  - **Page 42 hand-off:** page 42's own possible-mpox rule needs contact and a lesion and a feature;
    whichever page makes mpox possible, this page's tasks follow.
- **Suspicion is a `possible` diagnosis.** "Suspect mpox if …" becomes a possible `Monkeypox`, which
  opens the red-box and approach tasks.
- **What triggers the first task.** The page has no recorded complaint for "suspected mpox". The first
  `check_for` task fires on a recorded skin lesion, eruption, or lesion of the face, genitals, rectum,
  mouth or eye. Common symptoms were rejected as triggers because they would ask mpox questions of
  every patient with a cough or headache.
- **Contact.** "Contact of a probable/confirmed mpox case" is written as exposure to monkeypox virus (the
  gold-standard exposure pattern), within the last 21 days: `(<= (onset …) (time_ago 21 days))`.
- **Every "likely" rule on the page is scoped to suspected mpox.** Each is and-ed with
  `(diagnosis Monkeypox possible)`, so this page does not, for example, make dehydration probable for any
  patient with BP < 90/60 or myocarditis probable for any patient with chest pain.
- **Comma lists ending in "X likely".** "Thirst, dry mouth, poor skin turgor, BP < 90/60, dehydration likely"
  and "Chest pain, irregular pulse, swollen legs, myocarditis likely" are read as *any one* sign. "Eye
  lesion/s **and** vision changes" and the paraphimosis description are read as *all* signs, because the
  page uses "and" or "with" there.
- **Severe anal symptoms.** "Severe" is applied to bleeding, pain and discharge alike. The priority rule
  uses these severe findings directly rather than `(active_condition Proctitis)`, because the proctitis rule
  also has a non-urgent route (anal sex and anal symptoms) from the lower half.
- **Shock.** `(active (condition Shock))` or systolic BP < 80. Shock is no longer asked: the active
  condition takes a recorded Shock or the probable shock pages 16, 18 and 30 build from footnote 1's
  signs.
- **BP < 90/60** is written as systolic < 90 or diastolic < 60.
- **Time comparisons** use `<=` only: contact within 21 days, new medication within 3 months.
- **Non-itchy branches** are written as `(no (clinical_finding Itching))`, and the distribution branches as
  `Generalized rash` / `(no (clinical_finding Generalized rash))`.
- **"Especially around mouth or genitals"** (herpes simplex) and **"especially around mouth and nose"**
  (impetigo) are not restrictions, so no site is encoded for them.
- **"Persistent nausea and vomiting"** is `Nausea` **and** `Persistent vomiting` (the warning-sign concept).
- **Concepts taken from VHA's vocabulary and warning signs:** `Visual disturbance` for "vision changes",
  `Acute confusion` for "confusion", `Leg swelling symptom` for "swollen legs".
- **"New medication in past 3 months"** is `(<= (onset New medication commenced) (time_ago 3 months))`.
- **Herpes simplex** needs painful (`Pain of skin`), grouped vesicles and `Erythema` ("on red base").
- **Reconciliation.** This is the reconciled build of two independent builds; every difference and its
  reason is in `reconcile.json`.
- **Tick bite fever** uses `Spotted fever group rickettsial disease`, the parent of African tick bite
  fever and Mediterranean spotted fever.

## Could not model

- **Fires less often or more often (2026-12-13):**
  - Lesion + feature now relies on page 82's rule: any rash or lesion (not only a **new** one at the
    listed sites) and any feature, so it fires **more often**; plain `Fatigue` counts where this page
    asked for severe fatigue or weakness (**more often**). Muscle pain is not in page 82's list, so a
    lesion with muscle pain as the only feature no longer makes mpox possible (**less often**; page 82
    asks nothing, so this would be a page 82 change).
  - The differential columns are asked only after their distribution and itch answers, and the
    painful localised causes only after "painful?" is a Yes. Their rules already required those
    answers, except that localised is now a No to `Generalized rash` instead of a `Localized skin
    lesion` Yes.
  - Paraphimosis, corneal infection and the HIV-control Urgent rule already required the finding
    that now opens their follow-up, so they fire as before.
  - Proctitis's anal sex question is asked only once an anal symptom is a Yes, which the rule needed
    anyway.
- **"Age > 65"** (red box, at-risk list): the language has no age comparison, so the priority rule fires
  less often than the page intends.
- **"HIV not on ART"**: there is no finding for "not on ART" (ART is a procedure). The rule needs known
  HIV **and** either HIV RNA above reference range (virologically unsuppressed) **or** noncompliance with
  antiretroviral medication, the closest finding to "not on ART". A patient who never started ART is
  missed unless one of those is recorded, so the rule fires less often.
- **"Temperature > 38.5°C in the last 2 days"**: only a temperature measured now (> 38.5) is used, so the
  rule fires less often.
- **"In the 21 days before symptom onset"** is measured back from now, not from symptom onset.
- **"Unexplained"** (lesions) is not representable, so the rule fires more often.
- **"Crops of vesicles at different stages of healing"** becomes a vesicular eruption, so chickenpox fires
  more often.
- **"Flat red rash spreading from face to body"** (measles) becomes a macular eruption. The colour and the
  spread are lost, so measles fires more often.
- **"Rash spreading from extremities to body"** (tick bite fever) is not representable. Only the generalised
  rash is required.
- **"Burrows in web spaces or skin folds"**: the sites are not encoded. **"Itch worse at night"** becomes
  itching with the `Night time` qualifier.
- **"In a band"** (shingles) and **"honey-coloured"** (impetigo) are
  not representable, so these rules fire more often.
- **"Mpox is more likely if lesions look similar and progress at a similar pace"** is a relative statement
  and is not encoded.
- Management (oxygen, ORS/IV fluids, morphine, metoclopramide, paraphimosis reduction, catheter), the
  HIV/syphilis testing, the infection-control advice, the NICD hotline and the cross-references
  (18, 41, 61, 62, 66, 84, 88, 89, 38, 52, 65, 83, 93, 124) are not encoded.

## SNOMED gaps

- **Molluscum contagiosum** ("firm, dome-shaped papules with central dimple"): there is no concept for an
  umbilicated papule. The rule uses `Papule of skin` with `Firm` and `Dome shape` qualifiers plus the
  general `Skin dimple` finding, which is not specific to a papule's centre.
- **"Unable to pass stool"**: no such concept. `Obstipation` (disorder) is used.
- **"Persistent" qualifier**: does not exist. `Persistent vomiting` (disorder) is used.
- **"Scabies"** is not a fully specified name. `Infestation caused by Sarcoptes scabiei var hominis` is used.
- **"Anal sex"**: no concept. `Anal penetration` (finding) is used.
- **"Painful" qualifier**: does not exist. Painful lesions are written as a separate `Pain of skin` finding.
- **"Hyperpigmented papule"**: no concept. It is written as `Papule of skin` and `Hyperpigmentation of skin`.
- **"Advanced HIV disease"**: no concept. `Acquired immune deficiency syndrome` is used.
- All `finding_site` body structures were confirmed with `snomed exists`: Entire skin of palmar area of
  hand, Entire skin of sole of foot, Anal structure, Glans penis structure, Mouth region structure.

## Checker issues left in place

- None.

## Questions for a clinician

- Is `Skin dimple` an acceptable stand-in for the "central dimple" of molluscum papules, or should the
  molluscum rule wait for an umbilication concept?
- "Unable to pass … stool": is `Obstipation` right, or the broader `Difficulty in ability to defecate`
  that VHA's vocabulary already uses?
- Is "Severe" meant to apply to anal pain and discharge as well as bleeding?
- Should the differential rules (chickenpox, measles, …) fire only in suspected mpox (as encoded), or be
  shared with the dedicated rash pages (84, 88, 89, 83, 93)?
- Should the comma lists ending in "dehydration likely" and "myocarditis likely" need one sign or several?
- Are the lesion sites in "Suspect mpox if" restrictive, or examples (any new skin lesion)? Page 82's
  rule, which now carries this route, accepts any rash or lesion.
- Is it acceptable that the at-risk list (9 items) is asked of every suspected mpox patient, or should
  known conditions (hypertension, chronic lung disease, obesity, cancer) come from the patient's
  history instead?
- Should a recorded contact with mpox, without lesions, also start the mpox questions? At present the
  first task only fires on a recorded lesion or rash, so a contact with only fever or headache is not asked.
- Is `Spotted fever group rickettsial disease` the right target for "tick bite fever", or should it be
  African tick bite fever only?
- Is AIDS an acceptable stand-in for "advanced HIV disease" (WHO: CD4 < 200 or stage 3/4)?
