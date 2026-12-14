# Page 63 – Genital symptoms in a man: flowchart

Source: APC 2026 page 63 (`static/medical-resources/pack-2026/adult/pages/63.png`). Red box at
top; below it an "Approach to the man with genital symptoms not needing urgent attention" with three
columns.

Page 63's first list asks only for the findings that make torsion or paraphimosis **possible**, the
stand-alone priapism sign and the approach's key findings. Each possible diagnosis brings its own
follow-up questions (`check_for` task gated on `(diagnosis X possible)`).

```mermaid
flowchart TD
    START["Man with genital symptoms"] --> G["Page 63 first list:<br/>scrotal swelling, scrotal pain, foreskin retracted and fixed,<br/>prolonged erection, painless scrotal/testicular lump, inflamed glans"]
    G -- "Scrotal swelling or pain" --> TP["Torsion of testicle possible"]
    TP --> TC{"Follow-up: sudden severe pain, testicle higher/rotated,<br/>preceding trauma/strenuous activity?"}
    TC -- "any" --> TORS["Torsion of testicle likely. Urgent<br/>→ refer urgently to surgical unit"]
    TC -- "none" --> TX["Torsion improbable"]
    G -- "Foreskin retracted, cannot be reduced" --> PP["Paraphimosis possible"]
    PP --> PC{"Follow-up: swollen glans, very painful glans?"}
    PC -- "both" --> PARA["Paraphimosis likely. Urgent<br/>→ glans blue/black: refer urgently;<br/>else doctor attempts manual reduction"]
    PC -- "neither" --> PX["Paraphimosis improbable"]
    G -- "Prolonged erection > 4 hours" --> PRIA["Priapism likely. Urgent<br/>→ refer urgently to surgical unit"]
    START -- "Urethral discharge (trigger)" --> MUS["Treat for male urethritis syndrome (MUS)"]
    MUS --> MUSF["Return in 7 days if symptoms persist:<br/>ceftriaxone treatment failure likely. Refer"]
    G -- "Painless lump" --> CA["Exclude testicular cancer → Refer"]
    G -- "Glans inflamed" --> BAL["Treat for balanitis/balanoposthitis (BAL)"]
    START -- "No urethral discharge AND urinary symptoms" --> P69["→ page 69"]
    G -. "Pain with/without swelling or discharge" .-> SSW["Treat for scrotal swelling (SSW): not modelled"]
    G -. "Unable to retract foreskin / ulcer/s" .-> REF["Refer / → page 65: not modelled"]
```

## Decision nodes → rules

| Node                                      | Modelled as                                                                                                                                                                         | Rule                                                                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Trigger: man with genital symptoms        | `Male genitalia finding` (descendants match), `Urethral discharge` or any finding on `Scrotal structure`                                                                            | `Check for urgent genital symptoms in a man` (7 items)                                                                        |
| Torsion gate                              | `(or Swelling of scrotum, Pain in scrotum)`                                                                                                                                         | `Diagnose possible torsion of testis from scrotal swelling or pain`                                                           |
| Torsion follow-up                         | `(diagnosis Torsion of testis possible)` → sudden-onset severe scrotal pain, Testicle out of place, Testes - transverse lie, Traumatic injury, Injury of scrotum/testis, Overexertion and strenuous movements; `rules_out_diagnosis` | `Check for torsion of testicle`                                                                     |
| Torsion of testicle likely                | (Swelling of scrotum or Pain in scrotum) **and** any follow-up feature                                                                                                             | `Diagnose probable torsion of testis (genital symptoms in a man)`; `Urgent: genital symptoms in a man with torsion of testicle likely` |
| Paraphimosis gate                         | `Fixed, retracted foreskin`                                                                                                                                                         | `Diagnose possible paraphimosis from retracted foreskin`                                                                      |
| Paraphimosis follow-up                    | `(diagnosis Paraphimosis possible)` → swollen glans, severely painful glans; `rules_out_diagnosis`                                                                                  | `Check for paraphimosis`                                                                                                      |
| Paraphimosis likely                       | Fixed, retracted foreskin **and** swelling of glans **and** severe pain of glans                                                                                                    | `Diagnose probable paraphimosis (genital symptoms in a man)`; `Urgent: genital symptoms in a man with paraphimosis likely`    |
| Priapism likely                           | `Prolonged erection of penis` **and** its onset at least 4 hours ago                                                                                                                | `Diagnose probable priapism (genital symptoms in a man)`; `Urgent: genital symptoms in a man with priapism likely`            |
| Urethral discharge → treat for MUS        | Urethral discharge → probable Urethritis                                                                                                                                            | `Diagnose probable male urethritis syndrome (genital symptoms in a man)`                                                      |
| Painless lump → exclude testicular cancer | Painless mass of scrotum or of testicle → possible Malignant neoplasm of testis                                                                                                     | `Diagnose possible testicular cancer (painless scrotal lump)`                                                                 |
| Glans inflamed → treat for BAL            | Inflammatory morphology at glans penis → probable Balanitis                                                                                                                         | `Diagnose probable balanitis/balanoposthitis (genital symptoms in a man)`                                                     |
| Pain ± swelling/discharge → treat for SSW | Not modelled: no SNOMED concept for the syndromic "scrotal swelling" diagnosis                                                                                                      | —                                                                                                                             |
| Ulcer/s → 65; urinary symptoms → 69; refer | Routing / management only                                                                                                                                                          | —                                                                                                                             |

## Notes

- "Not needing urgent attention" (the gate before the three columns) is not encoded as a negation
  in the MUS/BAL/cancer rules; they fire regardless of the red box.
- "Glans blue/black" only changes management of paraphimosis; not modelled.
- "Ceftriaxone treatment failure likely" depends on persistence after treatment, which the language
  cannot express.
