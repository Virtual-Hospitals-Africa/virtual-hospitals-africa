# Page 78 – Back pain: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** Open items went from 21 + 3 + 19 to 12 + 3 + 5 + 2 + 2 +
  8 + 3, and no patient sees more than the first task, the Q1 task and whichever branch applies:
  - The first task keeps **12 items, over the 8 target**: the red box has eight stand-alone
    bullets, and three of them need several concepts (retention / urinary incontinence / faecal
    incontinence; saddle / leg numbness; leg weakness / difficulty walking). None of them names a
    diagnosis to gate on, and none can be dropped without losing a red-box sign.
  - Nausea and vomiting (pancreatitis) are common symptoms and are no longer asked.
  - Flank pain → dipstick (unchanged). Leucocytes/nitrites → `Check for complicated
    pyelonephritis in back pain` (confusion, diabetes, male, pregnant, post menopause; vomiting and
    sepsis vitals are already recorded). Blood → `Check for kidney stone in back pain` (sudden
    severe one-sided flank pain, radiating to groin). Before, all seven were in the first task. No
    possible diagnosis was invented for these gates: uncomplicated pyelonephritis is already
    probable on leucocytes/nitrites, and the page names no "consider kidney stone".
  - Approach Q1 (`Check for TB symptoms in back pain`: weight loss, night sweats; cough and fever
    are common symptoms recorded Yes or No at triage). Q1 = Yes → TB possible → page 102.
  - Q2 (`Check for back pain needing an x-ray`, 8 items) opens only on No to all four Q1 items.
  - Q3 (`Check for inflammatory back pain`, 3 items) opens only on No to every Q2 item and backache
    onset ≤ 6 weeks. `Exercise relieves symptom` (pain better with exercise) is new, and is now a
    No-condition of mechanical back pain.
  - Mpox: the page's own possible-mpox rule and its six lesion items are removed. Page 82's
    `Diagnose possible mpox from skin symptoms` already fires on a rash/lesion plus backache, and
    page 40 follows up. **Fires less often:** a back-pain patient's rash or lesion is no longer
    asked about here, so it counts only once recorded (e.g. through the skin complaint, page 82).
  - The mechanical rule's Q2 No-conditions now use `(no (clinical_finding …))`, the exact form the
    Q2 task asks, instead of `(no (active (condition …)))`.
- **Trigger.** Every task and the Urgent rule are anchored to the common symptom
  `(clinical_finding (snomed_concept "Backache" "finding"))`.
- **Urine dipstick** is a separate task, triggered by back pain **and** flank pain, as in "If flank
  pain, check urine dipstick". It checks for leucocytes, nitrites and blood.
- **Complicated pyelonephritis.** No SNOMED concept exists, so the probable rule diagnoses
  `Acute pyelonephritis`. The Urgent rule writes out the page's criteria (flank pain, leucocytes or
  nitrites, any of vomiting/sepsis/diabetes/pregnant/post menopause) instead of using
  `(active_condition Acute pyelonephritis)`, because the uncomplicated rule (outside the red box)
  diagnoses the same concept and would otherwise be made urgent.
- **Male** (complicated pyelonephritis) is encoded as `(clinical_finding (snomed_concept "Male" "finding"))`
  in the check_for, the complicated rule and the Urgent rule. If VHA records sex only
  demographically it never matches, and those rules fire **less often** for men (see questions).
- **Pancreatitis and AAA** probable rules include `Backache`, since the red box states them for
  "the patient with back pain".
- **Sepsis (footnote 1)** is encoded as this page's own logic: SBP < 80, pulse ≥ 100,
  respiratory rate > 30, Acute confusion. No shared sepsis definition was built.
- **Pancreatitis** is diagnosed as `Acute pancreatitis` (the page describes sudden onset);
  plain `Pancreatitis` also exists.
- **Kidney stone**: blood in urine **and** flank pain qualified Sudden onset + Severe + Unilateral
  **and** Radiating pain with finding site Inguinal region structure.
- **Numbness of buttocks, perineum** → `Numbness of saddle area`; legs → `Numbness of lower limb`.
- **Recent injury** → `Traumatic injury` (descendants match).
- **Check for TB** (Q1 = Yes) is a `possible` Tuberculosis rule.
- **Mechanical back pain likely** (Q1, Q2 and Q3 all No) is a `probable` rule that needs each
  Q1–Q3 item explicitly recorded as No, plus back pain onset within the last 6 weeks (written
  `(<= (onset Backache) (time_ago 6 weeks))`, the No side of "for > 6 weeks"; only `>=`/`<=` are
  accepted). The concept is `Mechanical low back pain` because "Mechanical back pain" doesn't exist. It is narrower (low back only).
- **Osteoporosis and HIV** are checked for as plain disorders (no `Known present` qualifier), so that
  their `(no …)` form in the mechanical rule matches the check_for.
- **Uncomplicated pyelonephritis**: probable Acute pyelonephritis from flank pain and
  leucocytes/nitrites. It also fires whenever the complicated rule fires (same concept, harmless).
- **Mpox** (consider → `possible` Monkeypox): handed to page 82's rule (see above).

## Could not model

- **Age** (> 50 years in Q2, < 40 years in Q3): the language has no age criterion. The mechanical
  rule therefore fires **more often** than intended (it can't exclude patients over 50).
  Inflammatory back pain isn't encoded at all (see SNOMED gaps).
- **"x-ray unavailable or abnormal"** and **"recent"** (injury): not representable. The Urgent rule
  fires **more often** (any recorded traumatic injury with back pain).
- **"Unexplained"** rash: see page 82.
- **"Sleep disturbed by pain"** → `Sleep pattern disturbance` (cause not expressible).
  **"Morning stiffness lasting > 30 minutes"** → `Stiff back` qualified `Morning`; the duration is not expressible.
- **"Pain better with exercise"** → `Exercise relieves symptom` (finding).
- **"Does not get better with rest"**: no concept (`Pain relief by rest` exists, but a No to it is
  not a Yes-answerable question). Not part of the mechanical rule's No-conditions, so that rule can
  fire for patients with this feature.
- **Q2 = Yes → doctor back x-ray** and **Unsure** branches: management only, no diagnosis named.
- "May also have fatigue": descriptive note, not encoded.

## SNOMED gaps

- Complicated pyelonephritis / uncomplicated pyelonephritis → `Acute pyelonephritis` (disorder).
- Bowel retention: no fitting concept (constipation would be broader). Only urinary retention and both
  incontinences encoded.
- Numbness of buttock / perineum → `Numbness of saddle area`.
- Pain radiating to groin → `Radiating pain` + finding site `Inguinal region structure`.
- Mechanical back pain → `Mechanical low back pain` (finding).
- Inflammatory back pain: none found (`Axial spondyloarthritis` is a disease, not this finding).
  **The "Inflammatory back pain likely" rule is not encoded.**
- Oral steroid use → `Use of steroids` (not route-specific).
- Back surgery → `History of spinal surgery` (situation).
- Lesion of anus (disorder): not found; anal lesions not encoded.
- Weight loss → `Weight decreased`; body pain → `Generalized aches and pains`; mpox → `Monkeypox`.
- Not better with rest, pain disturbing sleep: none. Pain better with exercise → `Exercise
  relieves symptom` (generic, not pain-specific).
- Inflammatory back pain: `Inflammatory pain` (finding) exists but is not back-specific; not used.

## Checker issues left in place

- None. The first task's 12 items are over the 8 target (see Decisions made).

## Questions for a clinician

- Should "Recent injury" be limited to back injury, or any injury?
- Is "Check for TB" right as a possible TB diagnosis, or only a pointer to page 102?
- Should mechanical back pain still be diagnosed when the health worker hasn't answered every Q1–Q3
  item (the rule currently needs an explicit No for each)?
- Is Acute pancreatitis acceptable for "pancreatitis", and Mechanical low back pain for "mechanical back pain"?
- Does VHA record the patient's sex as a `Male` (finding)? If sex is demographic only, the "male"
  factor for complicated pyelonephritis never matches and needs a different form.
- Is `Traumatic injury` alone acceptable for "recent injury and x-ray unavailable or abnormal",
  given that primary-care clinics usually cannot x-ray on the spot?
- Should "Inflammatory back pain likely" be diagnosed as `Inflammatory pain` (finding), so Q3 = Yes
  has a rule of its own?
- Mechanical back pain cannot exclude patients over 50 or under 40, or pain not better with rest
  (no age criterion, no concept), so it can also fire for patients the page
  would route to x-ray or to inflammatory back pain. Should the rule stay, or be dropped until
  these can be expressed?
