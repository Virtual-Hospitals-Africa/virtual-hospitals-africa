# Page 85 – Localised itchy rash: flowchart

Source: APC 2026 page 85 (`static/medical-resources/pack-2026/adult/pages/85.png`). The red box is a
pointer only ("Check if the patient needs urgent attention ↻ 82"); the page's own logic is the
bullet list and the flowchart below it.

Page 82 asks every skin complaint about any rash (`Eruption of skin`) and a generalised rash.
Itching, a rash, and a No to the generalised rash open this page. Each later question is its own
task, opened by the answer before it.

```mermaid
flowchart TD
    START["Itching + Eruption of skin + no Generalized rash<br/>(page 82 asks both rash questions)"] --> RB["Check if the patient needs urgent attention ↻ 82<br/>(pointer only, not encoded here)"]
    START --> G["Page 85 asks: burrows, dry skin, dark round macules,<br/>red itchy bumps"]
    START --> B1{"Rash on scalp?"}
    B1 -- Yes --> P95["→ 95 (not encoded)"]
    G -- "burrows" --> SCAB["Page 84 asks the sites → scabies likely"]
    G -- "dry skin" --> ECZ["Page 84 asks the sites → eczema likely"]
    G -- "dark round macules" --> B4{"After ingestion of a medication?"}
    B4 -- Yes --> FDE["Fixed drug eruption likely → 88"]
    G -- "red itchy bumps: Yes" --> IB["Usually occurs in crops<br/>Insect bites likely"]
    IB --> IBQ{"Blisters / heals with darkened skin? Yellow crusts?"}
    IBQ -- "blisters / darkened" --> PU["Papular urticaria likely"]
    IBQ -- "yellow crusts" --> IMP["Impetigo likely → 93"]
    G -- "red itchy bumps: No" --> SITE{"Check site of rash: feet?"}
    SITE -- "No: head, face, trunk or limbs" --> ASK["Ask where rash started and how it progressed.<br/>Look at distribution, check for raised edges, check nails"]
    ASK --> PS{"Well-defined, raised plaques covered with silvery scale"}
    PS -- Yes --> PSO["Psoriasis likely"]
    ASK --> PR{"One large ring on chest/back (herald patch),<br/>then smaller oval scaly patches"}
    PR -- Yes --> PRO["Pityriasis rosea likely"]
    ASK --> TC{"Lesion/s with raised edges/ring of scale, clear in centre"}
    TC -- Yes --> TCO["Tinea corporis (ringworm) likely"]
    SITE -- "Yes: feet" --> TP{"Cracks, peeling or scaly lesions between toes, or<br/>thickened scaly skin on soles/heels/sides of feet"}
    TP -- Yes --> TPO["Tinea pedis (athlete's foot) likely"]
    START --> UNC["If diagnosis uncertain, discuss/refer (management, not encoded)"]
```

## Decision nodes → rules

| Node                                                           | Modelled as                                                                                                                                        | Rule                                                                                 |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Presenting complaint                                           | `(and Itching, Eruption of skin, (no Generalized rash))`; asks burrows, dry skin, dark round macules, red itchy bumps                              | `Check for causes of localised itchy rash`                                           |
| Red box                                                        | Pointer to page 82 only                                                                                                                            | none (cross-reference)                                                               |
| Rash on scalp → 95                                             | Routing to another page                                                                                                                            | none (flowchart routing)                                                             |
| Scabies likely → 84                                            | `Burrows in skin` asked here; page 84 asks the sites                                                                                               | page 84: `Check for scabies sites in itchy rash with burrows`, `Diagnose probable scabies (itchy rash)` |
| Eczema likely → 84                                             | `Xeroderma` asked here; page 84 asks the sites                                                                                                     | page 84: `Check for eczema sites in itchy rash with dry skin`, `Diagnose probable eczema (itchy rash)` |
| Fixed drug eruption likely                                     | Dark, round macules open the medication question; macules **and** exposure to a drug or medicament                                                 | `Check for medication in dark round macules`; `Diagnose probable fixed drug eruption (localised itchy rash)` |
| Q = Yes → Insect bites likely                                  | Itching **and** red papules ("red itchy bumps"); also page 84's banner                                                                             | `Diagnose probable insect bites (itchy rash)`                                        |
| Insect bites box: blisters/darkening, yellow crusts            | Opened by itching + red papules                                                                                                                    | `Check for papular urticaria or impetigo in insect bites`                            |
| Blisters / heals with darkened skin → Papular urticaria likely | Itching + red papules **and** (blister of skin **or** post-inflammatory hyperpigmentation)                                                         | `Diagnose probable papular urticaria (localised itchy rash)`                         |
| Yellow crusts → Impetigo likely                                | Itching + red papules **and** yellow crust on skin                                                                                                 | `Diagnose probable impetigo (localised itchy rash)`                                  |
| Q = No → check site                                            | The entry plus `(no Papule of skin, Red color)` opens the feet question (`Eruption of skin` at `Skin structure of foot`)                           | `Check site of localised itchy rash`                                                 |
| Site = feet                                                    | The feet Yes opens the tinea pedis question                                                                                                        | `Check for tinea pedis in localised itchy rash on feet`                              |
| Site = head, face, trunk or limbs                              | The feet No opens the psoriasis / pityriasis rosea / tinea corporis question                                                                       | `Check for psoriasis, pityriasis rosea or tinea corporis in localised itchy rash`    |
| Psoriasis likely                                               | Well-defined raised skin plaque **and** silver-coloured scaly skin                                                                                 | `Diagnose probable psoriasis (localised itchy rash)`                                 |
| Pityriasis rosea likely                                        | Large annular lesion on the skin of the chest or back (herald patch) **and** multiple small oval-shaped lesions                                    | `Diagnose probable pityriasis rosea (localised itchy rash)`                          |
| Tinea corporis likely                                          | Raised annular skin lesion **or** annular scaly skin                                                                                               | `Diagnose probable tinea corporis (localised itchy rash)`                            |
| Feet → Tinea pedis likely                                      | Fissure in skin, peeling or scaly skin in the toe webs, **or** thickened scaly skin on the sole, heel or border of the foot                        | `Diagnose probable tinea pedis (localised itchy rash)`                               |

## Notes

- The "No" branch is followed when **asking**: the site, psoriasis, pityriasis rosea and tinea
  questions are asked only after a No to red itchy bumps. The probable rules themselves don't
  require that No, so a finding recorded some other way still counts.
- Words such as "often", "may have", "typically" and "usually" describe features that are not
  required, so they are not encoded as criteria (psoriasis sites, pitted nails, the Christmas tree
  pattern, "within 2 weeks", "usually occurs in crops", the red-edged itchy patches of fixed drug
  eruption).
- Management boxes (advice, medicines, HIV/diabetes tests, referral, → 93, → 97) are not encoded.
