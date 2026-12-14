# Page 38 – Fever: flowchart

Source: APC 2026 page 38 (`static/medical-resources/pack-2026/adult/pages/38.png`). Red box at the
top; "Approach to the patient with a fever not needing urgent attention" below it, ending in a
Yes/No tick-bite question.

Page 38 asks only for the red-box findings that are not already recorded, and opens the rest of its
questions on an earlier answer: severe abdominal pain and right lower abdominal tenderness on
recorded abdominal pain, severe back pain on recorded backache, and the acute-viral-infection
features on a No to the tick question. Malaria, mpox and diphtheria are handed to their own pages.

```mermaid
flowchart TD
    DEF["Fever: temperature ≥ 38°C now or in the past 3 days"]
    DEF --> MAL["Malaria area in past 3 months → consider malaria:<br/>p39 asks about the malaria area for every fever"]
    DEF --> G["p38 asks: shock, stiff neck, purple/red rash,<br/>jaundice, bleeds easily, easy bruising"]
    REC["Already recorded: seizure (warning sign), ACVPU (decreased consciousness,<br/>drowsy/confused), Dyspnea (common symptom), RR, SBP"] --> RB
    G --> RB{"Red box: fever and any of<br/>seizure, decreased consciousness, RR ≥ 30 or difficulty breathing,<br/>shock/SBP &lt; 80, meningitis likely, appendicitis likely,<br/>severe abdominal or back pain, jaundice, easy bleeding or bruising?"}
    RB -- Yes --> URG["Urgent"]
    DEF --> AP{"Abdominal pain recorded (warning sign)?"}
    AP -- Yes --> APQ["p38 asks: tender right lower abdomen, severe abdominal pain"]
    APQ --> RB
    DEF --> BP{"Backache recorded (common symptom)?"}
    BP -- Yes --> BPQ["p38 asks: severe back pain"]
    BPQ --> RB
    DEF --> APP["Approach: p38 asks rash/lesion of skin/genitals/anus/rectum/mouth/eyes,<br/>and tick bite or tick present"]
    APP --> ABC["On abacavir → AHR (131): not modelled"]
    APP --> MPOX{"Lesion and ≥ 1 of headache/backache/body pain, swollen nodes,<br/>T &gt; 38.5, fatigue, sore throat/nasal congestion/cough (already recorded)?"}
    MPOX -- Yes --> MPX["Mpox possible → p40 tasks"]
    DEF --> DIPH{"Sore throat and pseudomembrane in nose/throat<br/>(p53 asks for every sore throat)?"}
    DIPH -- Yes --> DIP["Diphtheria possible → p53"]
    APP --> TICK{"Tick bite or tick present?"}
    TICK -- Yes --> TBF["Tick bite fever likely"]
    TICK -- No --> VIRQ["p38 asks: body pain, recent common cold (headache already recorded)"]
    VIRQ --> VIR{"Any of headache, body pain, recent common cold?"}
    VIR -- Yes --> AVI["Acute viral infection likely (51)"]
    VIR -- No --> REST["Urine dipstick (69); TB (102), HIV (124);<br/>return / discuss / refer: not modelled"]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
| --- | --- | --- |
| Fever definition | `(or (active_condition Fever) (>= Body temperature 38 °C))`. "In the past 3 days" is not expressible | trigger and fever term of every task and rule |
| Malaria area in past 3 months | Page 39's `Check for exposure to a malaria area` opens on `(active_condition Fever)`; page 39's possible rule counts fever as a symptom | page 39 |
| Red box gate | `Shock`, `Stiff neck`, `Purpuric rash`, `Jaundice`, `Bleeds easily`, `Easy bruising` | `Check for urgent fever conditions` |
| Seizure | `Seizure` warning sign | `Urgent: fever with seizure` |
| Decreased consciousness | ACVPU below Alert other than Confused: `Impairment of mental alertness`, `Responds to pain`, `Unresponsive` | `Urgent: fever with decreased level of consciousness` |
| RR ≥ 30 or difficulty breathing | RR vital; `Dyspnea` common symptom | `Urgent: fever with respiratory rate ≥ 30 bpm`, `Urgent: fever with difficulty breathing` |
| Shock/SBP < 80 | `Shock` or SBP vital | `Urgent: fever with shock`, `Urgent: fever with systolic blood pressure < 80 mmHg` |
| Meningitis likely | Fever **and** any of stiff neck, ACVPU voice (drowsy), ACVPU confused, purpuric rash | `Diagnose probable meningitis from fever page`, `Urgent: fever with meningitis` |
| Abdominal pain follow-up | `(and fever (clinical_finding Abdominal pain))` → RLQ tenderness, severe abdominal pain | `Check for appendicitis and severe abdominal pain in fever` |
| Appendicitis likely | Fever **and** RLQ tenderness | `Diagnose probable appendicitis from fever page`, `Urgent: fever with appendicitis` |
| Severe abdominal / back pain | `Abdominal pain` / `Backache` + `Severe`; back pain asked on recorded backache | `Check for severe back pain in fever`, `Urgent: fever with abdominal pain (severe)`, `Urgent: fever with backache (severe)` |
| Jaundice, easy bleeding or bruising | `Jaundice`, `Bleeds easily`, `Easy bruising` | `Urgent: fever with <bullet>` |
| Consider mpox | Fever **and** lesion at any of the six sites **and** any systemic feature. Page 40 follows up | `Diagnose possible mpox from fever page` |
| Consider diphtheria | Fever **and** sore throat **and** pseudomembrane (asked by page 53) | `Diagnose possible diphtheria from fever page` |
| Tick = Yes | Fever **and** `Tick bite` | `Diagnose probable tick bite fever` |
| Tick = No | `(no Tick bite)` opens the viral questions | `Check for acute viral infection in fever with no tick bite` |
| Acute viral infection likely | Fever **and** `(no Tick bite)` **and** any of headache, body pain, recent common cold | `Diagnose probable acute viral infection from fever page` |
| On abacavir; none of above | Cross-references and management | not modelled |
