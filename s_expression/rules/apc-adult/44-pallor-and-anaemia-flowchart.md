# Page 44 – Pallor and anaemia: flowchart

Source: APC 2026 page 44 (`static/medical-resources/pack-2026/adult/pages/44.png`), the red box and
the "Approach to the patient with pallor/anaemia not needing urgent attention" algorithm below it.

Page 44 asks only the red-box findings that are not already recorded (8 items). The malaria-area
question is asked only with fever, using page 39's concept, so an answer on either page carries
over.

```mermaid
flowchart TD
    START["Patient with pallor (pale conjunctiva or palms) or anaemia<br/>(anaemia likely if non-pregnant woman Hb &lt; 12, pregnant woman Hb &lt; 11, man Hb &lt; 13)"]
    START --> G["p44 asks: shock, palpitations, swollen legs, jaundice,<br/>black stools, bloody stools, easy bruising, purpuric rash"]
    REC["Already recorded: pulse, RR, SBP (vitals),<br/>dizzy/faint (Dizziness, common symptom), chest pain (warning sign)"] --> RB
    G --> RB{"Any of: Hb &lt; 6, pulse ≥ 100, RR ≥ 30, shock¹/SBP &lt; 80, dizzy/faint,<br/>chest pain or palpitations, swollen legs, jaundice, black² or bloody stools,<br/>widespread/easy bruising, purple/red rash that does not disappear with pressure?"}
    RB -- Yes --> URG["Urgent"]
    START --> FEV{"Fever (now)?"}
    FEV -- Yes --> MALQ["p44 asks: in a malaria area (same question as p39)"]
    MALQ -- "Yes, within 3 months" --> MALL["Malaria likely → 39"]
    RB -- No --> APP["Approach: test for HIV ↻124, check for TB ↻102, check for pregnancy ↻174"]
    APP --> FBC{"Not pregnant: FBC, MCV³ result"}
    FBC -- low --> IDA["Iron deficiency anaemia likely"]
    FBC -- normal --> SYS["Systemic disease or long-term condition likely"]
    FBC -- high --> MAC["Macrocytic anaemia likely → folate deficiency / B12"]
```

¹ If SBP < 80, pulse ≥ 100, respiratory rate > 30, confusion/restlessness, weakness, shock likely.
² Black stools may be caused by iron tablets; only refer if black stools started before iron treatment.
³ MCV low, normal or high compared to the reference range on the FBC result sheet.

## Decision nodes → rules

| Node | Modelled as | Rule |
| --- | --- | --- |
| START (presenting complaint) | `(or Pale complexion, Pale conjunctiva, Pale discoloration of entire skin of body, Anemia)` | trigger of `Check for urgent pallor/anaemia conditions` |
| RB items asked | shock, palpitations, leg swelling, jaundice, melena, hematochezia, easy bruising, purpuric rash | `Check for urgent pallor/anaemia conditions` |
| RB = Yes | `(and <pallor/anaemia> <item>)`; pulse, RR, SBP from vitals; dizzy/faint = `Dizziness` common symptom; chest pain warning sign; Hb < 6 not representable | `Urgent: pallor/anaemia with <bullet>` |
| Malaria area question | pallor/anaemia **and** `(active_condition Fever)` → `History of travel with high risk of exposure to communicable disease` | `Check for malaria area exposure in pallor/anaemia with fever` |
| Malaria likely | pallor/anaemia **and** Fever **and** the travel finding with onset within 3 months | `Diagnose probable malaria in pallor/anaemia` |
| FBC/MCV branches | **not modelled**: every branch below the FBC hangs on the MCV result (no lab observable) | none |
| Management, referrals, cross-references | — | none |
