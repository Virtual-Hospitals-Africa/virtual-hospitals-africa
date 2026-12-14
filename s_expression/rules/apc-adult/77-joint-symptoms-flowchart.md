# Page 77 – Joint symptoms: flowchart

Source: APC 2026 page 77 (`static/medical-resources/pack-2026/adult/pages/77.png`). The red box
("Give urgent attention to the patient with a joint symptom/s and:") sits above a non-urgent
algorithm ("Approach to the patient with a joint symptom/s not needing urgent attention").

The first task asks only the flowchart's Q1 signs, recent injury and the red box's key findings
(8 items). Recent injury within 48 hours makes a fracture **possible** and known gout makes acute
gout **possible**; each opens its own follow-up. The flowchart's Q4 and Q5 are asked only on the
answers that lead to them.

```mermaid
flowchart TD
    START["Patient with a joint symptom/s"] --> G["First task: joint warm, tender, swollen, limited movement,<br/>extremely painful; recent injury; unable to weight-bear; known gout"]
    G -- "warm + swollen + extremely painful + limited movement" --> SEP["Septic arthritis likely. Urgent"]
    G -- "Temperature ≥ 38°C (vitals)" --> URG["Urgent"]
    G -- "Unable to weight-bear" --> URG
    G -- "Injury in past 48 hours" --> FXP["Fracture possible"]
    FXP --> FXC{"Follow-up: severe pain, severe swelling, deformity?"}
    FXC -- any --> FX["Fracture likely. Urgent"]
    FXC -- none --> FXX["Fracture improbable"]
    G -- "Known gout" --> GTP["Acute gout possible"]
    GTP --> GTC{"Follow-up: pain at big toe / midfoot / ankle joint?<br/>wound? (no fever = T < 38 from vitals)"}
    GTC -- "site, no wound, T < 38" --> GTU["Acute gout likely. Urgent"]
    G --> Q1{"Q1: any of joint warm/tender/swollen<br/>or unable to do all actions comfortably?"}
    Q1 -- No --> UNLIKELY["Joint problem unlikely.<br/>Body/general pain 75, back 78, neck 79, arm 79, leg 80, foot 81"]
    Q1 -- Yes --> Q2{"Q2: recent injury?"}
    Q2 -- Yes --> SPRAIN["Sprain/strain likely"]
    Q2 -- No --> Q3{"Q3: joint pain ≥ 6 weeks?<br/>(from the onset of joint pain, not asked)"}
    Q3 -- Yes --> CHRONIC["Chronic arthritis likely 188"]
    Q3 -- No --> Q4{"Q4 task: recent genital discharge or<br/>painless non-itchy skin rash?"}
    Q4 -- Yes --> GONO["Gonococcal arthritis likely"]
    Q4 -- No --> Q5{"Q5 task: sudden onset of 1-3 warm, extremely painful,<br/>red, swollen joints (often big toe or knee)?"}
    Q5 -- Yes --> GOUT["Acute gout likely 189"]
    Q5 -- No --> SYMPT["Symptomatic treatment, test for HIV,<br/>review after 1 month (management only)"]
```

## Decision nodes → rules

| Node                                          | Modelled as                                                                                                                                                         | Rule                                                                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Presenting complaint "joint symptom/s"        | `Pain of joint` or any finding at `Joint structure`                                                                                                                 | trigger of `Check for urgent joint symptom conditions` (8 items)                                                 |
| RB: septic arthritis likely                   | warm **and** swollen **and** severe joint pain **and** limitation of joint movement, all in the first task ("short history" and "single" joint not modelled)        | `Diagnose probable septic arthritis (joint symptoms)` → `Urgent: joint symptoms with infective arthritis`        |
| RB: Temperature ≥ 38°C                        | body temperature ≥ 38 °C (vitals)                                                                                                                                   | `Urgent: joint symptoms with body temperature ≥ 38 °C`                                                           |
| RB: fracture gate                             | joint complaint **and** traumatic injury with onset ≤ 48 hours ago                                                                                                  | `Diagnose possible fracture after injury in past 48 hours (joint symptoms)`                                      |
| RB: fracture follow-up                        | `(diagnosis Fracture of bone possible)` → severe joint pain, severe joint swelling, deformity; `rules_out_diagnosis`                                                 | `Check for fracture after joint injury`                                                                          |
| RB: fracture likely                           | injury ≤ 48 hours ago **and** any of severe joint pain, severe joint swelling, deformity                                                                            | `Diagnose probable fracture (joint symptoms)` → `Urgent: joint symptoms with fracture of bone`                   |
| RB: unable to weight-bear                     | `Unable to weight-bear` (first task)                                                                                                                                | `Urgent: joint symptoms with unable to weight-bear`                                                              |
| RB: acute gout gate                           | joint complaint **and** known gout                                                                                                                                  | `Diagnose possible acute gout in known gout (joint symptoms)`                                                    |
| RB: acute gout follow-up                      | `(diagnosis Acute gout possible)` → joint pain at big toe joint, midfoot or ankle joint; wound                                                                      | `Check for acute gout in known gout`                                                                             |
| RB: acute gout likely (known gout)            | known gout **and** pain at big toe / midfoot / ankle **and** T < 38 **and** no wound (surgery/injection into joint not modelled)                                     | first branch of `Diagnose probable acute gout (joint symptoms)`; inline in `Urgent: joint symptoms with known gout at big toe, midfoot or ankle, no fever and no wound` |
| Q1 = Yes                                      | any of joint warm, tenderness of joint, joint swelling, limitation of joint movement                                                                                | shared in the sprain, chronic arthritis and gonococcal rules and in the Q4/Q5 triggers                           |
| Q1 = No → Joint problem unlikely              | routing to other pages only                                                                                                                                         | not encoded                                                                                                      |
| Q2 = Yes → Sprain/strain likely               | Q1 **and** traumatic injury                                                                                                                                         | `Diagnose probable sprain/strain (joint symptoms)`                                                               |
| Q2 = No → Q3 = Yes → Chronic arthritis likely | Q1 **and** `(no Traumatic injury)` **and** joint pain onset ≥ 6 weeks ago                                                                                           | `Diagnose probable chronic arthritis (joint symptoms)`                                                           |
| Q3 = No → Q4                                  | Q1 **and** `(no Traumatic injury)` **and** joint pain onset ≤ 6 weeks ago opens the question                                                                        | `Check for gonococcal arthritis in joint symptoms` (4 items)                                                     |
| Q4 = Yes → Gonococcal arthritis likely        | Q4 trigger **and** (vaginal or urethral discharge, or painless rash with no itching)                                                                                | `Diagnose probable gonococcal arthritis (joint symptoms)`                                                        |
| Q4 = No → Q5                                  | Q4 trigger **and** no vaginal discharge, no urethral discharge, no painless rash opens the question                                                                 | `Check for acute gout in joint symptoms` (2 items)                                                               |
| Q5 = Yes → Acute gout likely                  | Q4 = No **and** joint warm **and** sudden-onset severe joint pain **and** erythema of joint **and** joint swelling ("1-3 joints" not modelled)                        | second branch of `Diagnose probable acute gout (joint symptoms)`                                                 |
| Q5 = No                                       | management only                                                                                                                                                     | not encoded                                                                                                      |

## Notes

- "< 6 weeks" (Q3 = No) is written `(<= (onset …) (time_ago 6 weeks))` because the database only
  accepts `>=` and `<=` in onset comparisons; the 6-week boundary itself falls in both branches.
- "Recent injury" (Q2) and "recent genital discharge" (Q4) are read as recorded in the current
  encounter.
- The flowchart's acute gout and the red box's acute gout share one diagnosis concept. Only the red
  box's known-gout criteria make the patient urgent, so the priority rule uses those criteria
  inline rather than `(active_condition Acute gout)`.
