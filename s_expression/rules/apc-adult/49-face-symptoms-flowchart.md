# Page 49 – Face symptoms: flowchart

Source: APC 2026 e-book page 49 (`inputs/2026/p49.png`): the red box, then the "Approach to patient
with face symptoms not needing urgent attention" tree.

```mermaid
flowchart TD
    START["Patient with face symptoms<br/>(facial swelling, face pain, facial weakness or numbness)"]
    START --> RB{"Red box: any of?"}
    RB -- "New sudden asymmetric weakness/numbness of face<br/>(no/minimal forehead involvement), arm or leg;<br/>difficulty speaking or visual disturbance" --> STROKE["Consider stroke or TIA → 152<br/>URGENT"]
    RB -- "Sudden face/tongue swelling" --> ANAP["Anaphylaxis possible → p28 check task<br/>(features, exposures), probable and Urgent rules"]
    START --> CELQ{"Painful facial swelling AND T ≥ 38°C?"}
    CELQ -- Yes --> RED{"p49 asks: red?"}
    RED -- Yes --> CELL["Facial cellulitis likely<br/>URGENT"]
    CELL --> EYEQ{"p49 asks: eyelid swollen, red, painful?"}
    EYEQ -- "all" --> ORB["Orbital cellulitis likely"]
    RB -- "New swelling of face" --> URQ{"p49 asks: blood / protein in urine?"}
    URQ -- "either" --> KID["Kidney disease likely<br/>URGENT"]
    RB -- "Sudden one-sided face weakness" --> FH{"p49 asks: forehead involved?<br/>unable to close eye?"}
    FH -- "forehead No" --> STROKE
    RB -- None --> APP["Approach: not needing urgent attention"]
    APP -- "Rash on face" --> R82["→ 82"]
    APP -- "Gum or tooth problem" --> R54["↻ 54"]
    APP --> PAIN["Face pain"]
    APP --> WEAK["Sudden progressive weakness of one side of face and unable to<br/>wrinkle forehead or close eye (may have impaired taste or dry eye)"]
    APP --> SWELL["Swelling of face"]
    PAIN --> ONE["Pain on one side of face<br/>(a Yes opens the stabbing-pain and shingles questions)"]
    ONE --> REC["Recurrent intense, superficial, stabbing pain"] --> TN["Trigeminal neuralgia likely"]
    ONE --> SHI["Previous shingles on same side of face"] --> PHN["Post-herpetic neuralgia likely"]
    PAIN --> SIN_F["Pain when pushing on forehead/cheeks, headache worse on bending forward.<br/>Thick nasal/postnasal discharge, recent common cold"] --> SIN["Sinusitis likely"]
    WEAK --> BELL["Bell's palsy likely"]
    SWELL --> LIPS["Painless swelling of lips/eyes"] --> ANG["Angioedema likely"]
    SWELL --> PAR["Painful swelling of one/both sides of face<br/>with fever, headache, body pain"] --> MUM["Mumps likely"]
```

¹ Common allergens include medication, food or insect bite/sting within the past few hours.

## Decision nodes → rules

| Node | Modelled as | Rule |
|---|---|---|
| Patient with face symptoms | `or` of Swelling (face), Pain in face, Weakness of face muscles, Numbness of face, Lip swelling, Swelling around eyes | due_to of `Check for urgent face symptom conditions` (8 items); first `and` arm of `Urgent: face symptoms with stroke, anaphylaxis, facial cellulitis or kidney disease signs: <bullet>` |
| Stroke/TIA bullet | Sudden-onset unilateral face weakness with no upper facial (forehead) weakness (asked in `Check for causes of facial weakness`), or sudden-onset unilateral numbness (face or limbs), limb weakness, difficulty talking, or visual disturbance | `Diagnose possible stroke from face symptoms`, `Diagnose possible TIA from face symptoms`, and the priority rules |
| Anaphylaxis bullet | Sudden-onset face or tongue swelling alone makes anaphylaxis possible; page 28 asks the features and exposures | `Diagnose possible anaphylaxis from face swelling`; page 28's `Check for anaphylaxis`, `Diagnose probable anaphylaxis` and Urgent rule |
| Facial cellulitis bullet | `(and facial swelling, Pain in face, T ≥ 38)` → Redness of skin of face | `Check for facial cellulitis in painful facial swelling with fever`; `Diagnose probable facial cellulitis`; priority via `(active_condition Cellulitis of face)` |
| Orbital cellulitis | `(active_condition Cellulitis of face)` → eyelid swelling, eyelid erythema, eyelid pain | `Check for orbital cellulitis in facial cellulitis`; `Diagnose probable orbital cellulitis from facial cellulitis` |
| Kidney disease bullet | New facial swelling → blood in urine, proteinuria | `Check for kidney disease in new facial swelling`; `Diagnose probable kidney disease from facial swelling`; priority via `(active_condition Kidney disease)` |
| Rash on face → 82, gum/tooth → 54 | Cross-references only | not encoded |
| Face pain | Pain in face → one side?, sinusitis features | `Check for causes of face pain` |
| Face pain → one side | Pain in face (unilateral) → stabbing pain, history of shingles | `Check for causes of pain on one side of face` |
| Face pain → one side → recurrent stabbing | Pain in face (unilateral) **and** stabbing pain of face (recurrent, severe) | `Diagnose probable trigeminal neuralgia` |
| Face pain → one side → previous shingles | Pain in face (unilateral) **and** history of herpes zoster | `Diagnose probable post-herpetic neuralgia` |
| Face pain → sinus features | Pain in face **and** tenderness of face **and** headache **and** (thick nasal discharge **or** posterior rhinorrhea) **and** recent common cold | `Diagnose probable sinusitis from face pain` |
| Facial weakness → Bell's palsy | Sudden-onset unilateral face weakness **and** (upper facial weakness **or** unable to close eyes) | `Diagnose probable Bell's palsy` |
| Swelling → painless lips/eyes | Painless lip swelling **or** painless swelling around eyes | `Diagnose probable angioedema from face swelling` |
| Swelling → painful with fever, headache, body pain | Facial swelling **and** pain in face **and** fever **and** headache **and** generalised aches and pains | `Diagnose probable mumps from painful face swelling` |

## Notes

- The "not needing urgent attention" tree is reached only when no red-box item applies. The rules
  do not add `(no …)` guards for the red-box items to the non-urgent diagnoses; overlapping
  diagnoses (e.g. mumps and facial cellulitis) can both fire.
- The forehead distinction between stroke (no/minimal forehead involvement) and Bell's palsy
  (unable to wrinkle forehead) is modelled with `Upper facial weakness`.
