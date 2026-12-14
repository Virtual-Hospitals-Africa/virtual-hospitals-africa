# Page 52 – Mouth symptoms: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** Two open tasks asked 13 and 14 items. Now:
  - **Anaphylaxis → page 28.** The red-box task asks only unable to open mouth and sudden
    face/tongue swelling (3 items). The swelling alone makes anaphylaxis `possible`; page 28's
    `Check for anaphylaxis` asks the features and exposures, and its probable and Urgent rules
    decide. Page 52's 10 feature/exposure items and its anaphylaxis Urgent rule are removed, as on
    pages 49, 53 and 82.
  - **Approach columns:** the first task asks each column's examination finding (6 items); a Yes
    opens that column's follow-up: white patches → difficult/painful swallowing (oesophageal
    candida); cracked corners → perioral crusts, blisters, severe itch (impetigo, contact
    dermatitis); dry mouth → thirst, urinary frequency, weight loss (diabetes).
- **Less often since 2026-12-13:** page 52's own Urgent rule for "sudden face/tongue swelling and
  any of …" is gone. Urgency now needs page 28's probable anaphylaxis (an exposure plus two symptom
  groups, or an exposure to a known allergen). Page 28's check task doesn't ask about **wheeze**,
  which this red box lists.
- **Presenting complaint** is `(clinical_finding (snomed_concept "Mouth symptoms" "finding"))`. It is
  not a recorded common symptom or warning sign, so the tasks only fire when it is recorded.
- **"X likely" columns → probable rules:** oral thrush (white patches on oral mucosa), herpes simplex
  (blister on lip or in oral cavity), aphthous ulcer (ulcer of mouth), angular cheilitis (fissure at
  angle of mouth).
- **Oesophageal candida** = white patches AND (difficulty swallowing OR painful swallowing), because the
  box hangs under the white-patches column.
- **Impetigo and contact dermatitis** (lines in the angular cheilitis column) require the cracked
  corners of the mouth plus crusts and blisters around the mouth (impetigo), or "very itchy" (contact dermatitis).
- **Dry mouth column:** "If thirst, urinary frequency, weight loss, check for diabetes 19" is a
  `possible` Diabetes mellitus rule: Xerostomia AND any one of increased thirst, increased frequency
  of urination, weight decreased.
- **Flowchart:** builder B's flowchart file is kept (adapted to this build's rule names and the diabetes rule).
- **Reconciled from two builds** (base: builder A); see `reconcile.json`.
- No `measure` tasks (BP is a routine vital).

## Could not model

- **Anaemia likely** (Hb < 12 g/dL woman / < 13 g/dL man, when no better or cause uncertain): Hb has
  no unit or observable. No rule is written, so it fires less often than the page intends (never).
  "No better" (a treatment-response criterion) also can't be expressed.
- **"Painful"** on blisters and ulcers, and **"central white patch"** on ulcers: no qualifier is
  available, so the herpes simplex and aphthous ulcer rules fire more often than the page intends (any
  lip/oral blister; any mouth ulcer).
- **"Red"** in "red, cracked corners of mouth": only the fissure at the angle of the mouth is encoded.
- Pointers with no criteria (abacavir hypersensitivity 131, swelling of lips 49, gum or tooth problem 54,
  runny or blocked nose 51, palliative care 191) and all treatment, testing and advice text are not
  encoded.

## SNOMED gaps

- No pre-coordinated "blister of lip/mouth" concept: used `Blister` (morphologic abnormality) with a
  finding site of `Lip structure` / `Oral cavity structure`.
- No "fissure/crack at corner of mouth" finding: used `Fissure` (morphologic abnormality) + `Structure
  of angle of mouth`.
- "Weight loss" (finding) does not exist; used `Weight decreased`.
- "Painful" (qualifier value) does not exist.

## Checker issues left in place

- None.

## Questions for a clinician

- (Reconciler) "If very itchy, contact dermatitis likely" names no site. The final build records
  severe Itching with no finding site (builder A); builder B put it at the angle of the mouth.
  Should the itch be limited to the corners of the mouth?
- (Reconciler) The dry-mouth "check for diabetes 19" line is encoded as a `possible` Diabetes
  mellitus rule (builder A), matching how both builders encoded "check for anaphylaxis 28".
  Builder B treated it as a pointer only. Is a `possible` diagnosis the right reading?
- Should every mouth ulcer suggest aphthous ulcer at `probable`, given the page's "central white
  patch" cannot be recorded? Would `possible` be safer?
- Should impetigo / contact dermatitis require the cracked corners, or are perioral crusts+blisters
  (or severe itch) enough on their own?
- Is `Mouth symptoms` the right complaint concept for intake, or should a specific finding (e.g. sore
  mouth) be recorded?

- Since 2026-12-13 the anaphylaxis bullet only redirects to page 28 (where probable anaphylaxis is
  Urgent). Is it acceptable that sudden swelling with one feature but no known exposure is no
  longer Urgent from this page?
- Is "very itchy" well expressed as Itching + Severe?
- Does "thirst, urinary frequency, weight loss" mean any one or all three?
- Should oesophageal candida need oral white patches, or is difficulty/pain on swallowing enough?
- VHA records Xerostomia as an Urgent "Dry mouth" warning sign (a dehydration sign). On this page, dry
  mouth is a non-urgent symptom. If the warning sign applies to adults, recording dry mouth here will
  make the patient Urgent.
