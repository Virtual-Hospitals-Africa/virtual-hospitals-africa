# Page 84 – Generalised itchy rash: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).**
  - **Entry.** The page opens on `(and (clinical_finding Itching) (clinical_finding Generalized
    rash))`. Page 82 asks every skin complaint about a generalised rash, so itching plus that Yes
    opens this page, mirroring how page 86 opens on itching plus a rash No. Before, the task opened
    on `Pruritic rash`, which no task asks for, so in practice it hardly ever opened. A recorded
    `Pruritic rash` still satisfies `Itching` (it is a descendant), but now also needs the
    generalised rash.
  - **First task: one key finding per picture** (7 items, down from 18): red itchy bumps, burrows,
    hyperpigmentation, dry skin, sudden wheals, diffuse red rash and new medication.
  - **Site questions on the key finding's Yes**, each its own task: burrows → scabies sites (4),
    hyperpigmentation → bumps on limbs/trunk/face (3), dry skin → eczema sites (4). The page names no
    "consider X", so these follow-ups open on the Yes finding, not on a possible diagnosis.
  - **Scabies and eczema are shared with page 85**, whose bullets say "scabies likely → 84" and
    "eczema likely → 84". Their follow-ups and probable rules open on itching + any rash (`Eruption
    of skin`) + the key finding, so they serve both pages. Page 85 asks only burrows and dry skin.
    Page 85's own scabies and eczema probable rules were removed (one probable rule per disorder).
    The eczema follow-up needs a rash, so page 86's "very dry skin" (itch with no rash) does not
    open it.
  - **Insect bites hand off to page 85** ("insect bites likely → 85"). Page 84 asks page 85's
    question (`Papule of skin` with `Red color`), and page 85's probable rule and its blisters/crusts
    follow-up take it from there. Page 84's own insect-bites rule was removed.
  - **Drug rash → page 88.** Page 84 keeps "drug rash likely" as a probable rule. `New medication
    commenced` is also asked by page 88 on every generalised rash; the follow-up list shows it once.
    A probable drug rash here and page 88's possible one would be inserted at the same moment, and
    only the higher certainty is kept, so page 88's severity task now also opens on a probable drug
    rash.
- **Red box is pointer-only** ("Check if the patient needs urgent attention ↻ 82"): no priority
  evaluation.
- **"Red itchy crops of bumps"** is now `Papule of skin` with `Red color` (was `Grouped`), the same
  question as page 85's "red itchy bumps", so one answer serves both pages.
- **Scabies:** burrows **and** red bumps at one of the listed sites (finger webspaces, axillae,
  waist, genitals). "Very itchy, especially at night" is covered by the itching; "especially at
  night" is not required.
- **PPE:** hyperpigmentation is recorded as a separate finding (`Hyperpigmentation of skin`) with
  papules on limbs/trunk/face; diagnosis concept is the HIV-specific PPE concept (the only one).
- **Eczema:** dry (`Xeroderma`) **and** scaly skin at wrist, ankle, antecubital or popliteal region.
- **Urticaria:** `Wheal` with `Sudden onset`. "Usually disappear within 24 hours" is not required.
- **Drug rash:** diffuse erythematous rash **and** a new medication commenced within the last 3
  months, written `(<= (onset …) (time_ago 3 months))` per the time-comparator rule.
- Management boxes (all treatment, advice, referral, "test for HIV", cross-references to 48, 51,
  85, 88, 93, 98, 124, 138) are management, not modelled.

## Could not model

- Scabies and eczema now fire **less often** in one case: their sites are asked only after burrows
  or dry skin is a Yes. A site recorded some other way still counts, but burrows or dry skin are
  required, as before.
- PPE fires as before (it already required hyperpigmentation). Insect bites now needs `Red color`
  on the bumps rather than `Grouped`: "crops" is no longer required (**more often**).
- "Appeared within 3 months of starting a new medication" relates two event times; the language can
  only compare one onset with now. Approximated as medication started within the last 3 months:
  fires less often when a rash began soon after a medication started more than 3 months ago. Also
  depends on the onset of `New medication commenced` being recorded as the start date, not the
  date it was entered.
- "Usually disappear within 24 hours" (lesion duration) and "especially at night" (timing of itch).
- "Mainly on trunk, arms and legs" for drug rash: descriptive; not required.

## SNOMED gaps

- "Scabies" (disorder) does not exist → `Infestation caused by Sarcoptes scabiei var hominis`.
- "Dry skin" (finding) does not exist → `Xeroderma` (disorder).
- No "Hyperpigmented" qualifier → separate `Hyperpigmentation of skin` finding.
- No "red papule" concept → `Papule of skin` with `Red color`.
- No PPE concept without HIV cause → `Papular pruritic eruption of skin due to human immunodeficiency virus infection`.

## Checker issues left in place

- None.

## Questions for a clinician

- Should the insect-bites rule require one of the "may have" features (blisters, dark healed
  lesions, scratch marks) to avoid firing alongside scabies/PPE?
- For scabies, should burrows alone suffice (burrows are often not seen, and the site question is
  only asked once they are)? Or should red bumps at the sites open the question instead?
- For eczema, is "dry skin" the right key finding to open the site question, or should scaly skin?
- Is diagnosing the HIV-specific PPE concept acceptable before HIV status is known?
- Is "medication started within the last 3 months" an acceptable stand-in for "rash appeared
  within 3 months of starting a new medication"?
- Should the eczema sites be the fossae (`Structure of cubital fossa`, `Popliteal fossa structure`,
  narrower) instead of the antecubital and popliteal regions used now?
