# Page 52 – Mouth symptoms: flowchart

Source: `inputs/2026/p52.png` (APC 2026 e-book, page 52). The page is a red box followed by a
column layout: "Approach to the patient with mouth symptoms not needing urgent attention", then one
column per examination finding, each ending in an "X likely" heading.

```mermaid
flowchart TD
    MS["Mouth symptoms"] --> RB{"p52 asks: unable to open mouth?<br/>sudden face/tongue swelling?"}
    RB -- "unable to open mouth" --> URG["Urgent. Refer urgently."]
    RB -- "sudden swelling" --> ANA["Anaphylaxis possible → p28 check task<br/>(features, exposures), probable and Urgent rules"]
    MS --> APP["Approach: abacavir → AHR ↻131; lip swelling → 49; gum/tooth → 54.<br/>Ask about dry mouth; examine for redness, white patches, blisters, ulcers, cracks"]
    APP --> WP["White patches on cheeks, gums, tongue, palate"]
    APP --> BL["Painful blisters on lips/mouth"]
    APP --> UL["Painful ulcer/s with central white patch"]
    APP --> RC["Red, cracked corners of mouth"]
    APP --> DM["Dry mouth"]
    WP --> OC["Oral thrush/candida likely"]
    WP --> SW{"Difficulty or pain on swallowing?"}
    SW -- Yes --> EC["Oesophageal candida likely"]
    BL --> HS["Herpes simplex likely"]
    UL --> AU["Aphthous ulcer/s likely"]
    RC --> AC["Angular cheilitis/stomatitis likely"]
    RC --> IMP{"Crusts and blisters around mouth?"}
    IMP -- Yes --> IM["Impetigo likely ↻ 93"]
    RC --> ITC{"Very itchy?"}
    ITC -- Yes --> CD["Contact dermatitis likely"]
    RC --> HB{"No better / uncertain cause: Hb &lt; 12 (woman) / &lt; 13 g/dL (man)?"}
    HB -- Yes --> AN["Anaemia likely ↻ 44"]
    DM --> DT{"Thirst, urinary frequency or weight loss?"}
    DT -- Yes --> DB["Check for diabetes ↻ 19 (possible diabetes)"]
    DM --> DMX["Other management and cross-references (nose 51, candida, medication review)"]
```

¹ Common allergens include medication, food or insect bite/sting within the past few hours.

## Decision nodes → rules

| Node | Modelled as | Rule |
|---|---|---|
| Mouth symptoms (presenting complaint) | `(clinical_finding Mouth symptoms)` as task trigger | `Check for urgent mouth symptom conditions`, `Check mouth for white patches, blisters, ulcers, cracks and dry mouth` |
| Red box, bullet 1 | Unable to open mouth | `Urgent: mouth symptoms with inability to open mouth or anaphylaxis signs: unable to open mouth` |
| Red box, bullet 2 | Sudden-onset face or tongue swelling alone → possible anaphylaxis; page 28 asks the features and exposures | `Diagnose possible anaphylaxis from mouth symptoms`; page 28's `Check for anaphylaxis`, probable and Urgent rules |
| Examination findings | One item per column (white patches, lip/oral blisters, mouth ulcer, cracked corners, dry mouth) | `Check mouth for white patches, blisters, ulcers, cracks and dry mouth` |
| White patches → oral thrush/candida likely | White patches on oral mucosa | `Diagnose probable oral thrush (mouth symptoms page)` |
| White patches + difficulty/pain on swallowing → oesophageal candida likely | White patches → difficulty / painful swallowing | `Check for swallowing problems in oral white patches`; `Diagnose probable oesophageal candida (mouth symptoms page)` |
| Cracked corners → crusts/blisters, very itchy | Fissure at angle of mouth → perioral crust, perioral blister, severe itching | `Check for impetigo or contact dermatitis in cracked corners of mouth` |
| Dry mouth → thirst, frequency, weight loss | Xerostomia → increased thirst, urinary frequency, weight decreased | `Check for diabetes features in dry mouth` |
| Painful blisters on lips/mouth → herpes simplex likely | Blister on lip or in oral cavity | `Diagnose probable herpes simplex (mouth symptoms page)` |
| Painful ulcer/s with central white patch → aphthous ulcer/s likely | Ulcer of mouth | `Diagnose probable aphthous ulcer (mouth symptoms page)` |
| Red, cracked corners → angular cheilitis likely | Fissure at angle of mouth | `Diagnose probable angular cheilitis (mouth symptoms page)` |
| + crusts and blisters around mouth → impetigo likely | Fissure at angle of mouth AND crust AND blister on perioral skin | `Diagnose probable impetigo around the mouth (mouth symptoms page)` |
| + very itchy → contact dermatitis likely | Fissure at angle of mouth AND severe itching (no site; the page does not name one) | `Diagnose probable contact dermatitis at corners of mouth (mouth symptoms page)` |
| Hb low → anaemia likely | Not modelled (Hb has no unit in the language) | none |
| Dry mouth + thirst / urinary frequency / weight loss → check for diabetes 19 | Xerostomia AND any of increased thirst, increased frequency of urination, weight decreased | `Diagnose possible diabetes from dry mouth (mouth symptoms page)` |
