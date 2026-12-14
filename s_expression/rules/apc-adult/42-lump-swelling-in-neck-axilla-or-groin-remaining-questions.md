# Page 42 – Lump/swelling in neck, axilla or groin: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** Open items went from 13 + 7 + 15 to 5 in the first task,
  with each later question opened by the answer it depends on:
  - First task: neck / axilla / groin lump, lump on the skin, recurrent abscess (5 items).
  - Neck lump → "moves up when patient swallows?" (1 item).
  - Groin lump → cough impulse and pulsating (2 items). The red box applies only to the groin.
  - Inguinal hernia likely (`(active_condition Inguinal hernia)`) → the red box's severe pain,
    no stools or flatus, cannot be reduced (3 items; vomiting is a common symptom). The red box
    reads "lump in groin that gets bigger … **and** any of", so the enlarging lump is the gate.
  - Recurrent abscess → abscess and pain at axilla, groin, perineum (6 items).
  - Lymphadenopathy likely → mpox contact only (1 item, was 15). **Mpox hands off to page 40**,
    whose possible rule suspects mpox on contact within 21 days alone and whose tasks ask the
    lesions and symptoms.
  - **Checker fix:** "no stools or flatus/wind for past 24 hours" is now `Obstipation` (the concept
    pages 56, 57 and 60 use) with onset ≥ 24 hours, instead of `Constipation` and `Unable to break
    wind` each wrapped in an onset condition, which left `Unable to break wind` checked for but
    never used.
- **Lymphadenopathy "none of above" per site.** The thyroid and cough-impulse questions are now
  asked only for a neck or groin lump, so the rule needs their No only for that site: `(no Mass of
  skin)`, `(no Recurrent abscess)`, and a neck lump with no swallow movement, an axilla lump, or a
  groin lump with no cough impulse. Before, an axilla lump needed Nos to all four.
- **Possible mpox in lymphadenopathy** = lymphadenopathy **and** exposure to monkeypox virus within
  21 days. The rash/lesion and "≥ 1 of" conditions were dropped: lymphadenopathy is itself one of
  the listed features, and page 40's own rule already makes mpox possible on contact alone, so the
  stricter condition never changed the outcome.
- **Anchor.** The main task fires on `Mass of body region`, the recorded common symptom "Lump"
  (its anchor comment names this page). `Mass of neck`, `Mass of axilla` and `Groin mass` are
  descendants of it and are checked for to record the site.
- **Incarcerated/strangulated inguinal hernia.** SNOMED has `Irreducible inguinal hernia`
  (synonym "incarcerated inguinal hernia") and `Strangulated inguinal hernia`, which is *not* a
  descendant of it. Two probable rules with identical evidence, one per concept; the Urgent rule
  references both.
- **"Gets bigger when standing/coughing/passing stool"** is encoded as
  `Cough impulse of mass present` in both the urgent hernia rules and the non-urgent inguinal
  hernia rule.
- **"No stools or flatus/wind for past 24 hours"** is `Obstipation` (synonym "Intractable
  constipation") with `(>= (onset …) (time_ago 24 hours))` (onset at least 24 hours ago = present
  for the past 24 hours).
- **"Lump cannot be reduced"** and **"Pulsating lump"** are `Groin mass` with the `Irreducible` /
  `Pulsatile` qualifier; the pulsating lump is read as a groin lump because the red box's header
  restricts it to lump/swelling in groin.
- **Aneurysm** uses the general `Aneurysm` (disorder); the page does not name a type (e.g. femoral).
- **Priority.** `Urgent` (the page says "Refer urgently", no explicit emergency escalation),
  structured as `(and Groin mass (or …diagnoses…))`.
- **Thyroid mass** is diagnosed as `Mass of thyroid gland` (finding), the exact concept; evidence
  `Mass of neck` and `Thyroid gland moves with swallowing`.
- **Hidradenitis suppurativa**: `Recurrent abscess` **and** an abscess at one of axilla/groin/perineum
  paired with pain at the same site ("painful"; no "painful" qualifier exists).
- **Lymphadenopathy ("If none of above")** uses the precoordinated `Recurrent abscess` inside
  `(no …)` (a qualified finding cannot be matched there). See the per-site reading above.
- **Reconciliation.** The earlier build was builder B's. Builder A's `Obstipation` and per-site
  questions have now been adopted; `Cough impulse in inguinal canal`, site-qualified `Recurrent
  abscess` and a single hernia diagnosis were not taken (see `reconcile.json`).
- No `measure` task: the only measurement (temperature) is a routine vital.
- No `manage` tasks (TSH, refer, HIV/TB/syphilis tests, FBC, node aspiration, reassure, medication review).

## Could not model

- **Enlargement on standing or passing stool**: only the cough impulse is representable. The hernia
  rules fire **less often** than the page intends (a lump that enlarges only on standing/straining
  is missed).
- **Lymphadenopathy "none of above"** needs explicit negative findings (two, plus one for a neck or
  groin lump); if the nurse leaves any unrecorded the rule fires **less often** than intended. It
  also does not exclude the red-box causes (pulsatile/irreducible lump).
- **Mpox**: "in the 21 days before symptom onset" is approximated as exposure within the last 21
  days, and the "unexplained rash or lesion and ≥ 1 of" condition is not required (see Decisions
  made), so the rule fires **more often** than the page's wording, but no more often than page
  40's own contact rule. Contact with a probable/confirmed case is approximated by exposure to
  monkeypox virus.

## Fires less often than before

- **Incarcerated/strangulated hernia questions** are asked only once inguinal hernia is likely
  (groin lump with a cough impulse). The probable rules required the cough impulse already, so
  the diagnoses fire as before; only the questions are hidden until then.
- **Obstipation** replaces constipation plus unable to break wind: a patient with constipation and
  no flatus but not recorded as obstipation no longer counts.
- **Thyroid / cough impulse** are asked only for a neck / groin lump; an axilla lump is no longer
  asked them, and no longer needs their Nos for lymphadenopathy (this fires **more often** for an
  axilla lump than before, as the page intends).
- **Localised vs generalised lymphadenopathy (≥ 2 areas)**, "Is medication or infective cause
  likely?", "Unwell", "lymph node getting bigger quickly", "persists > 4 weeks": routing to
  management (refer same week / reassure), not diagnoses; not modelled.
- **TB symptoms (cough, weight loss, night sweats, fever)** lead only to a referral for node
  aspiration (management); no "consider TB" on this page.
- **Drug hypersensitivity** ("Review medication: … can cause … Discuss with doctor") is a
  medication review, not a "consider"; not modelled.

## SNOMED gaps

- **Bubo** (hot and tender groin node → "treat for bubo 65"): only `Bubo` (morphologic abnormality)
  and `Inguinal bubo` (qualifier value) exist, no disorder; "hot" lymph node has no concept. Left as
  routing to page 65.
- **"Painful"** qualifier: none; site pain findings used instead.
- **"No stools"/absolute constipation**: no exact concept; `Obstipation` (synonym "Intractable
  constipation") used.

## Checker issues left in place

- None.

## Questions for a clinician

- Should an incarcerated/strangulated hernia also be suspected when the lump does *not* show a cough
  impulse but is irreducible and painful (the page's wording requires the enlarging lump)?
- Is the pulsating-lump criterion meant only for groin lumps (as the red-box header says) or for
  neck lumps too (e.g. carotid aneurysm)?
- Is it acceptable that a lymphadenopathy patient who reports mpox contact is made "mpox possible"
  without a rash or lesion (page 40's own top band does the same)?
- Is `Obstipation` with onset ≥ 24 h right for "no stools or flatus/wind for past 24 hours"?
- Is "cough impulse" an acceptable stand-in for "gets bigger when standing/coughing/passing stool"?
- Should "painful" abscesses for hidradenitis require pain at the abscess site (as encoded), or is a
  recurrent abscess at the site enough?
- Should "treat for bubo" be diagnosed here (e.g. as a sexually transmitted infection syndrome) once
  page 65's concept is settled?
