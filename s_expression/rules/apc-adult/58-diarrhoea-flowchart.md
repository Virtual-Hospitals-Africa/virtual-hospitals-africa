# Page 58 – Diarrhoea: flowchart

Source: APC 2026 page 58 (`static/medical-resources/pack-2026/adult/pages/58.png`). Red box first,
then the approach for the patient not needing urgent attention.

Page 58 asks the diarrhoea complaint's questions, including the cholera ones that page 59 repeats in
its first bullet, and owns the probable cholera rule. Page 59 takes the level of dehydration from
there. Overflow diarrhoea and faecal impaction go to page 60.

```mermaid
flowchart TD
    START["Diarrhoea (common symptom)"]
    START --> G["Questions: shock, watery diarrhoea, cholera outbreak area,<br/>thirst, dry mouth, poor skin turgor, blood in stool, palliative care"]
    G --> RB{"Red box: shock¹ or SBP &lt; 80 (vitals),<br/>or watery diarrhoea + cholera outbreak area (cholera likely → 59)"}
    RB -- Yes --> URGENT["Give urgent attention<br/>Manage and refer urgently"]
    G --> DEH{"Thirst, dry mouth or poor skin turgor?"}
    DEH -- Yes --> DEHL["Dehydration likely"]
    G -- "Watery diarrhoea" --> OVF{"Prolonged constipation before?"}
    OVF -- Yes --> OVFL["Overflow diarrhoea likely ↻ 60<br/>(p60 checks the rectum)"]
    G --> DUR{"Duration of diarrhoea (onset)"}
    DUR -- "≤ 2 weeks" --> BLOOD{"Is there blood in the stool?"}
    BLOOD -- Yes --> DYS["Dysentery likely"]
    BLOOD -- No --> CHOL{"Cholera outbreak area in past 5 days?"}
    CHOL -- Yes --> CHOLL["Cholera likely → 59"]
    CHOL -- No --> GE["Gastroenteritis likely"]
    DUR -- "> 2 weeks" --> LONG["Stool tests, HIV test, giardiasis treatment (not modelled)"]
    G --> IMP{"Bed-bound (stretcher/immobile in vitals)<br/>or receiving palliative care? (> 65 not modelled)"}
    IMP -- Yes --> RECT{"Solid immobile bulk of stool in rectum?"}
    RECT -- Yes --> IMPL["Impaction likely: refer (p60's rule)"]
```

¹ Footnote: "If SBP < 80, pulse ≥ 100, respiratory rate > 30, confusion/restlessness, weakness,
shock likely." Not built as a shared shock definition; the red box is encoded as written.

## Decision nodes → rules

| Node                                                      | Modelled as                                                                                                   | Rule                                                                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Presenting complaint                                      | `Diarrhea` (common symptom) → 8 items                                                                         | `Check for diarrhoea urgent signs and causes`                                                 |
| Red box: shock or SBP < 80                                | `Shock` or SBP < 80                                                                                           | `Urgent: diarrhoea with shock or cholera: shock`, `…: systolic blood pressure < 80 mmHg`      |
| Red box: watery diarrhoea + cholera area → cholera likely | Exposure to *Vibrio cholerae* and watery-qualified diarrhoea                                                  | `Diagnose probable cholera in diarrhoea` (first branch); `Urgent: diarrhoea with … cholera`   |
| Thirst, dry mouth or poor skin turgor                     | Diarrhoea and any of `Increased thirst`, `Xerostomia`, `Decreased skin turgor`                                | `Diagnose probable dehydration in diarrhoea`                                                  |
| Prolonged constipation followed by watery stool           | `Diarrhea` + Watery opens `Chronic constipation`; both needed                                                 | `Check for prolonged constipation in watery diarrhoea`; `Diagnose probable overflow diarrhoea` |
| Duration ≤ 2 weeks                                        | `(<= (onset Diarrhea) (time_ago 2 weeks))`                                                                    | dysentery, cholera (second branch), gastroenteritis rules                                     |
| Blood in stool = Yes                                      | `Hematochezia`                                                                                                | `Diagnose probable dysentery in diarrhoea`                                                    |
| Blood = No, cholera area = Yes                            | `(no Hematochezia)` and exposure                                                                              | `Diagnose probable cholera in diarrhoea` (second branch)                                      |
| Blood = No, cholera area = No                             | `(no Hematochezia)` and `(no exposure)`                                                                       | `Diagnose probable gastroenteritis in diarrhoea`                                              |
| > 2 weeks branch                                          | Tests and treatment only                                                                                      | — (not modelled)                                                                              |
| Bed-bound or palliative care → check rectum               | `Unable to walk` (vitals mobility), `Bed-ridden` (page 60) or `Seen by palliative care service`               | `Check rectum for faecal impaction in diarrhoea`                                              |
| Solid immobile bulk of stool → impaction likely           | `Fullness of rectum due to feces`                                                                             | page 60: `Diagnose probable faecal impaction`                                                 |

## Notes

- "≤ 2 weeks" is `(<= (onset Diarrhea) (time_ago 2 weeks))`. "In past 5 days" for the outbreak area
  is not checked: an exposure recorded in the encounter is taken as recent.
- Management (ORS, IV fluids, medicines, referral, advice, stool tests, HIV test) is not modelled.
