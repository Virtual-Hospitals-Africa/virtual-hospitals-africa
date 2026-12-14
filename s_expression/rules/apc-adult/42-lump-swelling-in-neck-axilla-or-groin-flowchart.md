# Page 42 – Lump/swelling in neck, axilla or groin: flowchart

Source: APC 2026 page 42 (`static/medical-resources/pack-2026/adult/pages/42.png`). Red box at top;
the "not needing urgent attention" approach and lymphadenopathy work-up below it.

The first task asks only where the lump is, whether it is on the skin, and whether abscesses
recur. Each site then opens its own question (neck: moves on swallowing; groin: cough impulse,
pulsating), a likely inguinal hernia opens the red box's incarceration questions, recurrent
abscesses open the hidradenitis questions, and likely lymphadenopathy opens the mpox contact
question (page 40 follows up).

```mermaid
flowchart TD
    START["Lump/swelling (Mass of body region)"] --> G["p42 asks: neck, axilla or groin lump;<br/>lump on the skin; recurrent abscesses"]
    G -- "Lump on the skin" --> P89["→ page 89"]
    G -- "Neck lump" --> THY{"p42 asks: moves up when patient swallows?"}
    THY -- Yes --> THYM["Thyroid mass likely"]
    G -- "Groin lump" --> GR["p42 asks: gets bigger on coughing (cough impulse); pulsating?"]
    GR -- "Pulsating" --> ANEU["Aneurysm likely. Urgent"]
    GR -- "Cough impulse" --> IHL["Inguinal hernia likely"]
    IHL --> RBQ{"p42 asks: severe pain, no stools or flatus (obstipation),<br/>cannot be reduced (vomiting already recorded)"}
    RBQ -- "any" --> HERNIA_URG["Incarcerated/strangulated inguinal hernia likely. Urgent"]
    G -- "Recurrent abscesses" --> HSQ{"p42 asks: abscess and pain in axilla, groin or perineum"}
    HSQ -- "abscess + pain at a site" --> HSL["Hidradenitis suppurativa likely"]
    G --> NONE{"None of above for the lump's site<br/>(not skin, no recurrent abscess; neck: no swallow movement;<br/>groin: no cough impulse)?"}
    NONE -- Yes --> LAD["Lymphadenopathy likely"]
    LAD --> MPXQ["p42 asks: contact with mpox case (21 days)?"]
    MPXQ -- Yes --> MPX["Mpox possible → p40 tasks"]
    LAD --> REST["Medication review, localised/generalised, bubo (65),<br/>infective cause, HIV/TB/syphilis/FBC, TB aspiration,<br/>cancer, refer/reassure: not modelled"]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
| --- | --- | --- |
| Presenting complaint | `Mass of body region` (the recorded common symptom "Lump"); site, skin lump and recurrent abscess asked | `Check for causes of lump/swelling in neck, axilla or groin` |
| Neck lump → swallow | `Mass of neck` opens the question | `Check for thyroid mass in lump in neck` |
| Thyroid mass likely | `Mass of neck` **and** `Thyroid gland moves with swallowing` | `Diagnose probable thyroid mass, lump in neck moving on swallowing` |
| Groin lump → cough impulse, pulsating | `Groin mass` opens the questions | `Check for hernia or aneurysm in lump in groin` |
| Inguinal hernia likely | `Groin mass` **and** `Cough impulse of mass present` | `Diagnose probable inguinal hernia, lump in groin` |
| RB hernia follow-up | `(active_condition Inguinal hernia)` → severe pain, obstipation, irreducible | `Check for incarcerated or strangulated inguinal hernia` |
| RB hernia likely | `Groin mass` **and** cough impulse **and** any of `Severe pain`, vomiting, obstipation with onset ≥ 24 h, `Irreducible` groin mass | `Diagnose probable incarcerated (irreducible) inguinal hernia, lump in groin`, `Diagnose probable strangulated inguinal hernia, lump in groin` |
| RB pulsating lump | `Groin mass` with `Pulsatile` | `Diagnose probable aneurysm, pulsating lump in groin` |
| Refer urgently | `Urgent`: groin mass **and** either hernia diagnosis or aneurysm | `Urgent: lump/swelling in groin with incarcerated/strangulated hernia or aneurysm: <bullet>` |
| Recurrent abscesses → sites | `(and Mass of body region, Recurrent abscess)` opens site abscess + pain | `Check for painful abscesses in axilla, groin or perineum` |
| Hidradenitis suppurativa likely | `Recurrent abscess` **and** an abscess paired with pain at axilla, groin or perineum | `Diagnose probable hidradenitis suppurativa, recurrent painful abscesses` |
| None of above → lymphadenopathy | `(no Mass of skin)`, `(no Recurrent abscess)` **and** a neck lump with `(no Thyroid gland moves with swallowing)`, an axilla lump, or a groin lump with `(no Cough impulse of mass present)` | `Diagnose probable lymphadenopathy, lump in neck, axilla or groin` |
| Consider mpox | `(active_condition Lymphadenopathy)` opens the contact question; lymphadenopathy **and** exposure within 21 days → possible mpox | `Check for mpox contact in lymphadenopathy (lump in neck, axilla or groin)`, `Diagnose possible mpox in lymphadenopathy (lump in neck, axilla or groin)` |
| Rest of the work-up | Routing and management | not modelled |
