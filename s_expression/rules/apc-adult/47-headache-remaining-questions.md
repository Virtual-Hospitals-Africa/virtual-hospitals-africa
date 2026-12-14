# Page 47 – Headache: remaining questions

Final build, reconciled from builders A and B (base: A). Every difference and its reason is in
`reconcile.json`.

## Decisions made

- **Gate, then follow up (2026-12-13).** Before, two tasks opened on every headache: 29 red-box
  items and 16 flowchart items. Now:
  - **Red box (14 items, from 29).** Every remaining item is a stand-alone red-box sign that makes
    the patient Urgent on its own, so none is gated (see "When not to gate" in the gating brief);
    the list stays over 8 for that reason. What came out:
    - Pregnant / postpartum (2) → asked only when BP ≥ 140/90, the only case where they matter.
    - Sudden severe dizziness → asked only when Dizziness (common symptom) is recorded.
    - Frequent headache → asked only when the headache is getting worse ("worse **and** more
      frequent").
    - Persistent headache + ART (2) → asked only for a patient with known HIV
      (`(active (condition Human immunodeficiency virus infection))`).
    - Persistent vomiting → a warning sign, already recorded; the Urgent rule still uses it.
    - Decreased consciousness, drowsy, clouded consciousness, acute confusion (4) → the
      consciousness vital (ACVPU) records them: Reacts to voice = `Impairment of mental
      alertness`, Confused = `Clouded consciousness`, Reacts to pain = `Responds to pain`,
      `Unresponsive`. Meningitis uses V and C for "drowsy/confused"; decreased consciousness uses
      V, C, P or U.
    - Stroke/TIA (7 → 3): face/arm/leg weakness and numbness are asked as `Muscle weakness` +
      Sudden onset and `Numbness` + Sudden onset. The six face/arm/leg concepts are descendants,
      so page 36's and 152's records match and show as answered.
  - **Flowchart (16 items in one task → six tasks of 1 to 5, following the arrows).** Q1 (body
    pain, recent cold) opens on headache. A recent cold opens Q2 (sinusitis features). Q2 No opens
    the tick-bite question. Q1 No opens Q3 (migraine). Q3 No opens type and site of pain.
  - **Malaria** → page 39, whose "Check for exposure to a malaria area" already opens on Headache.
  - **Gates**: none of page 47's diagnoses is gated as a possible diagnosis. Meningitis "likely"
    fires on any one feature, and stroke/TIA "consider" fires on the key finding itself, so there
    is no key finding that opens several features.
- **Q1 No** is `(no Recent common cold)` and (`(no Generalized aches and pains)` or temperature
  < 38). A patient with a reported fever but T < 38 and body pain gets the migraine question too
  (**more often**, harmless).
- **Q3 No** is `(no recurrent throbbing headache)` or No to both photophobia and phonophobia.
  Nausea is a common symptom and is not part of the No: a patient with throbbing headache and
  nausea but no light/noise sensitivity is migraine likely **and** gets the type/site question.
- **BP pairs** follow Will's convention: BP ≥ 140/90 is systolic ≥ 140 **or** diastolic ≥ 90; BP ≥
  180/110 is systolic ≥ 180 **or** diastolic ≥ 110.
- **"BP ≥ 180/110 and not pregnant"** is encoded without the "not pregnant" clause. VHA's evidence
  code rejects `not`, and `(no Pregnancy)` needs an explicit "not pregnant" record, so it would miss
  men and anyone whose pregnancy status wasn't recorded. A pregnant patient with BP ≥ 180/110 already
  meets the "pregnant and BP ≥ 140/90" line, so inside the red-box `or` the urgent result is the
  same. The clause only chooses page 148 over 177.
- **"1 week postpartum"** is `(<= (onset (clinical_finding Postpartum state)) (time_ago 1 weeks))`,
  using `<=` as the team requires.
- **Meningitis likely** is `probable`: headache and any of stiff neck, ACVPU Reacts to voice or
  Confused ("drowsy/confused"), purpuric rash ("purple/red rash").
- **Consider stroke or TIA** is two `possible` rules. "New sudden" is the Sudden onset qualifier on
  `Muscle weakness` and `Numbness`. Difficulty speaking, after the semicolon, has no qualifier.
- **Sudden severe dizziness**: "sudden severe" is read as covering dizziness too.
- **"Getting worse and more frequent"** is a Worsening headache **and** a Frequent headache.
- **"Headache that wakes patient"** is approximated by Wakes up during night (inside the headache
  `and`).
- **"Persistent headache since starting ART"** is a Chronic persistent headache **and** a recorded
  Highly active antiretroviral therapy procedure finding.
- **Sinusitis** "thick nasal/postnasal discharge" is Nasal discharge + Thick and Posterior rhinorrhea +
  Thick.
- **Tick bite fever** is encoded as African tick bite fever (the page's words; see questions).
- **Muscular neck pain** uses "Myofascial neck pain" (finding). There is no "muscular neck pain" concept.
- **"If none of above, treat as acute viral infection"** is a `possible` Acute viral disease: Q1 = Yes,
  the sinusitis branch recorded as absent (no recent cold, or none of its features), and no tick bite.
- Except for acute viral infection, the flowchart's "No" answers are in the task triggers, not in
  the "likely" rules: each rule's findings are only asked on its branch.
- No `measure` task: BP is a routine vital; CRP has no unit in the language. No `manage` tasks.

## Could not model

- **Patient > 50 years** (giant cell arteritis). No age criterion in the language, so the GCA rule
  fires on temporal headache at any adult age, **more often** than the page intends.
- **Migraine: "disabling" and "resolve completely within 72 hours."** Not modelled; the rule fires
  **more often**.
- **"Since starting ART."** The temporal order isn't modelled. The rule needs a persistent headache
  and a recorded HAART procedure finding (fires **more often** for headache that predates ART, and
  never if ART isn't recorded as that procedure).
- **"More frequent"** (increasing frequency) has no concept; Frequent headache is used.
- **"Headache that wakes patient"**: Wakes up during night isn't headache-specific (it sits inside the
  headache `and`), so it may fire **more often**.
- **"Asymmetric"** weakness/numbness isn't encoded, and since 2026-12-13 neither is "of face, arm
  or leg": any sudden `Muscle weakness` or `Numbness` counts (**more often**, e.g. sudden
  generalised weakness in a febrile illness).
- **Less often since 2026-12-13:**
  - Pregnant/postpartum is asked only once BP ≥ 140/90 is recorded; the Urgent rule needs that BP
    anyway, so nothing is lost if BP is taken.
  - Sudden severe dizziness is asked only if Dizziness was recorded as a common symptom.
  - Persistent headache since ART is asked only if HIV is recorded (history, self-report or a
    probable/definite diagnosis). A patient on ART whose HIV status isn't recorded is not asked.
  - "Drowsy/confused" and "decreased consciousness" rely on the ACVPU vital; a mildly drowsy
    patient scored Alert is missed. `Drowsy`, `Acute confusion` and `Decreased level of
    consciousness` recorded on other pages no longer count here: they are not descendants of the
    ACVPU concepts.
- **"Following a first seizure"** is not timed.
- **Malaria likely** (red box and flowchart): handed to page 39, whose malaria-area question opens
  on headache. The acute-viral-infection "none of above" doesn't exclude malaria (fires slightly
  **more often**; it is only `possible`).
- **Tension headache**: the "pressure-like" quality has no concept; any generalized headache counts
  (**more often**).
- **Sinusitis**: "headache worse on bending forward" has no concept; fires slightly **less often**.
- **Persistent nausea**: only Persistent vomiting is encoded (**less often**).
- **CRP > 5** (GCA review) is a lab value and management.

## SNOMED gaps

- Exposure to / having been in a malaria area in the past 3 months — none.
- On antiretroviral therapy / since starting ART (finding) — none; only `Highly active antiretroviral
  therapy` (procedure).
- "Persistent" (qualifier value) — none; "Chronic persistent" used. No Persistent nausea concept.
- Headache that wakes the patient from sleep — none; Wakes up during night used.
- Headache worse on bending forward — none.
- Tick present (attached tick) — none; Tick bite used.
- Muscular neck pain — none; Myofascial neck pain used.
- Pressure-like headache — none; Generalized headache used.
- "Difficulty speaking" has no FSN; "Difficulty talking" used.
- Asymmetrical (qualifier value) — none fitting.

## Checker issues left in place

- None.

## Questions for a clinician

- Is it acceptable that any sudden muscle weakness or numbness (not only face/arm/leg, not only
  one-sided) with headache makes stroke/TIA possible and the patient Urgent?
- Is ACVPU "Reacts to voice" a fair stand-in for "drowsy"?

- Is probable giant cell arteritis on temporal headache alone acceptable until age can be expressed,
  or should it be `possible` / held back?
- Should "persistent headache since starting ART" fire for any patient on ART with a persistent
  headache? Does the app record ART as a Procedure finding of "Highly active antiretroviral therapy"?
  If not, that urgent criterion never fires.
- Is "sudden severe headache or dizziness" meant as sudden severe dizziness, or any dizziness?
- Does "new sudden" also apply to "difficulty speaking" (encoded without Sudden onset)?
- "Tick bite fever": African tick bite fever only, or the broader Spotted fever group rickettsial
  disease (which also covers Boutonneuse/Mediterranean spotted fever)?
- Should "treat as acute viral infection" be a diagnosis at all, or only management?
- Is Abnormal vision + New the right reading of "new vision problems", or should Visual disturbance
  be used?
- Should "purple/red rash" also include a non-purpuric red rash (e.g. petechial or erythematous)?
