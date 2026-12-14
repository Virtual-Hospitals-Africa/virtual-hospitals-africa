# Page 82 – Skin symptoms: flowchart

Source: APC 2026 e-book page 82 (red box, the "approach" section and the routing tree below it).

Page 82 asks only for the findings that make each red-box diagnosis **possible**. Each possible
diagnosis then brings its own follow-up questions (`check_for` task gated on
`(diagnosis X possible)`) and its own probable/priority rules, most of them on the diagnosis's own
page.

```mermaid
flowchart TD
    S["Patient with skin symptoms"] --> G["Page 82 gate questions:<br/>sudden generalised itch / rash, sudden face / tongue swelling,<br/>generalised rash, purpuric / non-blanching rash, any rash"]
    G -- "Itching and no rash" --> ITCH["p86: itch with no rash"]
    G -- "Sudden itch/rash or face/tongue swelling" --> ANA["Anaphylaxis possible → p28 check task,<br/>probable rule and Urgent rule"]
    G -- "Generalised rash" --> NEWMED["p88 asks: new medication commenced?"]
    NEWMED -- "within 3 months" --> DRG["Drug rash possible → p88 severity task<br/>(per-feature Urgent rules;<br/>serious drug reaction probable)"]
    G -- "Purpuric / non-blanching rash" --> MENP["Meningococcal disease possible"]
    MENP --> MENC{"p82 asks: neck stiffness, drowsy, confused,<br/>headache (T ≥ 38 from vitals)"}
    MENC -- "any" --> MEN["Meningococcal disease probable. Urgent"]
    MENC -- "none (and T < 38)" --> MENX["Meningococcal disease improbable"]
    S --> AP{"Rash/lesion AND ≥ 1 of headache/backache/body pain,<br/>swollen lymph nodes, T &gt; 38.5°C, fatigue,<br/>sore throat/nasal congestion/cough (already recorded)?"}
    AP -- Yes --> MPX["Mpox possible → p40 tasks"]
    S --> ROUTE["Manage according to skin symptom: pain 83, itch with generalised rash 84,<br/>localised rash 85, no rash 86, generalised non-itchy rash 87,<br/>lumps/pimples 89, ulcers/wounds 90, crusts/flaky skin 93,<br/>colour change 94, scalp 95"]
```

## Decision nodes → rules

| Node                       | Modelled as                                                                                                                | Rule                                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Patient with skin symptoms | `(or (clinical_finding Skin finding) (clinical_finding Itching) (clinical_finding (finding_site Skin structure)))` trigger | `Check for urgent skin symptom conditions`                                                                                |
| Anaphylaxis gate           | `(or …4 sudden-onset itch/rash/face swelling/tongue swelling…)`                                                            | `Diagnose possible anaphylaxis from skin symptoms`; page 28 takes it from there                                           |
| Drug reaction gate         | `Generalized rash` checked for here; page 88's `Check for new medication in generalised rash` and `Suspect drug rash`      | page 88: `Diagnose probable serious drug reaction` + per-feature `Urgent: drug rash with …`                               |
| Meningococcal gate         | `(or Purpuric rash, Non-blanching rash)`                                                                                   | `Diagnose possible meningococcal disease from purple/red rash`                                                            |
| Meningococcal follow-up    | `(diagnosis Meningococcal infectious disease possible)` → check_for 4 features, `rules_out_diagnosis`                      | `Check for meningococcal disease`                                                                                         |
| Meningococcal likely       | `(and (or Purpuric rash, Non-blanching rash) (or Stiff neck, Drowsy, Acute confusion, T ≥ 38, Headache))`                  | `Diagnose probable meningococcal disease from purple/red rash`; `Urgent: skin symptoms with meningococcal disease likely` |
| Consider mpox              | `(and (or rash/lesion sites) (or ≥1 systemic feature))`, nothing asked here                                                | `Diagnose possible mpox from skin symptoms`; page 40 takes it from there                                                  |
| Itch with no rash (→ 86)   | `Eruption of skin` checked for here; a No with Itching opens page 86's task                                                | page 86: `Check for very dry skin in itch with no rash`                                                                   |
| Rest of the routing tree   | Not modelled: routing to other pages' own rules                                                                            | —                                                                                                                         |
