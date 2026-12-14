# Page 89 – Skin lump/s: flowchart

Source: `inputs/2026/p89.png`. The page is a decision tree based on what the lesions look like. It has no Yes/No questions, but every branch ends in an "X likely" box.

Gate, then follow up: the first task asks each column's headline (mole, painful lump, papules,
purple/brown lump, pustules/nodules/blackheads); each headline opens that column's remaining
features. A lump beneath the skin (the complaint itself) opens the cyst/lipoma features.

```mermaid
flowchart TD
    RB["Red box: refer same week the patient with a mole that:<br/>is irregular in shape or colour · changed in size, shape or colour ·<br/>differs from surrounding moles · is &gt; 6mm wide · bleeds easily · itches"]
    TOP["Skin lump/s"]
    TOP --> BOIL["Painful, firm, red, warm lump which softens in the centre<br/>to discharge pus → boil/abscess likely (→ 83)"]
    TOP --> W["Round, raised papules with rough surfaces"] --> WL["Warts likely"]
    TOP --> MC["Small, skin-coloured pearly bumps with central dimples.<br/>Does not involve palms/soles"] --> MCL["Molluscum contagiosum likely"]
    TOP --> KS["Painless, purple/brown lumps on skin"] --> KSL["Kaposi's sarcoma likely"]
    TOP --> SUB["Smooth, well defined lump beneath skin"]
    SUB --> EC["Round, firm lump. May have central hole and discharge white substance"] --> ECL["Epidermoid cyst likely"]
    SUB --> LP["Soft, doughy lump which is painless and moves easily"] --> LPL["Lipoma likely"]
    TOP --> AC["Red papules, pustules, nodules and blackheads, usually on face"] --> ACL["Acne likely"]
    TOP -.-> UNC["If diagnosis uncertain, discuss/refer"]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
|---|---|---|
| Red box (mole) | Melanocytic nevus **and** any of: irregular outline, mixed colour, change in skin lesion, changing shape, changing colour, Lesion size, largest dimension > 6 mm, bleeds easily, itching of pigmented lesion. "Differs from surrounding moles" has no concept | `Check for mole features needing same-week referral (skin lump/s)`, `Measure width of mole (skin lump/s)`, `Urgent: mole needing same-week referral (skin lump/s): <bullet>` |
| Boil/abscess | AND of pain of skin, firm skin mass, redness over lesion, warmth over lesion, fluctuant, skin discharge (two rules: Furuncle; Abscess of skin and/or subcutaneous tissue) | `Diagnose probable boil (skin lump/s)`, `Diagnose probable skin abscess (skin lump/s)` |
| Warts | Round raised papule AND rough skin | `Diagnose probable warts (skin lump/s)` |
| Molluscum | Small papule AND skin dimple AND no papule on palm AND no papule on sole | `Diagnose probable molluscum contagiosum (skin lump/s)` |
| Kaposi's sarcoma | Painless skin mass AND (purple OR brown skin mass) | `Diagnose probable Kaposi's sarcoma (skin lump/s)` |
| Epidermoid cyst | Smooth, well-defined subcutaneous mass AND round, firm subcutaneous mass | `Diagnose probable epidermoid cyst (skin lump/s)` |
| Lipoma | Smooth, well-defined subcutaneous mass AND soft, painless subcutaneous mass | `Diagnose probable lipoma (skin lump/s)` |
| Acne | OR of red papule, pustule, skin nodule, comedone | `Diagnose probable acne (skin lump/s)` |
| What triggers the questions | Mass of skin or Mass of subcutaneous tissue; asks mole, pain of skin, papule, purple/brown mass, pustule, nodule, comedone | `Check for skin lump/s features` |
| Painful lump → boil/abscess features | Lump **and** pain of skin opens firm, red, warm, fluctuant, discharge | `Check for boil or abscess in a painful skin lump` |
| Papules → wart, molluscum, acne features | `Papule of skin` opens round raised papule, rough skin, small papule, skin dimple, red papule | `Check papule features (skin lump/s)` |
| Molluscum → palms/soles | Small papule **and** skin dimple opens papule on palm, papule on sole | `Check palms and soles for molluscum contagiosum (skin lump/s)` |
| Purple/brown lump → painless? | Purple or brown skin mass opens painless skin mass | `Check for Kaposi's sarcoma in purple or brown skin lumps` |
| Lump beneath skin | `Mass of subcutaneous tissue` opens smooth/well-defined, round/firm, soft/painless | `Check for epidermoid cyst or lipoma in a lump beneath the skin` |
| Diagnosis uncertain → discuss/refer | Management | not encoded |
