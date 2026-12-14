# Page 59 – Cholera: flowchart

Source: APC 2026 page 59 (`static/medical-resources/pack-2026/adult/pages/59.png`; four red boxes).

"Cholera likely" is diagnosed on page 58, which asks watery diarrhoea and the cholera outbreak area
for every diarrhoea (the same bullet is in its red box). This page follows the dehydration
questions one at a time: Q2 is asked only on Q1's No.

```mermaid
flowchart TD
    C["p58: watery diarrhoea (± vomiting) and cholera outbreak area<br/>→ cholera likely. Glucose (vital) ↻ 19; isolate; record episodes"]
    C --> Q1{"Q1: any of drowsy/decreased consciousness, confused (consciousness assessment),<br/>difficulty breathing, weak pulse<br/><i>or</i> ≥ 2 of: unable to drink (or drinking poorly), poor skin turgor, sunken eyes?"}
    Q1 -- Yes --> SEV["Severe dehydration likely (probable).<br/>RED BOX 2: Manage as severe dehydration and refer urgently. Urgent"]
    SEV --> RE15["RED BOX 3: Reassess every 15-30 minutes (not modelled)"]
    Q1 -- "No (alert, and the answers say No)" --> Q2{"Q2: ≥ 2 of restless, thirsty, dry mouth, pulse ≥ 100 (vital)?"}
    Q2 -- Yes --> SOME["RED BOX 1: Some dehydration likely. Urgent"]
    Q2 -- No --> NONE["Dehydration unlikely (not modelled)"]
    SOME --> RH["Reassess hourly → RED BOX 4 if signs persist (not modelled)"]
    NONE --> RH
    RH --> N["Transport / discharge / ciprofloxacin / notify (management)"]
```

## Decision nodes → rules

| Node                                   | Modelled as                                                                                                                                                       | Rule                                                                                           |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Cholera likely                         | Page 58 asks and diagnoses                                                                                                                                        | page 58: `Diagnose probable cholera in diarrhoea`                                              |
| Q1 questions                           | `(active Cholera)` → difficulty breathing, weak pulse, unable to drink, difficulty drinking, poor skin turgor, sunken eyes; consciousness from the vitals         | `Check for severe dehydration in cholera`                                                      |
| Q1 = Yes                               | Cholera and (reacts to voice / confused / reacts to pain / unresponsive, difficulty breathing, weak pulse, or `any2` of the three drinking/turgor/eyes groups)    | `Diagnose probable severe dehydration in cholera`; `Urgent: cholera with severe dehydration`   |
| Q1 = No → Q2 questions                 | Cholera, `Mentally alert`, `(no …)` for difficulty breathing and weak pulse, `any2` of Nos over the three groups → restless, thirsty, dry mouth                    | `Check for some dehydration in cholera`                                                        |
| Q1 = No → Q2 = Yes                     | The same plus `any2` of restless, thirsty, dry mouth, pulse ≥ 100                                                                                                 | `Diagnose probable some dehydration in cholera`; `Urgent: cholera with some dehydration`       |
| Q2 = No: dehydration unlikely          | Not modelled                                                                                                                                                      | —                                                                                              |
| Red boxes 3 and 4 (reassessment)       | Not modelled: reassessment after treatment                                                                                                                        | —                                                                                              |
| Transport / discharge / cipro / notify | Management                                                                                                                                                        | —                                                                                              |

## Notes

- "Pulse ≥ 100" is `(>= (measurement "Pulse, function" bpm) 100)`.
- Drowsy/decreased consciousness/confused are the consciousness assessment in the vitals: reacts to
  voice (`Impairment of mental alertness`), confused (`Clouded consciousness`), reacts to pain,
  unresponsive. "Alert" (`Mentally alert`) is Q1's No for these.
- "Unable to drink (or drinking poorly)" is one group: `Unable to drink` or `Difficulty drinking`,
  counted once inside the `any2`.
