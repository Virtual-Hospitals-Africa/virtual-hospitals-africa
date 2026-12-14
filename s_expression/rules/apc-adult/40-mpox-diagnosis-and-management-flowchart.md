# Page 40 – Mpox: diagnosis and management: flowchart

Source: APC 2026 page 40 (`static/medical-resources/pack-2026/adult/pages/40.png`): top band, red
box, and the lower "Approach to the patient with suspected mpox not needing urgent attention"
algorithm.

A recorded lesion asks only about contact and the systemic features that are not already recorded.
Mpox becomes possible from contact (this page) or from a rash/lesion with a systemic feature (page
82's rule, also pages 38, 42, 78). A possible mpox opens the red box and approach questions; within
them, a question the page asks only on an earlier finding is its own task, opened by that finding.

```mermaid
flowchart TD
    L["Recorded skin lesion / eruption / face, genital, rectal, oral or eye lesion"] --> Q0["p40 asks: contact with a case,<br/>swollen lymph nodes, body pain, nasal congestion"]
    Q0 -- "contact ≤ 21 days" --> S["Mpox possible"]
    Q0 --> P82["p82: rash/lesion + ≥ 1 of headache, backache, body pain, swollen nodes,<br/>T &gt; 38.5°C, fatigue, sore throat, nasal congestion, cough"]
    P82 --> S
    S --> RB["p40 asks the red box: thirst, dry mouth, skin turgor, unable to pass urine/stool,<br/>breathless at rest/talking, retracted foreskin, unable to swallow, irregular pulse,<br/>swollen legs, eye lesion, decreased consciousness, confusion, extensive lesions, severe pain<br/>(shock, chest pain, persistent N&amp;V, SBP, RR, SpO2 already recorded)"]
    S --> RISK["p40 asks: immunocompromised, HIV, cancer, transplant, pregnant,<br/>hypertension, chronic lung/skin disease, obesity (diabetes already recorded)"]
    RISK -- HIV --> HIVQ["virologically unsuppressed? not taking ART?"]
    RB -- "retracted foreskin" --> PARA["swollen glans? painful glans? → paraphimosis likely"]
    RB -- "eye lesion" --> EYE["vision changes? → corneal infection likely"]
    RB -- "any red-box sign" --> URG["Urgent: manage and refer urgently"]
    S --> ANAL["p40 asks: anal bleeding, pain, discharge"]
    ANAL -- "any" --> PRQ["severe? anal sex? → proctitis likely"]
    S --> DIST["p40 asks: generalised rash? itchy?"]
    DIST -- "Generalised, itchy" --> G1["Crops of vesicles, no swollen nodes → chickenpox<br/>Advanced HIV + hyperpigmented papules → papular pruritic eruption<br/>Burrows + itch worse at night → scabies<br/>New medication in past 3 months → drug-induced rash"]
    DIST -- "Generalised, non-itchy" --> G2["Conjunctivitis + cough + runny nose + flat red rash → measles<br/>Tick bite or eschar → tick bite fever"]
    DIST -- "Localised, non-itchy" --> L1["Dome papules with central dimple → molluscum<br/>Painful? (a Yes asks the next three)"]
    L1 -- "painful" --> L1P["Grouped vesicles on red base → herpes simplex<br/>Vesicles mouth + palms + soles → hand-foot and mouth<br/>Blisters in a band on one side → shingles"]
    DIST -- "Localised, itchy" --> L2["Crusts → impetigo"]
    G1 --> NICD["If unsure, discuss with NICD; continue to manage suspected mpox (page 41)"]
    G2 --> NICD
    L1 --> NICD
    L1P --> NICD
    L2 --> NICD
```

## Decision nodes → rules

| Node                         | Modelled as                                                                                                                            | Rule                                                                                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| What prompts the questions   | A recorded skin lesion, eruption, or face/genital/rectal/oral/eye lesion; asks contact and the 3 systemic features not already recorded | `Check for mpox contact and features in skin lesions`                                                                                 |
| Suspect mpox: contact        | Exposure to monkeypox virus within 21 days                                                                                             | `Diagnose possible mpox (contact of a case)`                                                                                          |
| Suspect mpox: lesion + feature | Any rash/lesion **and** any systemic feature, from findings already recorded                                                         | page 82: `Diagnose possible mpox from skin symptoms` (also pages 38, 42, 78)                                                          |
| Red box (RB) questions       | Opened by possible mpox; signs already recorded are not asked                                                                          | `Check for urgent mpox danger signs`, `Check for risk of severe mpox`                                                                 |
| HIV not on ART / unsuppressed | Opened by possible mpox **and** known HIV                                                                                             | `Check for HIV control in suspected mpox`                                                                                             |
| Paraphimosis                 | Opened by possible mpox **and** retracted foreskin                                                                                     | `Check for paraphimosis in suspected mpox`; `Diagnose probable paraphimosis in suspected mpox`                                       |
| Corneal infection            | Opened by possible mpox **and** eye lesion                                                                                             | `Check for vision changes with eye lesion in suspected mpox`; `Diagnose probable corneal infection in suspected mpox`                |
| RB = Yes                     | Possible mpox **and** any red-box item; "X likely" items through their probable rules; shock as `(active (condition Shock))` or SBP < 80 | `Urgent: suspected mpox with <bullet>`, plus `Diagnose probable dehydration/myocarditis in suspected mpox`                           |
| Anal symptoms                | Opened by possible mpox                                                                                                                | `Check for anal symptoms in suspected mpox`                                                                                           |
| Proctitis (PR)               | Any anal symptom opens severity and anal sex; severe anal symptom, **or** anal penetration **and** anal bleeding/pain/discharge        | `Check for proctitis in suspected mpox with anal symptoms`; `Diagnose probable proctitis in suspected mpox`                          |
| Distribution and itch        | Opened by possible mpox: `Generalized rash` and `Itching`, asked exactly so a No is recorded                                           | `Check distribution and itch of rash in suspected mpox`                                                                               |
| Generalised + itchy (G1)     | Generalized rash **and** Itching open the column; each rule adds its signs                                                             | `Check for other causes of generalised itchy rash in suspected mpox`; `… chickenpox …`, `… papular pruritic eruption …`, `… scabies …`, `… drug-induced rash …` |
| Generalised + non-itchy (G2) | Generalized rash **and** (no Itching)                                                                                                  | `Check for other causes of generalised non-itchy rash in suspected mpox`; `… measles …`, `… tick bite fever …`                       |
| Localised + non-itchy (L1)   | (no Generalized rash) **and** (no Itching); pain of skin opens the painful causes                                                       | `Check for other causes of localised non-itchy rash in suspected mpox`, `Check for other causes of painful localised non-itchy rash in suspected mpox`; `… molluscum contagiosum …`, `… herpes simplex …`, `… hand-foot and mouth disease …`, `… shingles …` |
| Localised + itchy (L2)       | (no Generalized rash) **and** Itching **and** crust on skin                                                                            | `Check for other causes of localised itchy rash in suspected mpox`; `Diagnose probable impetigo in suspected mpox`                   |
| NICD / page 41               | Management and cross-reference                                                                                                         | not encoded                                                                                                                           |

## Notes

- Every probable rule is and-ed with `(diagnosis Monkeypox possible)`, which is this page's context.
- "If rash or lesions all look similar … mpox is more likely" is a relative statement, not "mpox likely"; it is not encoded.
