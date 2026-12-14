# Page 28 – Anaphylaxis (APC 2026): flowchart

Source: `inputs/2026/p28.png` and `p28-box1.png` (red box). The 2026 red-box algorithm is the same
shape as APC 2023 page 20.

```mermaid
flowchart TD
    H["Give urgent attention to the patient with possible anaphylaxis"]
    H --> Q1["In the few hours before symptoms started, was patient exposed to any<br/>medication, food¹ or insect bite/sting which has caused anaphylaxis before?"]
    Q1 -- Yes --> TREAT1["Treat as anaphylaxis"]
    Q1 -- No --> Q2["In the few hours before symptoms started, was patient exposed to any<br/>medication, food¹ or insect bite/sting?"]
    Q2 -- Yes --> Q3["Is there sudden onset of ≥ 2 of:<br/>1) Generalised itch/rash or face/tongue swelling<br/>2) Difficulty breathing<br/>3) BP &lt; 90/60 or dizziness/collapse<br/>4) Abdominal pain or vomiting"]
    Q2 -- No --> Q4["Is there sudden onset generalised itch/rash or face/tongue swelling <i>and</i><br/>any of: difficulty breathing, BP &lt; 90/60 or dizziness/collapse?"]
    Q3 -- Yes --> TREAT2["Treat as anaphylaxis"]
    Q3 -- No --> UNLIKELY["Anaphylaxis unlikely. Treat symptoms as on symptom pages. If unsure, discuss."]
    Q4 -- No --> UNLIKELY
    Q4 -- Yes --> TREAT3["Treat as anaphylaxis"]
    TREAT1 --> M["Manage anaphylaxis and refer urgently (management, not encoded)"]
    TREAT2 --> M
    TREAT3 --> M
```

¹ Common foods causing anaphylaxis include peanuts, tree nuts, egg, milk and fish.

Lower half of the page (not a flowchart, but it has "likely" logic), for the patient with
previous anaphylaxis, at first visit, row "Other allergy":

```mermaid
flowchart TD
    P["Patient with previous anaphylaxis (first visit)"] --> A1["Recurrent cough, wheeze, tight chest or difficulty breathing → exclude asthma 138"]
    P --> A2["Patches of dry, scaly, itchy skin on wrists, ankles, inside elbows or behind knees → eczema likely 84"]
    P --> A3["Itchy, red, raised wheals that appear suddenly (usually gone within 24 h) → urticaria likely 84"]
    P --> A4["Recurrent sneezing or itchy/runny/blocked nose most days for &gt; 4 weeks → allergic rhinitis likely 51"]
    P --> A5["Both eyes watery and itchy → allergic conjunctivitis likely 48"]
```

How the "Other allergy" row is asked (2026-12-13): one key finding per bullet first, then the
rest of a bullet only when its key finding is present.

```mermaid
flowchart TD
    P["History of anaphylaxis"] --> G["Ask: recurrent cough / wheeze / tight chest / difficulty breathing,<br/>itchy skin, recurrent sneezing, itchy nose, blocked nose, itchy eyes"]
    G -- "any recurrent chest symptom" --> AS["Asthma possible"]
    G -- "itchy skin" --> SK["Ask: scaly skin at wrists / ankles / inside elbows / behind knees,<br/>dry skin, sudden wheals"]
    SK -- "scaly patch + dry skin" --> EC["Eczema likely"]
    SK -- "sudden wheals" --> UR["Urticaria likely"]
    G -- "nose symptom (or runny nose, a common symptom) > 4 weeks" --> AR["Allergic rhinitis likely"]
    G -- "itchy eyes" --> EY["Ask: watery eyes"]
    EY -- Yes --> AC["Allergic conjunctivitis likely"]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
|---|---|---|
| Header: possible anaphylaxis (what makes us ask the questions) | Any sudden-onset skin sign alone, or `any2` of insect bite/sting, itch, rash, face/tongue swelling, difficulty breathing, dizziness, collapse, low BP (gold-standard pre-screen) | `Diagnose possible anaphylaxis` → triggers `Check for anaphylaxis` |
| Q1 = Yes | Exposure to a substance **and** a recorded allergy to the same substance (fish, milk, egg, peanut, tree nut, drug), or insect bite/sting **and** allergy to insect venom | `Diagnose probable anaphylaxis`, first seven `or` branches |
| Q1 = No → Q2 = Yes → Q3 = Yes | Any exposure (food, drug, insect bite/sting) **and** `any2` of the four symptom groups; sudden-onset qualifier on the skin group | `Diagnose probable anaphylaxis`, `(and (or exposures) (any2 …))` branch |
| Q2 = No → Q4 = Yes | Sudden-onset skin group **and** any of difficulty breathing, BP < 90/60, dizziness, collapse (no abdominal pain/vomiting, as the page says) | `Diagnose probable anaphylaxis`, last `and` branch |
| Q3 = No / Q4 = No | Anaphylaxis unlikely: no rule fires | (none; routing) |
| Treat as anaphylaxis | `(active_condition Anaphylaxis)` → Urgent | `Urgent: anaphylaxis` |
| Manage anaphylaxis and refer urgently | Management (adrenaline, oxygen, fluids, nebuliser, hydrocortisone, promethazine) | not encoded (no `manage` tasks in this pass) |
| A1 exclude asthma | Previous anaphylaxis **and** any recurrent cough / wheeze / tight chest / difficulty breathing | `Diagnose possible asthma in previous anaphylaxis` |
| A2 eczema likely | Previous anaphylaxis **and** scaly skin at wrist/ankle/cubital fossa/popliteal fossa **and** dry skin **and** itchy skin | `Diagnose probable eczema in previous anaphylaxis` |
| A3 urticaria likely | Previous anaphylaxis **and** sudden-onset wheal **and** itchy skin | `Diagnose probable urticaria in previous anaphylaxis` |
| A4 allergic rhinitis likely | Previous anaphylaxis **and** any of recurrent sneezing / itchy nose / nasal discharge / nasal congestion, **and** one of them with onset > 4 weeks ago | `Diagnose probable allergic rhinitis in previous anaphylaxis` |
| A5 allergic conjunctivitis likely | Previous anaphylaxis **and** watery eye **and** itching of both eyes | `Diagnose probable allergic conjunctivitis in previous anaphylaxis` |
| Key finding of each bullet | When history of anaphylaxis is recorded: recurrent cough / wheeze / tight chest / difficulty breathing, itchy skin, recurrent sneezing, itchy nose, blocked nose, itchy eyes (9). Runny nose is a common symptom, already recorded | `Assess the patient with previous anaphylaxis for other allergy` |
| A2/A3 follow-up | Opened by previous anaphylaxis **and** itchy skin: scaly skin at the four sites, dry skin, sudden wheals | `Check itchy skin for eczema or urticaria in previous anaphylaxis` |
| A5 follow-up | Opened by previous anaphylaxis **and** itchy eyes: watery eye | `Check itchy eyes for allergic conjunctivitis in previous anaphylaxis` |

## Notes

- "In the few hours before symptoms started" is not modelled as a time comparison; exposures
  recorded in the current encounter are taken as recent (as in the gold standard).
- BP < 90/60 is read as systolic < 90 **or** diastolic < 60.
- "Generalised" (itch/rash) is not added as a qualifier, following the gold standard.
