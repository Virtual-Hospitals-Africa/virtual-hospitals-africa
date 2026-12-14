# Page 87 – Generalised non-itchy rash: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).**
  - **Entry.** Page 82 asks every skin complaint about a generalised rash. A Yes opens one question
    here: is it itchy (`Itching`, asked exactly, so "None of the above" records the No)? An itchy one
    belongs to page 84. A No opens the page's questions, all triggered by `(and Generalized rash (no
    Itching))`, and every rule here now requires that No too. If itching was the complaint, the
    question shows as already answered and this page stops there.
  - **First task** (6 items, down from 21): tick bite / tick present (3) and the syphilis and HIV
    results (3).
  - **Body pain** for tick bite fever is asked only on a tick Yes (1); headache (common symptom) and
    temperature (vital) are already recorded.
  - **HIV risk in the past 6 weeks** is asked only when both tests are negative (1), following the
    arrows.
  - **Mpox → page 40, via page 82.** This page's own possible-mpox rule and its 11 lesion and symptom
    questions were removed: page 82's possible-mpox rule fires on any rash (`Generalized rash` is a
    descendant of `Eruption of skin`) plus a systemic feature already recorded, and page 40 takes
    it from there.
  - **Drug rash → page 88.** This page's possible-drug-rash rule and its `Exposure to … Drug or
    medicament` question were removed: page 88 asks "new medication commenced?" on every
    generalised rash and makes drug rash possible when it was within 3 months.
- **Red box is pointer-only** ("Check if the patient needs urgent attention ⮌ 82"). No priority
  evaluation on this page. The page's own diagnostic logic (bullets and the syphilis/HIV flowchart)
  is encoded.
- **Tick bite fever likely → probable `Spotted fever group rickettsial disease`**, the common parent of
  `African tick bite fever` and `South African tick-bite fever` (both are "tick bite fever" in SA).
  "Tick present" = `Infestation caused by Ixodidae` or `… Argasidae` (no generic tick-infestation concept).
  "Body pain" = `Generalized aches and pains`.
- **The tick-bite-fever rule also requires the non-itchy generalised rash** (page context, as in
  every other diagnosis rule here).
- **Syphilis reactive → probable `Secondary syphilis`** (rash and `Syphilis titer detected`). Applies
  whatever the HIV result is, as the page's branches are side by side.
- **HIV positive → "Give routine HIV care"** is management only; not encoded.
- **Syphilis and HIV negative** = `Syphilis titer not detected` and `Human immunodeficiency virus not detected`.
  - At risk of HIV in past 6 weeks = exposure to `Human immunodeficiency virus` (organism) with onset
    `<=` 6 weeks → possible `Acute human immunodeficiency virus infection` ("may be part of HIV
    seroconversion illness").
  - Not at risk → probable `Viral exanthem` ("Non-specific viral rash likely"): exposure answered No,
    or exposure onset `>=` 6 weeks ago.
- Time comparisons use only `<=` / `>=`, per the all-pages decision.
- No `measure` task: temperature is a routine vital.

## Could not model

- **Fires less often (2026-12-13):** every rule here now needs itching answered No, so an
  unanswered itch question stops the page. Tick bite fever's body pain is asked only on a tick Yes,
  which the rule needs anyway. Mpox now relies on page 82's rule, whose features that are not common
  symptoms (lymph nodes, nasal congestion, body pain) count only if recorded elsewhere, and which
  no longer counts lesions at other sites asked here (they cannot change the outcome on a
  generalised rash, which already satisfies "rash or lesion"). Drug rash now needs page 88's
  `New medication commenced` rather than an exposure to a drug with an onset date.
- "Unexplained" rash (mpox): not expressible; page 82's mpox rule fires more often than the page
  intends.
- "Patient may have temperature ≥ 38°C, headache, lymphadenopathy, muscle pain/body aches" under the
  viral rash box is descriptive, not a criterion; not encoded.
- "Rash often on palms and soles. May have wart-like lesions on genitals and patchy hair loss" is
  descriptive of secondary syphilis; not used as criteria.
- "If rash persists ≥ 2 weeks or diagnosis uncertain, discuss/refer", "Repeat HIV test after 6 weeks",
  safe sex advice, paracetamol, treat syphilis, routine HIV care: management/referral steps.
- "Tick present" uses hard- and soft-tick infestation concepts; a tick seen but not recorded as an
  infestation will not match.
- Exactly 6 weeks: the `<=` and `>=` onset comparisons overlap at the boundary instant; negligible.
- "Test for syphilis and HIV" is an instruction to test; only the results are used as evidence.

## SNOMED gaps

- No generic "tick present / tick infestation" concept; used Ixodidae and Argasidae infestations.
- "Syphilis reactive" / "negative": no reactive-test finding; used `Syphilis titer detected` / `not detected`.
- "Body pain": used `Generalized aches and pains`. "Non-specific viral rash": used `Viral exanthem`.
- "Tick bite fever" has no exact concept; used the spotted-fever-group parent.
- "At risk of HIV" has no concept matching the footnote; used the exposure-to-HIV-organism finding pattern.

## Checker issues left in place

- None.

## Questions for a clinician

- Is `Spotted fever group rickettsial disease` acceptable for "tick bite fever", or should it be the
  specific `African tick bite fever` (build A's choice) or `Boutonneuse fever` (R. conorii, "South
  African tick-bite fever")? The parent covers both but also non-African rickettsioses.
- Does the intake record syphilis/HIV results as `Syphilis titer detected/not detected` and
  `Human immunodeficiency virus not detected`, or as test procedures with values? If the latter, the
  syphilis and viral-rash rules need a different evidence form.
- Is "Syphilis titer detected" an acceptable recording of a reactive syphilis test (RPR/rapid test)?
- Should "HIV positive" produce a diagnosis (e.g. probable HIV infection) here, or is routine HIV
  care on page 126 enough?
- Is the "No" branch (no HIV risk) correctly read as "no exposure, or exposure more than 6 weeks ago"?
- Will an HIV-exposure finding record an onset date for the 6-week comparison? Without it, the
  seroconversion rule cannot fire and the viral-rash rule fires only on an explicit No.
