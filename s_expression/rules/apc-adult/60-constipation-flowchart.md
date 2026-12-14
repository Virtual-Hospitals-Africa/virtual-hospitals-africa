# Page 60 – Constipation: flowchart

Source: APC 2026 page 60 (`static/medical-resources/pack-2026/adult/pages/60.png`). The page has no
drawn flowchart; this traces its red box and its "if … check … if present, X likely" bullets.

Page 60 also serves pages 56 (abdominal pain) and 57 (nausea/vomiting) for "no stools or flatus":
constipation is a recorded common symptom, so its questions open for them too. It owns the probable
faecal impaction rule for page 58 (diarrhoea) as well.

```mermaid
flowchart TD
    C["Constipation (common symptom)"]
    C --> G["Urgent questions: no stools, no flatus, distension,<br/>bed-bound, palliative care, overflow diarrhoea"]
    G --> U{"No stools or flatus/wind for ≥ 24 hours<br/>with abdominal pain (warning sign) or distension?"}
    U -- Yes --> URG["Give urgent attention. Refer same day."]
    G --> GATE{"Bed-bound (or stretcher/immobile in vitals), palliative care,<br/>or overflow diarrhoea (asked here or likely on p58)?<br/>(&gt; 65 years not modelled)"}
    GATE -- Yes --> R{"Solid immobile bulk of stool in rectum?"}
    P58["p58: diarrhoea + bed-bound/palliative → same rectal question"] --> R
    R -- Yes --> IMP["Impaction likely: refer"]
    C --> CRC{"Colorectal cancer symptoms: rectal bleeding/blood in stool,<br/>abdominal discomfort or gas, tenesmus, weight loss, weakness<br/>(diarrhoea, abdominal pain, fatigue already recorded)"}
    CRC -- "any" --> REF["Colorectal cancer possible: discuss/refer"]
    C --> A["Hb, TSH, advice, laxatives (not modelled)"]
```

## Decision nodes → rules

| Node                                       | Modelled as                                                                                                                                                   | Rule                                                                            |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Patient with constipation                  | `(clinical_finding Constipation)`, a recorded common symptom                                                                                                  | `Check for urgent constipation conditions` (6 items)                            |
| Urgent box                                 | Constipation, `Obstipation` and `Unable to break wind` each with onset ≥ 24 hours ago, and (abdominal pain or distension)                                      | `Urgent: constipation with no stools or flatus for 24 hours`                    |
| Impaction gate                             | (Constipation and (`Unable to walk`, `Bed-ridden` or `Seen by palliative care service`)) or `(active Chronic constipation with overflow)`                      | `Check for faecal impaction in constipation`                                    |
| Bulk of stool in rectum → impaction likely | `Fullness of rectum due to feces` (also asked by page 58)                                                                                                     | `Diagnose probable faecal impaction`                                            |
| Colorectal cancer symptoms                 | Constipation and any of the symptoms → `possible` colorectal cancer                                                                                           | `Check for colorectal cancer symptoms in constipation` (7 items); `Diagnose possible colorectal cancer in constipation` |
| Anaemia (Hb), TSH                          | Not modelled: lab values with no unit                                                                                                                         | none                                                                            |
| Treat / advise sections                    | Management                                                                                                                                                    | none                                                                            |
