# Page 87 – Generalised non-itchy rash: flowchart

Source: APC 2026 page 87 (`static/medical-resources/pack-2026/adult/pages/87.png`). The red box is a
pointer only ("Check if the patient needs urgent attention ⮌ 82"); the page's own logic is the
bullet list and the test-result flowchart below it.

Page 82 asks every skin complaint about a generalised rash. This page first asks whether it itches;
a No opens its questions. Mpox and drug rash are handed to the pages that own them.

```mermaid
flowchart TD
    START["Generalized rash (page 82 asks it)"] --> ITCH{"p87 asks: itchy?"}
    ITCH -- Yes --> P84["Generalised itchy rash → 84"]
    ITCH -- No --> G["p87 asks: tick bite / tick present,<br/>syphilis and HIV results"]
    START --> RB["Red box: Check if the patient needs urgent attention ⮌ 82<br/>(pointer only, no rule here)"]
    G -- "tick bite or tick" --> TICK{"p87 asks body pain<br/>(headache and T ≥ 38°C already recorded)"}
    TICK -- "any" --> TBF["Tick bite fever likely → 38"]
    START --> MPOX["Unexplained rash and ≥ 1 systemic feature:<br/>page 82's possible-mpox rule → 40"]
    START --> DRUG["Started any medication in the past 3 months?<br/>page 88 asks → possible drug rash ⮌ 88"]
    G --> SR["Syphilis reactive"]
    G --> HP["HIV positive"]
    G --> NEG["Syphilis and HIV negative"]
    SR --> SS["Secondary syphilis likely<br/>Treat syphilis ⮌ 67"]
    HP --> HC["Give routine HIV care ⮌ 126"]
    NEG --> RISK{"p87 asks: at risk¹ of HIV in the past 6 weeks?"}
    RISK -- Yes --> SERO["Rash may be part of HIV seroconversion illness.<br/>Repeat HIV test after 6 weeks. Encourage safe sex."]
    RISK -- No --> VIR["Non-specific viral rash likely"]
    START -.-> REF["If rash persists ≥ 2 weeks or diagnosis uncertain, discuss/refer"]
```

¹ HIV can be transmitted via exposure to infectious body fluids, through sexual contact, occupational
or non-occupational exposure, sharing needles, contact with used condom and exposure to blood.

## Decision nodes → rules

| Node                                   | Modelled as                                                                                                                                       | Rule                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Presenting complaint: itchy?           | `Generalized rash` opens the `Itching` question                                                                                                   | `Check for itch in generalised rash`                                  |
| Non-itchy                              | `(and Generalized rash (no Itching))` opens the tick and test-result questions                                                                    | `Check for causes of generalised non-itchy rash`                      |
| Red box (pointer to 82)                | Not modelled here; page 82 owns the urgent-attention logic                                                                                        | –                                                                     |
| Tick bite or tick present              | Opens the body pain question                                                                                                                      | `Check for body pain in generalised non-itchy rash with tick bite`    |
| TICK = Yes                             | `(and Generalized rash (no Itching) (or Tick bite, Ixodidae infestation, Argasidae infestation) (or Headache, temperature ≥ 38, Generalized aches and pains))` | `Diagnose probable tick bite fever (generalised rash page)` |
| Consider mpox → 40                     | Page 82's rule (any rash + a systemic feature already recorded)                                                                                   | page 82: `Diagnose possible mpox from skin symptoms`                  |
| Consider drug rash → 88                | Page 88's new-medication question and rule (generalised rash + new medication within 3 months)                                                    | page 88: `Suspect drug rash: generalised rash after new medication`   |
| Syphilis reactive                      | Non-itchy rash **and** `Syphilis titer detected`                                                                                                  | `Diagnose probable secondary syphilis (generalised rash page)`        |
| HIV positive                           | Management only (routine HIV care)                                                                                                                | –                                                                     |
| Syphilis and HIV negative → RISK?      | Non-itchy rash **and** both negatives open the HIV-exposure question                                                                              | `Check for HIV risk in generalised non-itchy rash with negative tests` |
| RISK = Yes                             | Both negatives **and** HIV exposure with onset within 6 weeks                                                                                     | `Diagnose possible HIV seroconversion illness (generalised rash page)` |
| RISK = No                              | Both negatives **and** (HIV exposure recorded as No, **or** exposure onset at least 6 weeks ago)                                                  | `Diagnose probable non-specific viral rash (generalised rash page)`   |
| Persists ≥ 2 weeks / uncertain         | Referral step, not modelled                                                                                                                       | –                                                                     |
