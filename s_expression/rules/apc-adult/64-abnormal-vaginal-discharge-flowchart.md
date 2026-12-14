# Page 64 – Abnormal vaginal discharge: flowchart

Source: APC 2026 page 64 (`static/medical-resources/pack-2026/adult/pages/64.png`), red box and
"Approach to a patient with an abnormal vaginal discharge not needing urgent attention".

The first list asks the red-box signs and the tree's first question (sexually active?). Each later
question in the tree is its own task, opened by the answer before it. The peritonitis signs are
examined only when abdominal pain (a warning sign) is recorded.

```mermaid
flowchart TD
    VD["Vaginal discharge"] --> G["First list: recent delivery/TOP/miscarriage, pregnant,<br/>missed/overdue period, abnormal vaginal bleeding, shock,<br/>abdominal mass, sexually active?"]
    VD -- "with abdominal pain" --> PER["Ask: guarding, rigidity, rebound tenderness"]
    G --> RB{"Any red-box item, or T ≥ 38°C, pulse &gt; 100, SBP &lt; 80 (vitals),<br/>or peritonitis signs?"}
    PER --> RB
    RB -- Yes --> URG["Urgent: manage and refer urgently<br/>for gynaecological/surgical assessment"]
    G --> SA{"Has patient been sexually active<br/>in the last 3 months?"}
    SA -- Yes --> Y1{"Task: lower abdominal pain or<br/>pain on moving the cervix?"}
    Y1 -- "No to both" --> CERV1["Treat for cervicitis"]
    CERV1 --> Y1C{"Task: discharge itchy, curd-like<br/>or vulva red, scratched or inflamed?"}
    Y1C -- Yes --> CAND1["Add vaginal candidiasis"]
    Y1 -- "Yes to either" --> Y2{"Pain on moving the cervix?<br/>(already answered)"}
    Y2 -- No --> UTI["Assess for UTI → 69"]
    Y2 -- Yes --> LAP["Treat for lower abdominal pain (LAP) syndrome"]
    SA -- No --> N1{"Task: discharge curd-like or vulva<br/>red, scratched or inflamed?"}
    N1 -- Yes --> CAND["Treat for vaginal candidiasis"]
    N1 -- No --> BV["Treat for bacterial vaginosis;<br/>perform vaginal and speculum examinations"]
    BV --> N2{"Task: pain on moving the cervix?"}
    N2 -- Yes --> LAP
    N2 -- No --> N3{"Task: cervical redness/swelling/discharge?"}
    N3 -- Yes --> CERV2["Treat for cervicitis"]
    N3 -- No --> BV2["Continue bacterial vaginosis treatment"]
```

## Decision nodes → rules

| Node                                                       | Modelled as                                                                                                                                              | Rule                                                                                         |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Presenting complaint                                       | `Vaginal discharge` (finding)                                                                                                                            | `Check for abnormal vaginal discharge findings` (9 items)                                    |
| Red box (except peritonitis)                               | `(and Vaginal discharge X)` for each item; recent delivery as `Postpartum state`; missed/overdue period as `Missed period`; Shock/SBP < 80 as two rules | `Urgent: vaginal discharge with <item>`                                                      |
| Peritonitis (guarding, rigidity, rebound tenderness)       | Asked when `Abdominal pain` is recorded; each sign its own Urgent rule, plus `(active (condition Peritonitis))`                                          | `Check for peritonitis in vaginal discharge with abdominal pain`; `Urgent: vaginal discharge with peritonitis / <sign>` |
| SA = Yes → lower abdominal pain or pain on moving cervix?  | Opened by `Sexually active`                                                                                                                              | `Check for lower abdominal pain or cervical motion pain in vaginal discharge`                |
| SA = Yes → No to both → treat for cervicitis               | Discharge, sexually active, `(no Lower abdominal pain)`, `(no Pain on movement of cervix)`                                                              | `Diagnose probable cervicitis (vaginal discharge)`, first branch                             |
| … → itchy, curd-like or vulva red/scratched/inflamed?      | Opened by the same No to both                                                                                                                            | `Check for vaginal candidiasis with cervicitis`                                              |
| … → add vaginal candidiasis                                | Same branch **and** any of `Pruritus of vagina`, vulval erythema, scratch marks, inflammation                                                            | `Diagnose probable vaginal candidiasis (vaginal discharge)`, second branch                   |
| SA = Yes → Y1 = Yes → Y2 = No → Assess for UTI → 69        | Discharge, sexually active, lower abdominal pain, `(no Pain on movement of cervix)`                                                                     | `Diagnose possible UTI (vaginal discharge, lower abdominal pain)`                             |
| Y2 = Yes / N2 = Yes → Treat for LAP syndrome               | Discharge, pain on moving cervix, and either sexually active, or not sexually active with no vulval signs                                               | `Diagnose probable LAP syndrome (vaginal discharge)`                                         |
| SA = No → curd-like or vulva red, scratched or inflamed?   | Opened by `(no Sexually active)`                                                                                                                         | `Check vulva in vaginal discharge, not sexually active`                                      |
| SA = No → N1 = Yes → Treat for vaginal candidiasis         | `(no Sexually active)` and any vulval sign                                                                                                               | `Diagnose probable vaginal candidiasis (vaginal discharge)`, first branch                    |
| SA = No → N1 = No → Treat for bacterial vaginosis          | `(no Sexually active)` and No to all three vulval signs                                                                                                  | `Diagnose probable bacterial vaginosis (vaginal discharge)`                                  |
| … → pain on moving the cervix?                             | Opened by `(no Sexually active)` and the three vulval Nos                                                                                                | `Check for cervical motion pain in bacterial vaginosis`                                      |
| N2 = No → cervical redness/swelling/discharge?             | Opened by the BV path and `(no Pain on movement of cervix)`                                                                                              | `Check for cervicitis in bacterial vaginosis`                                                |
| N3 = Yes → Treat for cervicitis                            | BV path, `(no Pain on movement of cervix)`, any cervical sign                                                                                            | `Diagnose probable cervicitis (vaginal discharge)`, second branch                            |
| N3 = No → Continue BV treatment                            | Covered by the BV rule                                                                                                                                   | `Diagnose probable bacterial vaginosis (vaginal discharge)`                                  |

## Notes

- "In the last 3 months" is not modelled: a recorded `Sexually active` finding is taken as current.
- "Curd-like" discharge has no SNOMED concept, so both curd-like branches fire only on the vulval
  signs (and, in the sexually-active branch, itching).
- Diagnosis rules do not require the absence of the red-box items ("not needing urgent attention");
  the urgent priority is evaluated independently.
