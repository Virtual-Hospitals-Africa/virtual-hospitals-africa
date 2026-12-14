# Page 81 – Foot symptoms: flowchart

Source: APC 2026 page 81 (`static/medical-resources/pack-2026/adult/pages/81.png`). Red box at the
top. Below it, an approach for the patient who needs no urgent attention.

The red box is page 80's red box in foot terms. Every foot finding is a lower-limb finding, so a
foot complaint opens page 80's red-box task and its gated limb-ischaemia follow-ups; this page
repeats none of it. The approach's first task asks the tinea signs and which kind of foot pain;
each kind opens its own column's question.

```mermaid
flowchart TD
    START["Patient with foot symptoms"]
    START --> JOINT["Check if problem is in the joint (walk, sit, stand with arms folded).<br/>If problem seems specifically in the joint → page 77"]
    START --> RB{"Red box → page 80's task (foot findings are lower-limb findings)"}
    RB -- "Unable to bear weight following injury" --> FX["Fracture likely → 30<br/>URGENT (page 80)"]
    RB -- "Sudden severe foot pain at rest" --> ALIP["Acute limb ischaemia possible → page 80 follow-up:<br/>numbness, weakness, pallor, no pulse → likely, URGENT"]
    RB -- "Muscle pain in legs/buttocks on exercise" --> CLIP["Critical limb ischaemia possible → page 80 follow-up:<br/>pain at rest, ulcer, gangrene → likely, URGENT"]
    START --> APPROACH["First task: tinea signs, generalised foot pain, heel pain, foot deformity"]
    APPROACH --> TP["Cracks/peeling/scaly lesions between toes or thickened scaly skin<br/>on the feet → Tinea pedis likely"]
    APPROACH --> GEN["Generalised foot pain"]
    GEN --> GENQ{"Task: burning, pins/needles, numbness of feet?<br/>muscle pain in legs or buttocks?"}
    GENQ -- "burning / pins and needles / numbness" --> PN["Peripheral neuropathy likely"]
    GENQ -- "muscle pain in legs or buttocks" --> PVD["Peripheral vascular disease likely → 154"]
    APPROACH --> HEEL["Heel pain"]
    HEEL --> HEELQ{"Task: worse on (starting) walking?"}
    HEELQ -- Yes --> PF["Plantar fasciitis likely"]
    APPROACH --> DEF["Foot deformity"]
    DEF --> DEFQ{"Task: bony lump at base of big toe?"}
    DEFQ -- Yes --> BUN["Bunion likely"]
```

## Decision nodes → rules

| Node                                     | Modelled as                                                                                                                                      | Rule                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Patient with foot symptoms               | `(clinical_finding "Finding of foot region")` or any finding at `Foot structure`                                                                  | trigger of `Check for causes of foot symptoms not needing urgent attention`  |
| Red box (fracture, acute and critical limb ischaemia) | Page 80: `Check for urgent leg symptom conditions` opens for every foot finding; its gated follow-ups and probable/Urgent rules match foot findings as descendants | page 80 (`Check for acute limb ischaemia`, `Check for critical limb ischaemia`, `Urgent: leg symptoms with …`) |
| Tinea pedis likely                       | Any of fissure/peeling/scaly skin between toes, **or** thick **and** scaly skin of the foot                                                       | `Diagnose probable tinea pedis from foot skin changes`                       |
| Generalised foot pain                    | `Foot pain` + `Generalized` opens burning, pins/needles, numbness, muscle pain of leg or buttock                                                  | `Check for causes of generalised foot pain`                                  |
| → peripheral neuropathy likely           | Generalised foot pain **and** any of burning feet, paresthesia of foot, numbness of foot                                                          | `Diagnose probable peripheral neuropathy from foot symptoms`                 |
| → PVD likely                             | Generalised foot pain **and** any of muscle pain of lower limb, muscle pain of buttock                                                            | `Diagnose probable peripheral vascular disease from foot symptoms`           |
| Heel pain                                | `Heel pain` opens "pain aggravated by walking"                                                                                                   | `Check for plantar fasciitis in heel pain`                                   |
| → plantar fasciitis likely               | Heel pain **and** pain aggravated by walking                                                                                                     | `Diagnose probable plantar fasciitis from heel pain`                         |
| Foot deformity                           | `Deformity of foot` opens "bony swelling at the first MTP joint"                                                                                 | `Check for bunion in foot deformity`                                         |
| → bunion likely                          | Deformity of foot **and** bony swelling of toe joint at the first MTP joint (diagnosis: Hallux valgus AND bunion)                                 | `Diagnose probable bunion from foot deformity`                               |
| Joint check → 77                         | Not modelled (pointer to another page)                                                                                                           | –                                                                            |

## Notes

- "Refer urgently", all treatment bullets, the diabetes/PVD "foot at risk" review and the foot-care
  advice are management and are not modelled.
- "Constant", "worse at night" and "on starting" walking are not expressible with confirmed SNOMED
  forms; see the remaining-questions file.
