# Page 94 – Changes in skin colour: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** The causes task went from 10 items to 4, the page's
  top-level question (yellow, dark patches, light patches, absence of colour). Each answer opens
  its column: dark patches → where (3); dark patches on the trunk or light patches → fine scale
  (1); absence of colour → patchy or generalised from birth (2); generalised from birth → white
  hair, pale irises (2). No probable rule changed.
  - **Red box (jaundice) keeps 11 items, over the 8 target.** It is already gated (it opens only
    on jaundice), and every item is a red-box bullet; temperature and SBP < 80 come from vitals.
    Two near-duplicates were dropped (13 → 11): `Clouded consciousness` (drowsy/confused is
    `Drowsy` or `Acute confusion`) and `Bleeds easily`, replaced by its parent `Finding of tendency
    to bleed`, which still matches a recorded `Bleeds easily`. **Fires less often:** a recorded
    `Clouded consciousness` (the AVPU "Confused" finding) with jaundice no longer makes the patient
    Urgent on this page.
- **Tasks.** `Check for causes of changes in skin colour` (trigger `Discoloration of skin`) asks
  the top-level question; its answers open the column tasks. `Check for urgent jaundice conditions
  (changes in skin colour)` (trigger: jaundice) checks the red box. `Hyperpigmentation of skin`,
  `Hypopigmentation of skin` and `Achromia of skin` are not descendants of `Discoloration of skin`
  (checked in the local database), so a patient recorded directly with one of them skips the first
  task but still gets that column's questions.
- **Jaundice is diagnosed at `probable` from `Yellow skin`** ("Yellow skin: jaundice likely"). The
  red-box task and the priority rule accept either a recorded `Jaundice` finding or that probable
  diagnosis (`or` of `clinical_finding` and `active_condition`).
- **Shock/BP < 80** is encoded as `Shock` (disorder) **or** systolic BP < 80, as the page writes it
  (shared decision). Footnote 1 (SBP < 80, pulse ≥ 100, RR > 30, confusion/restlessness, weakness →
  shock likely) is not turned into a shock definition.
- **Severe abdominal pain** = `Abdominal pain` + `Severe (severity modifier)` (no precoordinated
  concept).
- **Drowsy or confused** = `Drowsy` or `Acute confusion` (the Confusion warning sign's form; it is
  a child-only warning sign, so it is still asked for adults).
- **Easy bruising or bleeding** = `Easy bruising` or `Finding of tendency to bleed` (VHA's common
  form, parent of `Bleeds easily`).
- **Using any medication** = exposure to `Drug or medicament` (page 20's exposure pattern), since
  `Taking medication` exists only as an observable entity.
- **Dark patches by site** = `Hyperpigmentation of skin` with `finding_site` lower leg (`Structure
  of lower limb from knee to ankle`), `Face structure` or `Trunk structure`. The descriptions under
  each site (red-brown discolouration, ulcers, spidery veins; flat brown patches on cheeks, forehead
  and upper lip) are not required, because the page branches on the site.
- **Tinea versicolor** = `Scaly skin` and (dark patch on trunk, or `Hypopigmentation of skin`
  anywhere). "Usually on trunk, neck and upper arms" is descriptive, not a requirement.
- **Absence of colour** = `Achromia of skin`; patchy (`Patchy` qualifier) → vitiligo; generalised
  (`Generalized` + `Congenital` qualifiers) with `White hair` and `Iris hypopigmentation` → albinism.
- Diagnosis concepts: `Jaundice` (finding), `Venous stasis` (finding, the page's exact words), `Chloasma` (SNOMED's FSN for
  melasma), `Pityriasis versicolor` (FSN for tinea versicolor), `Vitiligo`, `Albinism`.
- No `measure` task: temperature and BP are routine vitals; the bloods are lab tests.

## Could not model

- **Hb < 12 (woman) or < 13 (man)**: no haemoglobin observable or unit. Left out of the priority
  rule, which therefore fires **less often** than the page intends.
- **≥ 4 drinks/session** for the alcohol binge: no unit for drinks; `Drinking binge` with the
  `Recent` qualifier counts whatever the number recorded, so this may fire **more often** than the
  page intends.
- The jaundice work-up: bloods (ALT, ALP, bilirubin, FBC, INR, hepatitis A IgM, HBsAg), the 2-day
  review thresholds (ALT ≥ 200, INR ≥ 1.5, ALP out of proportion, Hb, plts < 150), and the hepatitis A
  IgM / HBsAg result branches ("Patient has acute hepatitis A infection"). Lab values and results
  have no representation; these are also referral/management steps.
- All management (advice, sunscreen, selenium sulphide, compression, referral, notification).

## SNOMED gaps

- `Melasma` (disorder): not an FSN; used `Chloasma`.
- `Tinea versicolor`: synonym only; used `Pityriasis versicolor`.
- `Severe abdominal pain`: none; used `Abdominal pain` + `Severe (severity modifier)`.
- `Confusion` (finding): none; used `Acute confusion` and `Clouded consciousness`.
- `Lower leg structure` (body structure): none; used `Structure of lower limb from knee to ankle`.
- "Fine scale": used `Scaly skin`. "Absence of colour": used `Achromia of skin`.
- "Hair involved" in albinism: used `White hair`; "eyes involved": used `Iris hypopigmentation`.
- "Using any medication": `Taking medication` is an observable entity only; used drug exposure.
- `Venous stasis` exists only as a finding; used `Venous stasis` (finding), not `Venous stasis syndrome` (disorder).

## Checker issues left in place

- None.

## Questions for a clinician

- (Reconciler, unsettled) Albinism requires generalised congenital achromia **and** white hair **and** iris
  hypopigmentation, following the page's "Present from birth. Involves skin, hair and eyes." Is that
  too strict for a health worker to record, or is generalised absence of colour (with or without
  "from birth") enough, as builder B encoded it?
- (Reconciler, unsettled) Tinea versicolor requires `Scaly skin` (the page's "with fine scale"). Should
  light patches or dark trunk patches without recorded scale still give probable tinea versicolor, as
  the flowchart routing alone suggests (builder B's encoding)? Light patches without scale currently
  lead nowhere.
- Are `Acute confusion` and `Clouded consciousness` both right for "confused" here?
- Does "Using any medication" mean any current medication at all (as encoded), or only potentially
  hepatotoxic ones?
- Is `Exposure to … Drug or medicament` the right way to record "using any medication" (the
  footnote singles out atazanavir)?
- Does `Discoloration of skin` suit as the recorded complaint, given that hyper/hypopigmentation
  and achromia are not its descendants in SNOMED?
