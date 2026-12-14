# Page 46 – Dizziness: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** The open red-box list went from 20 to 8 items, and the
  approach list (7 items in one task) became a chain of small questions that follow the arrows.
  - **Not asked again, because already recorded:** difficulty breathing (`Dyspnea`), nausea and
    vomiting (common symptoms), chest pain (warning sign), pulse, glucose and SBP (vitals), known
    diabetes (`(active_condition Diabetes mellitus)`, patient history).
  - **Stroke/TIA: 8 → 4 items.** `Muscle weakness` and `Numbness` (each `Sudden onset` +
    `Asymmetry`) replace the six face/upper-limb/lower-limb concepts, which are their descendants.
    `Asymmetry` is now carried, as the page says "asymmetric". Stroke/TIA are possible only.
  - **Sudden severe dizziness** opens "abnormal eye movements" and "abnormal walk" (2 items).
  - **Recent head injury** is asked once the trauma assessment records an injury (1 item).
  - **Approach chain:** fainting/collapse (1) → if collapse, fast or deep breathing (2) → if no
    collapse or no fast/deep breathing, hearing loss or tinnitus (2) → if neither, positional
    vertigo and sudden dizziness lasting hours/days (2).
- **Orthostatic hypotension likely** is now a `probable` rule on dizziness **and** `Level of
  reduction in systolic blood pressure on standing` ≥ 20 (the same observable page 45 uses; added
  to the measure task). Q1 = No does not gate Q2–Q4, because the observable is often not recorded
  and requiring it would hide the vertigo questions. So the orthostatic rule can fire alongside
  hyperventilation, positional vertigo or vestibular neuronitis.
- **Trigger.** Every task and rule is anchored on `(clinical_finding Dizziness)`, a recorded common
  symptom.
- **Red box → `Urgent: dizziness with <bullet>`.** The page says "give urgent attention". Chest
  pain carries its own higher warning-sign priority elsewhere.
- **Shock/SBP < 80** is encoded as written: `(or Shock (< SBP 80))`. The footnote is not encoded as
  a shared shock definition.
- **"New sudden severe dizziness with nausea/vomiting, abnormal eye movements/walk"** is read as
  dizziness (Sudden onset + Severe) **and** any of nausea, vomiting, abnormal eye movements or
  abnormal walk.
- **"Difficulty breathing, especially on lying flat with leg swelling"** = `Dyspnea` alone
  ("especially" is emphasis, not a requirement).
- **Recent head injury** = `Injury of head` + `Recent`, asked only after the trauma assessment
  records `Traumatic injury`.
- **Unable to stand without support** → `Unable to stand alone` (not `Unable to stand`, which would
  miss a patient who can stand only with support).
- **"Breathing very … deeply"** → `Excessively deep breathing`.
- **Hyperventilation likely** needs dizziness **and** collapse **and** (tachypnoea **or**
  excessively deep breathing), because the question asks about breathing "before or during the
  collapse".
- **The No branch of the hyperventilation question** is `(or (no Collapse) (and (no Tachypnea) (no
  Excessively deep breathing)))` (De Morgan; `(not …)` is not supported).
- **Hearing loss/tinnitus → Refer** produces no diagnosis; both are `(no …)` exclusions in the two
  vertigo rules and the trigger of the Q4 task.
- **Positional vertigo likely:** sudden-onset `Positional vertigo` plus the exclusions; the
  diagnosis concept is `Positional vertigo` (finding), the page's own term.
- **Vestibular neuronitis likely:** sudden-onset dizziness with onset at least 1 hour ago, nausea
  or vomiting, and the exclusions. The diagnosis concept is `Vestibular neuronitis of inner ear`.
- **No `manage` tasks.** Fluids for shock, ORS, Epley, referrals and TSH are management.

## Could not model

- **Diastolic BP drop ≥ 10** (Q1): no observable for a diastolic postural drop, so orthostatic
  hypotension fires **less often** than the page intends.
- **Anaemia likely (Hb < 12 woman / < 13 man):** haemoglobin has no observable or unit. Page 44
  covers anaemia.
- **Check BP ≥ 140/90 → 148:** a cross-reference. Not encoded here.
- **"Immediately before or during the collapse"** (timing of fast breathing): not modelled.
- **"Lasting seconds"** (positional vertigo): episode duration cannot be expressed.
- **"Lasting hours/days"** (vestibular neuronitis): approximated as onset at least 1 hour ago.
- **Ask about ear symptoms (→ 50), substance use (→ 165), medication review, TSH:** history and
  management steps with no diagnostic rule on this page.

## Fires less often than before

- **Stroke/TIA** now requires `Asymmetry` on weakness and numbness (as the page says); symmetric
  weakness or numbness no longer counts.
- **Abnormal eye movements / walk** are asked only once sudden severe dizziness is recorded (the
  urgent rule already required it).
- **Recent head injury** is asked only once the trauma assessment records an injury. A head injury
  that the nurse did not record as an injury in the vitals is not asked about here.
- **Difficulty breathing** recorded as the parent `Difficulty breathing` (rather than `Dyspnea`)
  no longer counts here.
- **Fast or deep breathing** is asked only after a collapse is recorded; **hearing loss/tinnitus**
  only once collapse is No or fast/deep breathing is No; the **type of dizziness** only once both
  hearing loss and tinnitus are No. The probable rules already required these answers.

## SNOMED gaps

- **Dizziness precipitated by head movements:** no precoordinated concept and no "head movement"
  concept for `Provoked by`. The substitute is `Positional vertigo` (finding).
- **Diastolic postural drop:** no observable.
- `Vestibular neuronitis` (disorder) has no FSN; `Vestibular neuronitis of inner ear` (disorder) is
  used.
- `Hyperventilation` and `Positional vertigo` exist only as findings; they are used as the
  diagnosis concepts.
- "Asymmetrical" qualifier: none; `Asymmetry` used.

## Checker issues left in place

- None.

## Questions for a clinician

1. Should orthostatic hypotension (Q1 = Yes) stop the vertigo questions, as the arrow implies? The
   build asks them anyway, because the systolic drop is often not measured.
2. Should positional vertigo be diagnosed as `Benign paroxysmal positional vertigo` (the page
   recommends the Epley manoeuvre, which treats BPPV)?
3. Is "onset at least 1 hour ago" a reasonable cut-off between "seconds" (positional vertigo) and
   "hours/days" (vestibular neuronitis)?
4. Should the hyperventilation rule require a collapse, or does fast/deep breathing with dizziness
   alone count?
5. Should a head injury be asked about for every dizzy patient, rather than only after the trauma
   assessment records an injury?
6. Should vestibular neuronitis explicitly exclude positional vertigo (`(no Positional vertigo)`),
   since the page separates them by episode duration, which the system cannot record?
