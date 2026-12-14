# Page 79 – Neck pain (and arm or hand symptoms): flowchart

Source: `inputs/2026/p79.png`. The page has two sections, each with a red box and an
"approach … not needing urgent attention" part. The neck-pain approach has a Yes/No branch; the
arm/hand approach is a set of parallel presentation → "X likely" columns.

Gate, then follow up: neck stiffness makes meningitis **possible** (its features are a gated
follow-up); a recent neck injury opens the x-ray question; a recent arm injury makes a fracture of
the upper limb **possible** (its features are a gated follow-up); the arm's site (wrist/hand, elbow)
opens that column's question.

## Neck pain

```mermaid
flowchart TD
    NP["Neck pain"] --> G["First task: neck stiffness, 6 neurological limb symptoms, recent neck injury"]
    G -- "neck stiffness" --> MP["Meningitis possible"]
    MP --> MC{"Follow-up: drowsy, confused, purpuric/red rash<br/>(headache, T ≥ 38 already recorded)"}
    MC -- any --> MEN["Meningitis likely. Urgent"]
    MC -- none --> MX["Meningitis improbable"]
    G -- "recent neck injury" --> XQ{"Task: cervical spine x-ray abnormal?"}
    XQ -- "Yes (or neurological symptoms)" --> URG
    G -- "neurological symptoms" --> URG
    G --> RB2{"Red box: neck stiffness + any of T ≥ 38°C / headache /<br/>drowsy-confused / purple-red rash (meningitis likely);<br/>neurological symptoms in arms/legs;<br/>recent injury + x-ray unavailable/abnormal or neurological symptoms"}
    RB2 -- Any --> URG["Urgent; refer urgently"]
    RB2 -- None --> Q["Any of: >50 years, pain progressive or > 6 weeks, oral steroids, HIV,<br/>diabetes, IV drug use, unexplained weight loss/fever or TB,<br/>neck surgery, previous cancer?"]
    Q -- Yes --> XR["Cervical spine x-ray; refer to doctor"]
    Q -- No --> TX["Paracetamol → ibuprofen; physiotherapy; reassess at 5 days / 6 weeks / 3 months"]
```

| Node | Modelled as | Rule |
|---|---|---|
| Neck pain (complaint) | `(clinical_finding Neck pain)` | `Check for urgent neck pain conditions` (trigger) |
| Meningitis gate | Neck pain **and** stiff neck | `Diagnose possible meningitis from neck pain with neck stiffness` |
| Meningitis follow-up | `(diagnosis Meningitis possible)` → drowsy, acute confusion, purpuric rash, erythematous rash; `rules_out_diagnosis` | `Check for meningitis in neck pain` |
| Meningitis likely | Stiff neck **and** any of temperature ≥ 38 °C, headache, drowsy, acute confusion, purpuric rash, erythematous rash | `Diagnose probable meningitis from neck pain page` |
| Recent neck injury → x-ray | Neck pain **and** recent neck injury opens the abnormal x-ray question | `Check cervical spine x-ray after recent neck injury` |
| Red box (any item) | Neck pain **and** any of: probable meningitis; any neurological limb symptom; recent neck injury with an abnormal cervical spine x-ray or a neurological symptom | `Urgent: neck pain with meningitis, neurological symptoms or recent injury: <bullet>` |
| Recent injury + x-ray unavailable/abnormal | Recent neck injury **and** (Plain X-ray of cervical spine abnormal **or** a neurological symptom); "x-ray unavailable" is not representable | same priority rule, injury branch |
| Q (risk factors) → Yes/No | Not modelled: both branches are management (x-ray, referral, analgesia). No diagnosis is named | — |

## Arm or hand symptoms

```mermaid
flowchart TD
    AH["Arm or hand symptoms"] --> J{"Joint warm/tender/swollen or unable to do all actions comfortably?"}
    J -- Yes --> JP["Joint problem likely → 77"]
    AH --> RB1{"Red box: arm pain + chest pain;<br/>recent injury + severe pain/swelling or deformity (fracture likely);<br/>new sudden-onset arm weakness (consider stroke/TIA)"}
    RB1 -- Any --> URG2["Urgent"]
    RB1 -- None --> APP["Approach (not urgent)"]
    APP --> SH["Painful shoulder"] --> RP["Referred pain likely"]
    APP --> WR["Wrist/hand pain: intermittent, worse at night, relieved by shaking"] --> CTS["Carpal tunnel syndrome likely"]
    APP --> EL["Elbow pain with/after flexion/extension"] --> TE["Tennis or golfer's elbow likely"]
    APP --> TH["Thumb pain worse with thumb/wrist movement, or catching/locking of finger"] --> TS["Tenosynovitis likely"]
```

| Node | Modelled as | Rule |
|---|---|---|
| Arm or hand symptoms (complaint) | `(clinical_finding Finding of upper limb)`; upper-limb pain (hand, wrist, elbow, shoulder, thumb), weakness, numbness and swelling are descendants | `Check for urgent arm or hand conditions`, `Check for causes of arm or hand symptoms` (trigger) |
| Arm pain with chest pain | Pain in upper limb **and** chest pain (a warning sign, not asked) | `Urgent: arm or hand symptoms with chest pain, fracture or sudden weakness: <bullet>` |
| Fracture gate | Recent upper-limb injury | `Diagnose possible fracture of upper limb from recent arm injury` |
| Fracture follow-up | `(diagnosis Fracture of upper limb possible)` → severe arm pain, severe arm swelling, upper-limb deformity; `rules_out_diagnosis` | `Check for fracture after recent arm injury` |
| Fracture likely | Recent upper-limb injury **and** (severe arm pain, severe arm swelling or upper-limb deformity) | `Diagnose probable fracture of upper limb from arm or hand symptoms` |
| Site gates | Joint signs, shoulder, wrist, hand and elbow pain asked in `Check for causes of arm or hand symptoms`; wrist/hand pain opens the carpal tunnel and tenosynovitis questions, elbow pain the elbow question | `Check for carpal tunnel syndrome in wrist or hand pain`, `Check for tenosynovitis in hand or wrist pain`, `Check for tennis or golfer's elbow in elbow pain` |
| Consider stroke or TIA | Sudden-onset muscle weakness of upper limb | `Diagnose possible stroke from sudden arm weakness`, `Diagnose possible TIA from sudden arm weakness` |
| Red box (any item) | Complaint **and** any of the three above | `Urgent: arm or hand symptoms with chest pain, fracture or sudden weakness: <bullet>` |
| Joint problem likely | Upper-limb finding **and** any of joint warm, tenderness of joint, joint swelling, or limitation of joint movement | `Diagnose probable joint problem from arm or hand symptoms` |
| Referred pain likely | Pain of shoulder region | `Diagnose probable referred pain from painful shoulder` |
| Carpal tunnel syndrome likely | Wrist or hand pain, qualified intermittent **and** night time | `Diagnose probable carpal tunnel syndrome from wrist or hand pain` |
| Tennis or golfer's elbow likely | Pain provoked by movement at the elbow region | `Diagnose probable elbow tendinopathy from elbow pain on movement` |
| Tenosynovitis likely | Thumb pain with pain on thumb or wrist movement, or catching or locking of a finger joint | `Diagnose probable tenosynovitis from thumb pain or finger locking` |
| "If no better after 6 weeks or worsens, refer" | Management, not modelled | — |
