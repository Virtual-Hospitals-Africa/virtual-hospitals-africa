# Page 38 – Fever: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** The open lists went from 14 + 21 items to 6 + 7, plus
  three small follow-ups opened by an earlier answer:
  - **Not asked again, because already recorded:** seizure (warning sign), decreased consciousness
    and drowsy/confused (the ACVPU consciousness level taken with the vitals), difficulty breathing
    (`Dyspnea`, a common symptom), RR and SBP (vitals). Headache, backache, fatigue, sore throat
    and cough for mpox and the viral branch are common symptoms.
  - **Abdominal pain** is an adult warning sign, so "tender in right lower abdomen" and "severe
    abdominal pain" are asked only once abdominal pain is recorded
    (`Check for appendicitis and severe abdominal pain in fever`). **Severe back pain** is asked
    only once backache (a common symptom) is recorded.
  - **Tick question = No** opens `Check for acute viral infection in fever with no tick bite`
    (body pain, recent common cold), following the arrow.
  - **Malaria → page 39.** Page 39's exposure question now opens on `(active_condition Fever)` as
    well as T ≥ 38, and its possible rule counts fever as a symptom. Page 38 asks nothing for it.
  - **Mpox → page 40.** Page 38 asks only for the lesion sites (6 items); the systemic features are
    already recorded. Page 40's tasks take it from there.
  - **Diphtheria → page 53**, which asks about the pseudomembrane for every sore throat. Page 38
    keeps only the `possible` rule.
- **Fever term.** Every rule's fever condition is `(or (active_condition Fever) (>= Body temperature
  38 °C))`, following the page's definition.
- **Decreased consciousness** = ACVPU `Impairment of mental alertness` (reacts to voice), `Responds
  to pain` or `Unresponsive`, the same concepts page 18 uses. **Drowsy** = ACVPU reacts to voice and
  **confused** = ACVPU `Clouded consciousness` in the meningitis rule. These replace the asked
  `Decreased level of consciousness`, `Drowsy` and `Acute confusion`.
- **Difficulty breathing** = the common symptom `Dyspnea` in the urgent rule. `Dyspnea` is a
  descendant of `Difficulty breathing`, so before this change the old rule already fired on any
  recorded dyspnoea; now nothing asks the broader concept again.
- **Easy bleeding** = `Bleeds easily` (was its parent `Finding of tendency to bleed`), the concept
  page 39 asks, so an answer on either page carries over.
- **Tick bite or tick present** = `Tick bite` only. An attached tick is a tick bite; the two
  infestation concepts (`Infestation caused by Ixodidae` / `Argasidae`) were dropped. This also
  lets a single `(no Tick bite)` open the viral branch.
- **Rash/lesion sites** use page 82's and page 40's concepts: `Skin lesion` (covers `Eruption of
  skin`, its descendant), `Lesion of genitalia`, `Skin lesion` @ `Anal structure`, `Lesion of
  rectum`, `Oral lesion`, `Lesion of eye`. The previous `Eruption` and `Lesion` (morphologic
  abnormality) forms were replaced.
- **Shock/SBP < 80** is an `or` of `Shock` (disorder) and systolic BP < 80. Footnote 1 is not built
  into a shock definition.
- **Purple/red rash** = `Purpuric rash`. **Severe abdominal or back pain** = `Abdominal pain` /
  `Backache` with `Severe (severity modifier)`.
- **Meningitis likely / appendicitis likely** are `probable` rules; the urgent rules reference them
  through `active_condition`.
- **Appendicitis** uses the page's word (`Appendicitis`). **Tick bite fever** = `South African
  tick-bite fever`. **Acute viral infection** = `Acute viral disease`.

## Could not model

- **"Or in the past 3 days"** (fever definition): only the current temperature or an active Fever
  counts.
- **"Not needing urgent attention", "None of the above, or previous malaria test/s negative"**: not
  modelled. The tick question is asked alongside the mpox lesion questions rather than after them,
  and the mpox, diphtheria, tick-bite-fever and viral rules can fire alongside the urgent rule
  (more often than intended).
- **"Unexplained" rash/lesion** (mpox): not modelled, so the rule fires more often.
- **Diphtheria: "mild" fever, "thick grey" layer, "bleeds easily if touched"**: not modelled.
- **Abacavir → check for AHR (131)**, **glucose → 19**, **"if none of above"** (dipstick, TB, HIV,
  return/refer), the tick-bite-fever box's supporting features and all management: not encoded.

## Fires less often than before

- **RLQ tenderness and severe abdominal pain** are asked only when abdominal pain is recorded. A
  febrile patient with RLQ tenderness but no recorded abdominal pain is not asked. Abdominal pain
  on its own is already an Urgent warning sign, so urgency is unchanged.
- **Severe back pain** is asked only when backache is recorded.
- **Decreased consciousness / drowsy / confused** now count only through the ACVPU level (or an
  `Impairment of mental alertness`/`Clouded consciousness` record); a `Decreased level of
  consciousness`, `Drowsy` or `Acute confusion` finding recorded on another page no longer fires
  page 38's rules (page 18 has its own rules for decreased consciousness).
- **Difficulty breathing** recorded as the parent `Difficulty breathing` (e.g. on page 39) rather
  than `Dyspnea` no longer fires page 38's urgent rule.
- **Tick present** without a recorded tick bite no longer makes tick bite fever probable.
- **Diphtheria** depends on page 53 having asked about the pseudomembrane (it does so for every
  sore throat, and sore throat is a common symptom).

## SNOMED gaps

- **Having been in a malaria area**: see page 39 (`History of travel with high risk of exposure to
  communicable disease`).
- **Tick bite fever**: no concept with that name; `South African tick-bite fever` used.
- **Mpox** = `Monkeypox`. **Diphtheria** = `Diphtheria caused by Corynebacterium diphtheriae`.
- **Confusion** (finding): absent; ACVPU `Clouded consciousness` used.
- **Anal lesion**: no precoordinated concept; `Skin lesion` @ `Anal structure`.
- **Throat** = `Pharyngeal structure`; **nose** = `Nasal structure`; **swollen lymph nodes** =
  `Lymphadenopathy`.

## Checker issues left in place

- None.

## Questions for a clinician

- Does "purple/red rash" mean only a purpuric (non-blanching) rash, or any red rash with fever?
- Does "Tick bite fever" map better to `South African tick-bite fever`, `African tick bite fever`,
  or their parent `Spotted fever group rickettsial disease`?
- Is `Tick bite` alone enough for "tick bite or tick present"?
- Is ACVPU "reacts to voice" an acceptable reading of "drowsy" for meningitis likely?
- Is footnote 1 (shock likely) meant as "any of" or "all of"?
- Should "just had a seizure" also include `Post-ictal state` (a warning sign)?
- Should the acute-viral-infection (and tick-bite-fever) rules also require the absence of the
  mpox/diphtheria features ("If none of the above")?
