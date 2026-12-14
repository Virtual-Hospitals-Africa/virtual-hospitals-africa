# Page 90 – Skin ulcer or non-healing wound: diagnosis (flowchart)

APC 2026 page 90. Red box first (urgent attention), then the "Identify cause" algorithm.

Gate, then follow up: the first task asks infection, exercise muscle pain (claudication) and
bedridden / wheelchair (5 items). Infection opens its severe signs. Claudication makes critical limb
ischaemia **possible**, and page 80's gated follow-up (pain at rest, ulcer, gangrene) and probable
rule take it from there. Each flowchart question is its own task, opened by the answer that leads to
it.

```mermaid
flowchart TD
    START["Skin ulcer or non-healing wound"] --> RB{"Red box: infection (surrounding skin red/warm/swollen)<br/>with any of SBP < 80, pulse > 100, temp ≥ 38°C,<br/>confused, blisters, crepitus, severe pain?<br/>OR muscle pain in legs/buttocks on exercise<br/>with pain at rest or gangrene?"}
    RB -- Yes --> URG["Urgent: manage and refer urgently<br/>(critical limb ischaemia likely for the 2nd bullet: page 80's follow-up)"]
    RB -- No --> ID["Identify cause<br/>If genital ulcer → 62"]
    ID --> Q1{"Q1: bedridden / in wheelchair AND ulcer in<br/>common pressure ulcer site (figure)?"}
    Q1 -- Yes --> PU["Pressure ulcer likely"]
    Q1 -- No --> Q2{"Q2: ulcer on the lower leg or foot?"}
    Q2 -- No --> OTHER["Ask about trauma, surgery, rash, burn, cancer, radiation;<br/>test glucose 19, HIV 124; TB 102 if symptoms"]
    Q2 -- Yes --> Q3{"Q3: muscle pain in legs/buttocks on exercise<br/>or reduced/absent foot pulses?"}
    Q3 -- Yes --> AU["Arterial (ischaemic) ulcer likely"]
    Q3 -- No --> Q4{"Q4: darkening of skin around ulcer, varicose veins<br/>or chronic swelling of the leg?"}
    Q4 -- Yes --> VU["Venous ulcer likely"]
    Q4 -- No --> Q5{"Q5: known with diabetes?"}
    Q5 -- Yes --> DU["Diabetic ulcer likely"]
    Q5 -- No --> OTHER
    PU --> CARE["Routine ulcer/wound care 91; doctor review if pressure;<br/>refer to district hospital if arterial/venous/diabetic or uncertain"]
    AU --> CARE
    VU --> CARE
    DU --> CARE
    OTHER --> CARE
```

## Decision nodes

| Node | Page wording | Rule(s) in the `.lisp` |
|---|---|---|
| RB (bullet 1) gate | "Infection (surrounding skin red/warm/swollen)" | asked in `Check for urgent skin ulcer or non-healing wound conditions`; opens `Check for severe infection of a skin ulcer or non-healing wound` (confused, blisters, crepitus, severe pain) |
| RB (bullet 1) | "… with any of: systolic BP < 80, pulse > 100, temperature ≥ 38°C, confused, blisters, crepitus or severe pain" | `Urgent: skin ulcer or non-healing wound with infection and systemic or severe signs: <bullet>` |
| RB (bullet 2) | "Muscle pain in legs or buttocks on exercise associated with pain at rest or gangrene: critical limb ischaemia likely" | claudication asked here → page 80's `Diagnose possible critical limb ischaemia from muscle pain on exercise`, `Check for critical limb ischaemia` and probable rule → `Urgent: skin ulcer or non-healing wound with critical limb ischaemia` |
| Q1 | "Is patient bedridden/in wheelchair and is ulcer in common pressure ulcer site (see below)?" | Bedridden/wheelchair in the first task opens `Check for an ulcer at a pressure ulcer site`. Yes → `Diagnose probable pressure ulcer (APC 2026 page 90)`; No is the first `or` block in each later trigger and rule |
| Q2 | "Is ulcer on the lower leg or foot?" | `Check whether the ulcer is on the lower leg or foot`, opened by Q1 = No. Yes is required by the arterial, venous and diabetic rules; No → no rule (investigation box, not encoded) |
| Q3 | "Does patient have muscle pain in legs/buttocks on exercise or reduced/absent foot pulses?" | `Check foot pulses in a lower leg or foot ulcer`, opened by Q1 = No and a lower leg / foot ulcer (claudication is in the first task). Yes → `Diagnose probable arterial (ischaemic) ulcer (APC 2026 page 90)` |
| Q4 | "Is there darkening of skin around ulcer, varicose veins or chronic swelling of the leg?" | `Check for venous ulcer features in a lower leg or foot ulcer`, opened by Q3 = No. Yes → `Diagnose probable venous ulcer (APC 2026 page 90)` |
| Q5 | "Is patient known with diabetes?" | `Check for known diabetes in a lower leg or foot ulcer`, opened by Q4 = No. Yes → `Diagnose probable diabetic ulcer (APC 2026 page 90)`; No → investigation box (not encoded) |
| OTHER / CARE | Investigations, routine care, referral | Not encoded (management / cross-references) |
