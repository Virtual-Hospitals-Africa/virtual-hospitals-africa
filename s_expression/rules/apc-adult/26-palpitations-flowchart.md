# Page 26 – Palpitations: flowchart

Source: `inputs/2026/p26.png` (APC 2026, page 26). Red box, then the approach to the patient
with palpitations not needing urgent attention.

```mermaid
flowchart TD
    START["Patient with palpitations<br/>(unpleasant awareness of fast or irregular heartbeat)"]
    START --> RB{"Any of: faint/loss of consciousness, dizziness/light-headedness, confusion,<br/>chest pain, BP ≥ 180/110 or &lt; 90/60, pulse irregular / &gt; 150 / &lt; 50,<br/>fingerprick glucose &lt; 3 (&lt; 4 if diabetes), calf/thigh pain and/or swelling, Hb &lt; 8,<br/>difficulty breathing / RR ≥ 30 / SpO₂ &lt; 94%,<br/>orthopnoea + leg swelling (heart failure likely),<br/>new sudden asymmetric weakness/numbness, difficulty speaking, visual disturbance (consider stroke/TIA)"}
    RB -- Yes --> URGENT["Manage and refer urgently<br/>(ABC, oxygen, ECG, discuss with specialist)"]
    RB -- No --> APPROACH["Not needing urgent attention:<br/>heart disease / history of fainting / family history of sudden death → cardiology appointment same week.<br/>Do ECG if available."]
    APPROACH --> ECG{"ECG result"}
    ECG -- "ECG unavailable / PVCs / sinus tachycardia / sinus rhythm" --> CHECK["Check for fever, dehydration, anaemia, pregnancy and medication side effects"]
    ECG -- "Atrial fibrillation" --> AF["Discuss blood thinners and further management with specialist"]
    ECG -- "Other arrhythmia or abnormality" --> CARD["Arrange cardiology appointment same week if possible"]
    CHECK --> FEV["Temperature ≥ 38 °C → assess and manage fever 38"]
    CHECK --> DEH["Thirst, dry mouth, poor skin turgor or decreased urine output → dehydration likely"]
    CHECK --> ANA["Pallor → fingerprick Hb &lt; 12 (woman) / &lt; 13 (man) → anaemia likely 44"]
    CHECK --> PREG["Woman of child-bearing potential → urine pregnancy test; pregnant → 175"]
    CHECK --> MED["Review medication for QT prolongation; consider switch/stop"]
    FEV & DEH & ANA & PREG & MED --> NONE["If none of the above: consider thyroid or electrolyte abnormalities<br/>(TSH, potassium, magnesium). If ECG unavailable: refer same day."]
    NONE --> TRIG["Identify triggers (smoking, alcohol, caffeine, stimulants).<br/>Anxiety only once all other causes are excluded 98"]
    TRIG --> REVIEW["Review in 2 days; if palpitations persist, refer"]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
|---|---|---|
| Presenting complaint | `(clinical_finding Palpitations)` as the trigger | `Check for urgent palpitations conditions`, `Check for causes of palpitations` |
| Red box (any of) | `(and Palpitations <bullet>)`. Asked: loss of consciousness, confusion, pulse irregular, leg pain, leg swelling, orthopnoea. Already recorded: dizziness, dyspnoea (common symptoms), chest pain (warning sign), known diabetes, vitals | `Check for urgent palpitations conditions`; `Urgent: palpitations with <bullet>` |
| Calf or thigh pain and/or swelling | Leg pain or swelling opens calf pain, thigh pain, swollen calf, thigh swelling | `Check calf and thigh in palpitations with leg pain or swelling`; one Urgent rule per site |
| Orthopnoea → heart failure possible | `Orthopnea`, asked here | page 23: `Diagnose possible heart failure from breathlessness lying flat` |
| Orthopnoea + leg swelling → heart failure likely | Page 23's `Check for heart failure` asks leg swelling; Orthopnea **and** Leg swelling symptom | page 23: `Diagnose probable heart failure from breathlessness lying flat and leg swelling`; here `Urgent: palpitations with heart failure` |
| New sudden asymmetric weakness/numbness, difficulty speaking, visual disturbance → consider stroke/TIA | The Focal neurology warning sign (`Cerebrovascular accident`), recorded at triage and already Very urgent | — (warning sign) |
| Hb < 8 | Not representable (no Hb unit/observable) | — |
| ECG branches (PVCs, sinus tachycardia, sinus rhythm, AF, other arrhythmia) | Not representable (no ECG result in the language) | — |
| Temperature ≥ 38 °C → fever 38 | Cross-reference to the fever page; temperature is a routine vital | — (used as an exclusion in the thyroid/electrolyte rules) |
| Thirst, dry mouth, poor skin turgor or decreased urine output → dehydration likely | `probable` Dehydration: Palpitations **and** any of the four | `Diagnose probable dehydration from palpitations` |
| Pallor → Hb → anaemia likely | Not representable (needs fingerprick Hb) | — |
| Pregnancy test → 175 | Not representable (urine test result) / cross-reference | — |
| Medication review (QT) | Management | — |
| None of the above → consider thyroid or electrolyte abnormalities | `possible` Disorder of thyroid gland and `possible` Electrolyte imbalance: Palpitations **and** temperature < 38 °C **and** (no) each dehydration sign | `Diagnose possible thyroid disorder from palpitations`, `Diagnose possible electrolyte imbalance from palpitations` |
| Anxiety only once all other causes excluded | Not encoded (exclusion of ECG, Hb, pregnancy and medication causes is not representable) | — |

## Notes

- The ECG, Hb, pregnancy-test and medication-review steps cannot be expressed, so the
  thyroid/electrolyte "none of the above" exclusion only covers fever and the dehydration signs.
- Cardiology/referral steps, oxygen and ECG instructions are management and are not modelled.
