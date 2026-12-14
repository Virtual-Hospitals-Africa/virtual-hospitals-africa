# Page 54 – Gum/teeth symptoms: flowchart

Source: APC 2026 page 54 (red box, then the "not needing urgent attention" approach with three branches).

Questions that only matter once a key finding is Yes are asked only then: the swelling questions
once temperature is ≥ 38 °C, and the tooth-pain questions once there is tooth pain.

```mermaid
flowchart TD
    C["Gum/teeth symptoms"] --> EAT["p54 asks: unable to eat? unable to drink?"]
    EAT -- "either" --> URG["Give urgent attention. Refer urgently."]
    C --> T38{"Temperature ≥ 38°C? (vital)"}
    T38 -- Yes --> SW["p54 asks: swelling of face / jaw / next to tooth?"]
    SW -- "any" --> URG
    C --> AP["p54 asks: tooth pain? staining, holes, missing teeth?<br/>gums red / bleeding / enlarged?"]
    AP -- "tooth pain" --> TP["p54 asks: felt without touching? wakes at night?<br/>pus in mouth? swelling next to tooth?"]
    TP -- "without touching / at night" --> URG
    TP -- "pus and swelling" --> D3["Dental abscess likely"]
    AP -- "staining / holes / missing" --> D1["Dental caries likely"]
    AP -- "red / bleeding / enlarged gums" --> D2["Gum problem likely"]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
|---|---|---|
| Gum/teeth symptoms | Tooth finding or Gingivae finding | trigger of `Check for urgent gum/teeth conditions` and `Check for causes of gum/teeth symptoms`; first conjunct of `Urgent: gum/teeth symptoms with <bullet>` |
| Temperature ≥ 38 °C | complaint and T ≥ 38 → facial / jaw / next-to-tooth swelling | `Check for facial or jaw swelling in gum/teeth symptoms with fever` |
| Tooth pain | Toothache → spontaneous, night-time, pus in mouth, swelling next to tooth | `Check tooth pain for urgent features and dental abscess` |
| Red box | (temp ≥ 38 °C and (facial / jaw / next-to-tooth swelling)) or unable to eat or unable to drink or spontaneous toothache or night-time toothache | `Urgent: gum/teeth symptoms with <bullet>` |
| B1 → Dental caries likely | Staining of tooth or cavity in tooth or tooth absent | `Diagnose probable dental caries (gum/teeth symptoms)` |
| B2 → Gum problem likely | Gingival erythema or bleeding gums or gingival enlargement | `Diagnose probable gum problem (gum/teeth symptoms)` |
| B3 → Dental abscess likely | Toothache and pus in mouth and swelling next to tooth | `Diagnose probable dental abscess (gum/teeth symptoms)` |
