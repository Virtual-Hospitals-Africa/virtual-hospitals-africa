# Page 69 – Urinary symptoms: flowchart

Source: APC 2026 page 69 (`static/medical-resources/pack-2026/adult/pages/69.png`). The red box is
a list of urgent criteria; the lower half ("Approach to the patient with urinary symptoms not
needing urgent attention") is a branching algorithm.

The first two lists ask only the key findings: the symptoms and sex (7) and the urine dipstick (5).
Every other question is in a small task opened by the finding the page draws it from (see the
table).

```mermaid
flowchart TD
    START["Patient with urinary symptoms"] --> RB{"Red box: any of the urgent criteria?"}
    RB -- "Unable to pass urine with lower abdominal discomfort/distension" --> URG["Urgent: manage and refer"]
    RB -- "Flank pain + leucocytes/nitrites + any of vomiting, BP &lt; 90/60, pulse ≥ 100,<br/>diabetes, male, pregnant, post menopause" --> CPN["Complicated pyelonephritis likely"] --> URG
    RB -- "Blood/protein in urine + new swelling of face/feet, BP ≥ 140/90 or passing little urine" --> KD["Kidney disease likely"] --> URG
    RB -- "Blood in urine + sudden, severe, one-sided flank or groin pain" --> KS["Kidney stone likely"] --> URG
    RB -- No --> NU["Not needing urgent attention"]
    NU --> UPN["Flank pain with leucocytes/nitrites:<br/>uncomplicated pyelonephritis likely"]
    NU --> G1{"Burning/frequency/urgency or<br/>leucocytes/nitrites on dipstick?"}
    G1 -- Yes --> SEX{"Woman or man?"}
    SEX -- Woman --> WL{"Leucocytes/nitrites?"}
    WL -- No --> WG["If glucose: exclude diabetes<br/>If frequency: exclude pregnancy<br/>Otherwise discuss/refer"]
    WL -- Yes --> WC{"Catheter, diabetes, pregnancy or<br/>urinary tract problem?"}
    WC -- No --> SUTI["Simple UTI likely"]
    WC -- Yes --> CUTI["Complicated UTI likely"]
    SEX -- Man --> MD["Urethral discharge? If present, MUS likely"]
    SEX -- Man --> MP{"Perineal/body pain or prostate tender on rectal exam?"}
    MP -- Yes --> AP["Acute prostatitis likely"]
    MP -- No --> ML{"Leucocytes/nitrites on dipstick?"}
    ML -- Yes --> MF{"Frequency/urgency?"}
    MF -- No --> MUS2["MUS likely"]
    MF -- Yes --> CUTI
    ML -- No --> MG["If glucose: exclude diabetes<br/>If no glucose: discuss/refer"]
    G1 -- No --> BR{"Blood on dipstick or flow problem?"}
    BR -- "Blood on dipstick" --> MIC["Urine microscopy (+ Schistosoma ova if at risk)"]
    MIC -- "Schistosoma positive" --> SCH["Schistosomiasis likely"]
    MIC -- "Negative / not at risk" --> BLM["If blood on microscopy, refer same week"]
    BR -- "Leakage of urine" --> LEAK["Medication review, advice, refer if prolapse/no response"]
    BR -- "Poor stream or difficulty passing urine" --> STREAM["If on amitriptyline doctor to review, otherwise refer"]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
|---|---|---|
| Presenting complaint | `Urinary symptoms` (finding): unable to pass urine, flank pain, burning/frequency/urgency, woman/man | `Check for urgent urinary symptom conditions` (7 items) |
| Urine dipstick | Leucocytes, nitrites, blood, protein, glucose | `Check urine dipstick in urinary symptoms` (5 items) |
| Red box: unable to pass urine → lower abdominal discomfort/distension? | Opened by `Unable to void urine`; Urgent on `Unable to void urine` **and** (abdominal discomfort or distension, site lower abdomen) | `Check for urinary retention`; `Urgent: urinary symptoms with unable to pass urine and lower abdominal discomfort or distension` |
| Pyelonephritis likely (uncomplicated wording, approach box) | Flank pain **and** (leucocytes or nitrites) | `Diagnose probable pyelonephritis (urinary symptoms)` |
| Red box: complicated pyelonephritis → complicating factors? | Opened by `(active (condition Acute pyelonephritis))`: diabetes, pregnancy, postmenopausal (vomiting, BP, pulse and male are recorded already) | `Check for complicated pyelonephritis` |
| Red box: complicated pyelonephritis likely | Active pyelonephritis **and** any of the seven factors | `Urgent: urinary symptoms with complicated pyelonephritis likely` |
| Red box: blood/protein in urine → kidney disease features? | Opened by blood in urine or proteinuria: new face/foot swelling, passing little urine (BP from vitals) | `Check for kidney disease in urinary symptoms` |
| Red box: kidney disease likely | (Blood in urine or proteinuria) **and** (new face/foot swelling, SBP ≥ 140 or DBP ≥ 90, oliguria) | `Diagnose probable kidney disease (urinary symptoms)` → `(active_condition Kidney disease)` in the priority rule |
| Red box: blood in urine → sudden severe one-sided flank/groin pain? | Opened by blood in urine | `Check for kidney stone in urinary symptoms` |
| Red box: kidney stone likely | Blood in urine **and** sudden, severe, unilateral flank pain or inguinal pain | `Diagnose probable kidney stone (urinary symptoms)` → `(active_condition Kidney stone)` in the priority rule |
| Woman with leucocytes/nitrites → catheter, diabetes, pregnancy or urinary tract problem? | Opened by `Female` **and** (leucocytes or nitrites) | `Check for complicated UTI in a woman` |
| Man → urethral discharge? perineal/body pain or prostate tender? | Opened by `Male` **and** (burning/frequency/urgency or leucocytes/nitrites) | `Check for urethritis or prostatitis in a man` |
| Woman, leucocytes/nitrites, no complicating factor → Simple UTI likely | Female **and** (leucocytes or nitrites) **and** no catheter, diabetes, pregnancy or urinary system disorder | `Diagnose probable simple UTI in a woman (urinary symptoms)` |
| Woman, leucocytes/nitrites, complicating factor → Complicated UTI likely | Female **and** (leucocytes or nitrites) **and** any of the four factors | `Diagnose probable complicated UTI (urinary symptoms)`, woman branch |
| Man, no prostatitis signs, leucocytes/nitrites, frequency/urgency → Complicated UTI likely | Male, no perineal/body pain, prostate not tender, (leucocytes or nitrites), (frequency or urgency) | `Diagnose probable complicated UTI (urinary symptoms)`, man branch |
| Man: urethral discharge → MUS likely | Male, gate, urethral discharge | `Diagnose probable male urethritis syndrome (urinary symptoms)`, first branch |
| Man, no prostatitis signs, leucocytes/nitrites, no frequency/urgency → MUS likely | Male, no perineal/body pain, prostate not tender, (leucocytes or nitrites), no frequency, no urgency | `Diagnose probable male urethritis syndrome (urinary symptoms)`, second branch |
| Man: perineal/body pain or prostate tender → Acute prostatitis likely | Male, gate, (perineal pain or generalised aches and pains or prostate tenderness) | `Diagnose probable acute prostatitis (urinary symptoms)` |
| No leucocytes/nitrites + glucose → exclude diabetes (woman and man) | Gate by burning/frequency/urgency, no leucocytes, no nitrites, glycosuria (man: also no prostatitis signs) | `Diagnose possible diabetes (urinary symptoms with glycosuria)` |
| Woman, no leucocytes/nitrites + frequency → exclude pregnancy | Female, no leucocytes, no nitrites, increased frequency | `Diagnose possible pregnancy (urinary frequency)` |
| Schistosoma positive → Schistosomiasis likely | Not modelled: a positive *Schistosoma* ova result has no recordable finding | – (see remaining questions) |
| Discuss/refer, microscopy, leakage of urine, poor stream | Management or routing only | – |

## Notes

- "Burning" is read as `Dysuria`, "frequency" as `Increased frequency of urination`, "urgency" as
  `Urgent desire to urinate`.
- "Leucocytes/nitrites" is `Leukocytes in urine` **or** `Nitrite detected in urine`; "no
  leucocytes/nitrites" is `(no …)` of both.
- BP < 90/60 is systolic < 90 **or** diastolic < 60; BP ≥ 140/90 is systolic ≥ 140 **or** diastolic ≥ 90.
