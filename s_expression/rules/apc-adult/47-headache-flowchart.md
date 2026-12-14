# Page 47 – Headache: flowchart

Source: APC 2026 page 47 (red box and the "Approach to the patient with headache not needing urgent attention" flowchart).

The red box's stand-alone signs are asked in one task. Bullets that only matter once something
else is known are asked only then, and each flowchart question is its own task, opened by the
answer its arrow leads from (see "Gate, then follow up" in the remaining-questions file).

```mermaid
flowchart TD
    H["Headache (common symptom)"] --> RB["p47 asks: sudden weakness / numbness, difficulty talking, new vision problem, eye pain,<br/>sudden severe headache, worsening headache, wakes patient / morning headache,<br/>stiff neck, purple/red rash, first seizure, recent head injury, unequal pupils"]
    H --> BP{"BP ≥ 140/90?<br/>(vital)"}
    BP -- Yes --> PREG["p47 asks: pregnant? postpartum?"]
    H --> DZ{"Dizziness?<br/>(common symptom)"}
    DZ -- Yes --> DZQ["p47 asks: sudden severe dizziness?"]
    RB -- "worsening" --> FREQ["p47 asks: more frequent?"]
    H --> HIV{"Known HIV?"}
    HIV -- Yes --> ART["p47 asks: persistent headache? on ART?"]
    RB --> URG["Any red-box sign (incl. BP ≥ 180/110, persistent vomiting warning sign,<br/>decreased consciousness on ACVPU): Urgent"]
    PREG --> URG
    DZQ --> URG
    FREQ --> URG
    ART --> URG
    URG --> MEN["Stiff neck, drowsy/confused (ACVPU V or C) or purple/red rash:<br/>meningitis likely"]
    URG --> STR["Sudden weakness/numbness, difficulty talking: consider stroke or TIA"]
    H --> MAL["Fever/malaria area: malaria → p39 (its malaria-area question opens on headache)"]
    H --> Q1["p47 asks Q1: body pain? recent common cold?<br/>(fever from common symptom / vitals)"]
    Q1 -- "recent cold" --> Q2["p47 asks Q2: thick nasal / postnasal discharge,<br/>forehead / cheek tenderness?"]
    Q2 -- "any" --> SIN["Sinusitis likely"]
    Q1 -- "fever + body pain, no recent cold" --> TICK["p47 asks: tick bite?"]
    Q2 -- "none" --> TICK
    TICK -- Yes --> TBF["Tick bite fever likely"]
    TICK -- No --> AVI["Acute viral infection (possible)"]
    Q1 -- "no recent cold, and no body pain or T &lt; 38" --> Q3["p47 asks Q3: recurrent throbbing headache,<br/>light / noise sensitivity? (nausea is a common symptom)"]
    Q3 -- "throbbing + any" --> MIG["Migraine likely"]
    Q3 -- "not throbbing, or no light/noise sensitivity" --> TYPE["p47 asks type and site of pain"]
    TYPE --> TEN["Tightness around head or generalised pain: tension headache likely"]
    TYPE --> NECK["Constant aching pain, tender neck muscles: muscular neck pain likely"]
    TYPE --> GCA["Pain over temples (age &gt; 50 not modelled): giant cell arteritis likely"]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
|---|---|---|
| Red box, stand-alone signs | Headache trigger, 14 items | `Check for urgent headache conditions`, `Urgent: headache with <bullet>` |
| Pregnant/postpartum + BP ≥ 140/90 | `(and Headache (or SBP ≥ 140, DBP ≥ 90))` trigger → Pregnancy, Postpartum state | `Check for pregnancy in headache with raised blood pressure`; `Urgent: headache with pregnancy or onset of postpartum state …` |
| BP ≥ 180/110 | vitals only | `Urgent: headache with systolic / diastolic blood pressure …` |
| Sudden severe dizziness | `(and Headache Dizziness)` trigger → Dizziness + Sudden onset + Severe | `Check for sudden severe dizziness in headache`; `Urgent: headache with dizziness (sudden onset, severe)` |
| Worse and more frequent | Headache + Worsening (red-box task) → Frequent headache | `Check for more frequent headache in worsening headache`; `Urgent: headache with headache (worsening) and frequent headache` |
| Persistent headache since ART | `(and Headache (active HIV infection))` trigger → Chronic persistent headache, HAART | `Check for persistent headache since starting ART`; `Urgent: headache with headache (chronic persistent) and procedure …` |
| Meningitis likely | Headache and any of Stiff neck, Impairment of mental alertness, Clouded consciousness, Purpuric rash | `Diagnose probable meningitis in headache` → `Urgent: headache with meningitis` |
| Consider stroke or TIA | Headache and Muscle weakness + Sudden onset, Numbness + Sudden onset, or Difficulty talking | `Diagnose possible stroke in headache`, `Diagnose possible TIA in headache`, three `Urgent` rules |
| Decreased consciousness | ACVPU V, C, P or U | `Urgent: headache with decreased consciousness` |
| Persistent nausea/vomiting | Persistent vomiting warning sign | `Urgent: headache with persistent vomiting` |
| Malaria likely (red box and Q2 = No) | page 39 | page 39's `Check for exposure to a malaria area` (opens on Headache) |
| Q1 | Headache trigger → Generalized aches and pains, Common cold + Recent | `Check for body pain or recent common cold in headache` |
| Q1 = Yes → Q2 | `(and Headache Recent common cold)` trigger → thick nasal / postnasal discharge, forehead / cheek tenderness | `Check for sinusitis in headache after a recent common cold`; `Diagnose probable sinusitis in headache` |
| Q2 = No → tick bite | trigger: (fever and body pain and no recent cold) or (recent cold and No to all four sinusitis features) | `Check for tick bite in headache with fever or recent cold`; `Diagnose probable tick bite fever in headache` |
| Q2 = No → none of above | Q1 Yes, sinusitis branch No, no tick bite | `Diagnose possible acute viral infection in headache` |
| Q1 = No → Q3 | `(and Headache (no Recent cold) (or (no body pain) (T < 38)))` trigger | `Check for migraine in headache without fever or recent cold`; `Diagnose probable migraine in headache` |
| Q3 = No → type and site | Q1 No and (no recurrent throbbing headache, or No to both photophobia and phonophobia) | `Check type and site of pain in headache`; tension headache, muscular neck pain and giant cell arteritis rules |

## Notes

- The "likely" rules after Q3 don't require the earlier Nos: they fire on their own findings, which
  are only asked on the No branches, so in practice they follow the arrows.
- "Check BP. If ≥ 140/90 → 148" is a cross-reference; BP is a routine vital.
- The analgesia-overuse note and all management are not encoded.
