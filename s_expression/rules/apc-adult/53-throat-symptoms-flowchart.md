# Page 53 – Throat symptoms: flowchart

Source: APC 2026 e-book page 53 (`inputs/2026/p53.png`): red box, the "Assess" box and the
Yes/No flowchart below it.

```mermaid
flowchart TD
    RB["p53 asks: unable to open mouth? unable to swallow at all?<br/>red swelling blocking airway (pharyngeal swelling, obstruction)?<br/>sudden face/tongue swelling?"]
    RB -- "any but swelling" --> URG["Refer urgently"]
    RB -- "sudden face/tongue swelling" --> ANA["Anaphylaxis possible → p28 check task<br/>(features, exposures), probable and Urgent rules"]
    TS["Throat symptoms"] --> RB
    TS --> ASSESS["p53 asks (sore throat): difficult / painful swallowing?<br/>pseudomembrane in throat? in nose?"]
    ASSESS -- "difficult / painful swallowing" --> WP{"p53 asks: white patches in mouth?"}
    WP -- Yes --> EC["Oesophageal candida likely 52"]
    ASSESS --> Q1["Is there sore throat and a thick grey layer (pseudomembrane)<br/>in throat/nose, with or without mild fever?"]
    Q1 -- Yes --> DIPH["Consider diphtheria"]
    Q1 -- No --> Q2["p53 asks: swollen tonsils? pus/white patches on tonsils?<br/>cough? runny nose? red throat?"]
    Q2 -- Yes --> BACT["Bacterial tonsillopharyngitis likely"]
    Q2 -- No --> VDESC["Red throat and/or swollen tonsils, tender neck lymph nodes,<br/>cough, runny nose"]
    VDESC --> VIRAL["Viral tonsillopharyngitis likely"]
    BACT --> SYMPT["Symptomatic care (paracetamol, salt-water gargle, soft food)"]
    VIRAL --> SYMPT
```

¹ Common allergens include medication, food or insect bite/sting within the past few hours.

## Decision nodes → rules

| Node | Modelled as | Rule |
|---|---|---|
| Throat symptoms (trigger) | `(or Sore throat, Difficulty swallowing, Swallowing painful)` for the red box; `Sore throat` for the Assess box (which checks for difficulty / pain on swallowing) | due_to of `Check for urgent throat symptom conditions`; due_to of `Assess throat symptoms not needing urgent attention` |
| Red box | `(and throat symptoms (or unable to open mouth, unable to swallow, (and pharyngeal swelling, upper respiratory tract obstruction)))` (6 items asked) | `Check for urgent throat symptom conditions`; `Urgent: throat symptoms with <bullet>` |
| Red box, anaphylaxis bullet ("check for anaphylaxis 28") | `possible` anaphylaxis on sudden face/tongue swelling alone; page 28 asks the features and exposures and decides urgency | `Diagnose possible anaphylaxis from throat symptoms with sudden face/tongue swelling`; page 28 |
| Assess | Sore throat → difficult / painful swallowing, pseudomembrane in throat / nose | `Assess throat symptoms not needing urgent attention` |
| Assess, bullet 2 | Difficult or painful swallowing → white patches; `(and (or Difficulty swallowing, Swallowing painful) White patches on oral mucosa)` → probable Candidiasis of esophagus | `Check for white patches in difficult or painful swallowing`; `Diagnose probable oesophageal candida from painful or difficult swallowing` |
| Q1 = No → Q2 | `(and Sore throat (no pseudomembrane pharynx) (no pseudomembrane nose))` → tonsils, exudate, cough, runny nose, red throat | `Check tonsils in sore throat without pseudomembrane` |
| Q1 = Yes | `(and Sore throat (or pseudomembrane in pharynx, pseudomembrane in nose))`; mild fever is "with or without" so not required | `Diagnose possible diphtheria from throat/nose pseudomembrane` |
| Q1 = No → Q2 = Yes | `(and Sore throat (no pseudomembrane pharynx) (no pseudomembrane nose) Swelling of tonsil (or Exudate on tonsils, (no Cough), (no Nasal discharge)))` | `Diagnose probable bacterial tonsillopharyngitis` |
| Q1 = No → Q2 = No | `(and Sore throat (or Redness of throat, Swelling of tonsil) (no pseudomembranes) (or (no Swelling of tonsil) (and (no Exudate on tonsils) Cough Nasal discharge)))`. The descriptive box is used only for its first line as the positive anchor | `Diagnose probable viral tonsillopharyngitis` |
| Consider diphtheria management, antibiotics, symptomatic care | Management, not modelled | – |

## Notes

- Q2 = No is the logical negation of Q2: no swollen tonsils, **or** swollen tonsils with no
  pus/white patches **and** cough **and** runny nose.
- Q1 = No is encoded as "no pseudomembrane in throat or nose" rather than the full negation
  (which would also include "no sore throat"), because every patient on this flow already has a
  throat symptom.
- BP < 90/60 is read as systolic < 90 **or** diastolic < 60.
- "Within the past few hours" (footnote 1) is not modelled as a time comparison: the page gives
  no number.
