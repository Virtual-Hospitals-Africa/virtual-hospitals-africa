# Page 39 – Malaria: remaining questions

Final build reconciled from two independent builds (base: builder B). See `reconcile.json`.

## Decisions made

- **Gate, then follow up (2026-12-13).** The key finding is being in a malaria area.
  - `Check for exposure to a malaria area` now asks only that (6 → 1 item). It opens on fever
    (`(active_condition Fever)`, added so page 38's "consider malaria 39" hands off here) or T ≥ 38
    or one of the page's recorded common symptoms.
  - A Yes (with onset within 3 months) opens `Check for malaria symptoms after being in a malaria
    area` (5 items: severe headache, shivering, joint pain, flu-like illness, dry cough).
  - The gated red-box task went from 16 to 8 items. Not asked again, because already recorded:
    decreased consciousness and drowsy/confused (ACVPU), seizure and post-ictal state (warning
    signs), persistent vomiting (warning sign), known diabetes (patient history; the rule uses
    `(active_condition Diabetes mellitus)`, probable on page 19).
  - **Checker fix:** the travel finding is now used in plain form by the follow-up task's trigger,
    and `Anuria` in plain form beside its onset condition, so neither is "checked for but never
    used".
- **Fever counts as a symptom** in the possible-malaria rule (`(active_condition Fever)`), so a
  reported fever plus the malaria area makes malaria possible, as page 38 says. Before, only a
  measured T ≥ 38 counted (fires **more often** than before, as page 38 intends).
- **Suspected malaria is a `possible` diagnosis** ("Suspect malaria if patient in a malaria area in
  the past 3 months and now presents with …"): travel/exposure within 3 months **and** any one of
  the listed symptoms. The list is read as "any of".
- **"Nausea and vomiting or diarrhoea"** is read as (nausea **and** vomiting) **or** diarrhoea,
  literally. The alternative reading (each alone) would fire more often.
- **Exposure question.** `Check for exposure to a malaria area` fires on fever or any of the
  page's symptoms that the app records and asks only about being in a high-risk area. Without it
  nothing would ever record the exposure. This fires widely (every headache or cough patient is
  asked one question about travel). Plain Headache and Cough are triggers only; the diagnosis rule
  uses the page's "severe headache" and "dry cough", asked after a Yes.
- **"In the past 3 months"** is `(<= (onset …) (time_ago 3 months))`, the brief's form for "within".
- **Red box → `Urgent`**, `(and (diagnosis Malaria possible) (or …red-box items…))`. The page says
  "give urgent attention" and does not escalate further. Seizure, post-ictal state and persistent
  vomiting are also adult warning signs at their own levels.
- **"Manage as suspected severe malaria"** → `possible` Complicated malaria with the same evidence
  as the urgent rule. SNOMED has no "Severe malaria"; Complicated malaria is a child of Malaria.
- **Shock:** per the shared decision, "Shock²/systolic BP < 80" is `(or Shock (disorder), SBP < 80)`
  on this page only. Footnote 2 ("If systolic BP < 80, pulse ≥ 100, respiratory rate > 30,
  confusion/restlessness, weakness, shock likely") is not turned into a shock diagnosis rule.
- **Glucose < 3 (< 4 if diabetes):** glucose < 3, or known diabetes and glucose < 4 (mmol/L).
  Known diabetes is `(active_condition Diabetes mellitus)` from the patient's history; it is no
  longer asked.
- **"No urine passed in past 12 hours":** Anuria with onset at least 12 hours ago,
  `(>= (onset Anuria) (time_ago 12 hours))`.
- **"Decreased consciousness, drowsy/confused":** the ACVPU level taken with the vitals, below
  Alert: `Impairment of mental alertness` (reacts to voice, i.e. drowsy), `Clouded consciousness`
  (confused), `Responds to pain`, `Unresponsive`. One urgent rule covers them (was four rules on
  `Decreased level of consciousness`, `Drowsy`, `Clouded consciousness`, `Acute confusion`).
  `Acute confusion` is a warning sign only for older children, not adults.
- **"Just had a seizure"** → Post-ictal state (an adult warning sign).
- **Easy bleeding** = `Bleeds easily`, the same concept page 38 now asks.
- **"Severe general body weakness"** → Asthenia with Severe qualifier.
- The lower algorithm (test positive / negative, the risk question, treatment regimens, review)
  only routes between management options and laboratory results, so it is not modelled. No
  `manage` tasks. Measured items are routine vitals, so there is no `measure` task.

## Could not model

- **Hb < 7:** no haemoglobin observable or unit. The urgent rule (and the complicated-malaria
  rule) fires **less often** than the page intends: a patient whose only danger sign is Hb < 7 is
  not flagged.
- **Malaria test results** (rapid test positive/negative, laboratory microscopy): no observable for
  lab results, so "Malaria test positive" cannot become a probable/definite malaria rule, and
  "If negative, assess for other causes of fever" cannot be routed.
- **Risk-group question** (> 65, pregnant/postpartum, long-term conditions, impaired immunity,
  splenectomy) only chooses between two management branches; not modelled (no manage tasks).
- **"In a malaria area":** the travel concept is broader than a malaria area and does not cover
  people who live in one. The onset of a "history of travel" finding may be when it is recorded,
  not when the travel happened, so the 3-month window is approximate.
- **Onset of anuria:** if the onset is not recorded as a past time, the 12-hour criterion will not
  fire (fires less often).

## Fires less often than before

- Drowsy/confused/decreased consciousness count only through the ACVPU level; a `Drowsy`,
  `Acute confusion` or `Decreased level of consciousness` finding recorded elsewhere no longer
  makes the patient urgent here.
- The page's non-common symptoms (severe headache, shivering, joint pain, flu-like illness, dry
  cough) are asked only after a Yes to the malaria area with an onset within 3 months. If the
  onset is not recorded, they are not asked; a fever, fatigue, muscle pain, nausea and vomiting,
  or diarrhoea still makes malaria possible.

## SNOMED gaps

- **Being in / living in a malaria area:** no concept (searched "travel malaria", "malarial area",
  "endemic area", "exposure to malaria"). Substitute: `History of travel with high risk of exposure
  to communicable disease` (situation), already in VHA's vocabulary.
- **Severe malaria:** no concept; `Complicated malaria` (disorder) used.
- **"Shivering"** (finding) does not exist; used `Shivering or rigors` (finding).
- **"Confusion"** (finding) does not exist; used `Acute confusion` and `Clouded consciousness`.
- **"Weakness" / "Generalized weakness"** (finding) do not exist; used `Asthenia` (finding) with
  `Severe (severity modifier)`.
- **"Shock" (finding)** does not exist; used `Shock` (disorder).
- No `finding_site` values are used on this page.

## Checker issues left in place

- None.

## Questions for a clinician

- Should residence in a malaria area (Limpopo, Mpumalanga, northern KwaZulu-Natal) count as well
  as travel? If so, a separate concept or a VHA-local finding is needed.
- A self-reported fever now triggers the exposure question and counts towards suspecting malaria
  (page 38: "if patient has been in a malaria area in past 3 months, consider malaria"). Is that
  right, given page 39 itself says "temperature ≥ 38°C"?
- Page 44 used `Disease that is endemic in recent area visited` = `Malaria` (observable entity),
  which is malaria-specific. Pages 39 and 44 now both use the travel situation with a 3-month
  onset. Which should the app record?
- Is it acceptable that every patient with a recorded headache, cough, fatigue, muscle pain, nausea,
  vomiting or diarrhoea is asked about travel to a malaria area, or should the exposure question be
  triggered by temperature ≥ 38 only?
- Is "nausea and vomiting or diarrhoea" meant as nausea and vomiting together, or each of the
  three alone?
- Is Asthenia with Severe the right reading of "severe general body weakness", or should it be
  Generalized muscle weakness?
- "No urine passed in past 12 hours": is recording anuria with an onset the expected workflow, or
  should anuria alone count?
