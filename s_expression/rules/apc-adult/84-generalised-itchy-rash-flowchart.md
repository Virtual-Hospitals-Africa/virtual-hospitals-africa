# Page 84 – Generalised itchy rash: flowchart

Source: APC 2026 page 84 (`static/medical-resources/pack-2026/adult/pages/84.png`). The red box is
a pointer only ("Check if the patient needs urgent attention ↻ 82"). The page is a
pattern-recognition grid: a top line (insect bites) and five picture boxes, each leading to an
"X likely" management box.

Page 82 asks every skin complaint about a generalised rash; with itching, a Yes opens this page. The
first task asks only each picture's key finding. Scabies, PPE and eczema have site questions, asked
only on their key finding's Yes.

```mermaid
flowchart TD
    START["Itching + Generalized rash (page 82 asks the rash)"] --> URG["Check if the patient needs urgent attention ↻ 82"]
    URG --> G["Page 84 asks: red itchy bumps, burrows, hyperpigmentation, dry skin,<br/>sudden wheals, diffuse red rash, new medication"]
    G -- "red itchy bumps" --> IBL["Insect bites likely → 85<br/>(page 85's rule and its blisters/crusts follow-up)"]
    G -- "burrows" --> SCQ{"Small red bumps in webspaces of fingers,<br/>axillae, waist, genitals?"}
    SCQ -- any --> SCL["Scabies likely"]
    G -- "hyperpigmentation" --> PPEQ{"Itchy bumps on limbs, trunk or face?"}
    PPEQ -- any --> PPEL["Papular pruritic eruption (PPE) likely"]
    G -- "dry skin" --> ECQ{"Scaly patches on wrists, ankles,<br/>inside elbows or behind knees?"}
    ECQ -- any --> ECL["Eczema likely"]
    G -- "sudden wheals" --> URL["Urticaria likely"]
    G -- "diffuse red rash + new medication ≤ 3 months" --> DRL["Drug rash likely → 88<br/>(page 88's severity task)"]
    SCL --> NR["If no response to treatment, discuss/refer"]
    PPEL --> NR
```

## Decision nodes → rules

| Node                        | Modelled as                                                                                                            | Rule                                                                                       |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Generalised itchy rash      | `(and (clinical_finding Itching) (clinical_finding Generalized rash))` trigger; page 82 asks `Generalized rash`        | `Check for causes of generalised itchy rash`                                               |
| Check urgent attention ↻ 82 | Pointer only; not modelled here                                                                                        | —                                                                                          |
| Insect bites → 85           | `Papule of skin` (Red color), the same question page 85 asks                                                           | page 85: `Diagnose probable insect bites (itchy rash)`                                     |
| Scabies                     | Burrows opens the site question (also for page 85); Itching + rash + burrows + papule at finger web / axilla / waist / genitals | `Check for scabies sites in itchy rash with burrows`; `Diagnose probable scabies (itchy rash)` |
| PPE                         | Hyperpigmentation opens the bumps question; Itching + Generalized rash + hyperpigmentation + papule at limb / trunk / face | `Check for bumps in hyperpigmented generalised itchy rash`; `Diagnose probable papular pruritic eruption (generalised itchy rash)` |
| Eczema                      | Dry skin opens the site question (also for page 85); Itching + rash + `Xeroderma` + scaly skin at wrist / ankle / antecubital / popliteal | `Check for eczema sites in itchy rash with dry skin`; `Diagnose probable eczema (itchy rash)` |
| Urticaria                   | Itching + Generalized rash + Wheal (Sudden onset)                                                                      | `Diagnose probable urticaria (generalised itchy rash)`                                     |
| Drug rash → 88              | Itching + Generalized rash + Erythematous rash (Diffuse) + New medication commenced within 3 months                    | `Diagnose probable drug rash (generalised itchy rash)`; page 88 follows up                 |
| No response → discuss/refer | Management; not modelled                                                                                               | —                                                                                          |
