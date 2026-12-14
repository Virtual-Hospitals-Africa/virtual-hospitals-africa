# Page 46 – Dizziness: flowchart

Source: APC 2026 page 46 (`static/medical-resources/pack-2026/adult/pages/46.png`).

Page 46 asks the red-box items that are not already recorded (8). Abnormal eye movements and walk
are asked once sudden severe dizziness is recorded, a recent head injury once an injury is
recorded. The approach follows the arrows: fainting/collapse first, then fast or deep breathing
only after a collapse, hearing loss or tinnitus on Q2 = No, and the type of dizziness on Q3 = No.

```mermaid
flowchart TD
    START["Patient with dizziness"] --> G["p46 asks: sudden asymmetric weakness/numbness, difficulty speaking,<br/>visual disturbance (stroke/TIA → 152); sudden severe dizziness;<br/>unable to stand without support; shock; irregular pulse"]
    REC["Already recorded: Dyspnea, nausea, vomiting (common symptoms),<br/>chest pain (warning sign), injury (trauma assessment),<br/>pulse, glucose, SBP (vitals), known diabetes"] --> RB
    G -- "Sudden severe dizziness" --> EYE["p46 asks: abnormal eye movements, abnormal walk"]
    START --> INJ{"Injury recorded?"}
    INJ -- Yes --> HEAD["p46 asks: recent head injury"]
    G --> RB{"Any of (red box):<br/>stroke/TIA signs · sudden severe dizziness with nausea/vomiting, abnormal eye movements/walk ·<br/>difficulty breathing · chest pain · recent head injury · unable to stand without support ·<br/>shock/SBP &lt; 80 · pulse &lt; 50 or irregular · glucose &lt; 3 (or &lt; 4 if diabetes)"}
    EYE --> RB
    HEAD --> RB
    RB -- Yes --> URG["Urgent"]
    START --> COL["p46 asks: fainting/collapse attacks?"]
    START --> M["Measure BP lying 5 min, then standing 3 min"]
    M --> Q1{"Systolic BP drop ≥ 20<br/>(or diastolic drop ≥ 10: not modelled)?"}
    Q1 -- Yes --> OH["Orthostatic hypotension likely"]
    COL -- Yes --> Q2{"p46 asks: breathing very quickly or deeply<br/>immediately before or during the collapse?"}
    Q2 -- Yes --> HV["Hyperventilation likely"]
    COL -- No --> Q3
    Q2 -- No --> Q3{"p46 asks: hearing loss or tinnitus?"}
    Q3 -- Yes --> REF["Refer"]
    Q3 -- No --> Q4{"p46 asks: sudden dizziness on head movement (positional vertigo);<br/>sudden dizziness lasting hours/days"}
    Q4 -- "Sudden, seconds, head movements" --> PV["Positional vertigo likely"]
    Q4 -- "Sudden, hours/days, nausea/vomiting" --> VN["Vestibular neuronitis likely"]
    VN --> NONE["Ear symptoms (50), substance use (165), medication review, Hb (44),<br/>BP ≥ 140/90 (148), TSH, refer: not modelled"]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
| --- | --- | --- |
| Patient with dizziness | `(clinical_finding Dizziness)` (a recorded common symptom) | trigger of every task and rule |
| Red box asked | 8 items not already recorded | `Check for urgent dizziness conditions` |
| Stroke/TIA | `Muscle weakness`, `Numbness` (each `Sudden onset` + `Asymmetry`), `Difficulty talking`, `Visual disturbance` (each `Sudden onset`) | `Diagnose possible stroke with dizziness`, `Diagnose possible TIA with dizziness`, four `Urgent` rules |
| Sudden severe dizziness → eye movements, walk | `Dizziness` + `Sudden onset` + `Severe` opens the questions | `Check for abnormal eye movements or walk in sudden severe dizziness` |
| Sudden severe dizziness with nausea/vomiting, abnormal eye movements/walk | sudden severe dizziness **and** any of nausea, vomiting, `Disorder of eye movements`, `Abnormal gait` | `Urgent: dizziness with dizziness (sudden onset, severe) and …` |
| Injury → recent head injury | `Dizziness` **and** `Traumatic injury` (trauma assessment) | `Check for recent head injury in dizziness`, `Urgent: dizziness with injury of head (recent)` |
| Difficulty breathing; chest pain | `Dyspnea` common symptom; `Chest pain` warning sign | `Urgent: dizziness with <bullet>` |
| Other red-box items | as asked, or vitals | `Urgent: dizziness with <bullet>` |
| Ask about fainting/collapse | `Collapse` | `Check for collapse attacks in dizziness` |
| Measure lying/standing BP | lying and standing systolic/diastolic, systolic reduction on standing | `Measure lying and standing BP for dizziness` |
| Q1 = Yes | systolic reduction ≥ 20 | `Diagnose probable orthostatic hypotension with dizziness` |
| Q2 asked | dizziness **and** collapse | `Check for fast or deep breathing in dizziness with collapse` |
| Q2 = Yes | collapse **and** (tachypnoea or excessively deep breathing) | `Diagnose probable hyperventilation with dizziness` |
| Q2 = No → Q3 asked | `(or (no Collapse) (and (no Tachypnea) (no Excessively deep breathing)))` | `Check for hearing loss or tinnitus in dizziness` |
| Q3 = No → Q4 asked | `(no Hearing loss)` **and** `(no Tinnitus)` | `Check for type of sudden dizziness` |
| Q4 → Positional vertigo likely | sudden-onset `Positional vertigo` plus the Q2/Q3 Nos | `Diagnose probable positional vertigo with dizziness` |
| Q4 → Vestibular neuronitis likely | sudden-onset dizziness with onset ≥ 1 hour ago **and** nausea or vomiting, plus the Q2/Q3 Nos | `Diagnose probable vestibular neuronitis with dizziness` |
| Q3 = Yes → refer; anaemia; "if none of the above" | referral / management; Hb has no observable | none |

## Notes

- Q1 is modelled for the systolic drop only, and does not gate Q2–Q4: the orthostatic hypotension
  rule fires alongside the others (see remaining-questions).
- "Lasting seconds" (positional vertigo) cannot be expressed; "lasting hours/days" (vestibular
  neuronitis) is approximated as onset at least 1 hour ago.
