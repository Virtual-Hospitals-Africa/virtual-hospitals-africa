# Page 45 – Collapse/Falls: flowchart

Source: APC 2026 page 45 (`static/medical-resources/pack-2026/adult/pages/45.png`). The red box is a
flat "any of" list; the lower half of the page ("Approach to the patient who has collapsed not
needing urgent attention") is a Yes/No algorithm.

Page 45 asks the red-box items that are not already recorded (16, see remaining-questions for why
that is over 8). Severe abdominal pain and the pregnancy-with-bleeding bullet are asked once
abdominal pain is recorded, severe back pain once backache is recorded. Sudden collapse hands off
to page 28 (anaphylaxis). The approach questions follow the arrows: fast or deep breathing only
after Q1 = No, the faint warning symptoms only after Q2 = No.

```mermaid
flowchart TD
    C["Patient has collapsed (Collapse/Falls)"] --> G["p45 asks: sudden asymmetric weakness/numbness, difficulty speaking,<br/>visual disturbance (stroke/TIA → 152); sudden collapse; shock;<br/>palpitations; irregular pulse; family history of collapse or sudden death;<br/>abnormal ECG; heart problem; collapse with exercise;<br/>collapse after vaccination; vomited blood; blood in stool"]
    REC["Already recorded: injury (trauma assessment), consciousness (ACVPU),<br/>seizure, chest pain, abdominal pain (warning signs),<br/>Dyspnea, backache (common symptoms), pulse, glucose, SBP (vitals), diabetes"] --> RB
    G -- "Sudden collapse" --> ANA["Anaphylaxis possible → p28 asks the allergy signs/exposures"]
    C --> AP{"Abdominal pain recorded?"}
    AP -- Yes --> APQ["p45 asks: severe abdominal pain; pregnant, missed or overdue period;<br/>vaginal bleeding"]
    C --> BP{"Backache recorded?"}
    BP -- Yes --> BPQ["p45 asks: severe back pain"]
    G --> RB{"Any red-box item?"}
    APQ --> RB
    BPQ --> RB
    RB -- Yes --> URG["Urgent"]
    C --> M["Measure BP lying 5 min, then standing 3 min"]
    M --> Q1{"Systolic BP drop ≥ 20<br/>(or diastolic drop ≥ 10: not modelled)?"}
    Q1 -- Yes --> OH["Orthostatic hypotension likely"]
    Q1 -- No --> Q2{"p45 asks: breathing very quickly or deeply<br/>immediately before or during the collapse?"}
    Q2 -- Yes --> HV["Hyperventilation likely"]
    Q2 -- No --> Q3{"p45 asks: light-headedness, sweating, weakness, vision changes<br/>(dizziness, nausea already recorded) before the collapse?"}
    Q3 -- Yes --> CF["Common faint likely"]
    Q3 -- No --> OTH["Coughing/swallowing/head turning: refer; known diabetes → 145;<br/>ECG, Hb (44), substance use (165), BP ≥ 140/90 (148): not modelled"]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
| --- | --- | --- |
| Patient has collapsed | `(or Collapse Falls)` (Falls from the page title; unsettled) | trigger of every task and rule |
| Red box asked | 16 items not already recorded | `Check for urgent collapse/falls conditions` |
| Stroke/TIA | `Muscle weakness`, `Numbness` (each `Sudden onset` + `Asymmetry`), `Difficulty talking`, `Visual disturbance` (each `Sudden onset`) | `Diagnose possible stroke after collapse/falls`, `Diagnose possible TIA after collapse/falls`, four `Urgent` rules |
| Sudden collapse + allergy signs → check for anaphylaxis 28 | `Collapse` + `Sudden onset` → possible anaphylaxis; page 28's gated task asks the signs and exposures and decides urgency | `Diagnose possible anaphylaxis after sudden collapse` |
| Recent injury | `Traumatic injury` from the trauma assessment | `Urgent: collapse/falls with traumatic injury` |
| Decreased consciousness | ACVPU `Impairment of mental alertness`, `Clouded consciousness`, `Responds to pain`, `Unresponsive` | `Urgent: collapse/falls with decreased level of consciousness` |
| Difficulty breathing | `Dyspnea` common symptom | `Urgent: collapse/falls with difficulty breathing` |
| Abdominal pain follow-up | `(and complaint Abdominal pain)` → severe abdominal pain, pregnancy, missed period, period late, vaginal bleeding | `Check for severe abdominal pain or pregnancy with bleeding in collapse/falls` |
| Back pain follow-up | `(and complaint Backache)` → severe backache | `Check for severe back pain in collapse/falls` |
| Other red-box items | as asked, or vitals / warning signs | `Urgent: collapse/falls with <bullet>` |
| Measure lying/standing BP | lying and standing systolic/diastolic, systolic reduction on standing | `Measure lying and standing blood pressure after collapse/falls` |
| Q1 = Yes | systolic reduction ≥ 20 | `Diagnose probable orthostatic hypotension after collapse/falls` |
| Q1 = No → Q2 asked | systolic reduction < 20 | `Check for fast or deep breathing before collapse` |
| Q2 = Yes | reduction < 20 **and** (tachypnoea or excessively deep breathing) | `Diagnose probable hyperventilation after collapse/falls` |
| Q2 = No → Q3 asked | reduction < 20 **and** No to both | `Check for faint warning symptoms before collapse` |
| Q3 = Yes | as above **and** any of dizziness, light-headedness, nausea, sweating, asthenia, visual disturbance | `Diagnose probable common faint after collapse/falls` |
| Q3 = No; final box; Hb; ECG; substance use; BP ≥ 140/90 | referrals and cross-references; Hb has no observable | not encoded |

## Notes

- "Not needing urgent attention" cannot be expressed as a negation of the priority evaluation; the
  flowchart rules fire whenever their evidence is present.
- Timing words ("immediately before or during", "before the collapse") are not modelled.
