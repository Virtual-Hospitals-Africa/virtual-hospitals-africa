# Page 36 – Abnormal thoughts or behaviour: flowchart

Source: `inputs/2026/p36.png` (one red box, with seven "look for" boxes each joined to a "likely" box).

```mermaid
flowchart TD
    C["Patient with abnormal thoughts or behaviour"]
    C --> RB{"Sudden onset or recent onset?"}
    RB -- Yes --> URG["Give urgent attention"]
    RB -- No --> NU["Approach: not needing urgent attention"]
    URG --> MU["Manage urgently (seizure 20, aggressive 35, head injury 30,<br/>suicidal 34, oxygen, glucose 19, fluids, involuntary admission 158, crypto LP)"]
    MU --> ST{"New sudden asymmetric weakness/numbness of face/arm/leg,<br/>difficulty speaking or visual disturbance?"}
    ST -- Yes --> STR["Consider stroke or TIA 152"]
    MU --> LF["Look for delirium, mania, psychosis, intoxication, withdrawal or poisoning"]
    LF --> B1["Varying levels of consciousness over hours/days<br/>and temperature ≥ 38°C"] --> D1["Delirium likely"]
    LF --> B2["Abnormally happy, energetic, talkative, irritable or reckless"] --> D2["Mania likely"]
    LF --> B3["Lack of insight with ≥ 1 of: hallucinations, delusions,<br/>disorganised speech or behaviour"] --> D3["Psychosis likely"]
    LF --> B4["Dilated pupils, restlessness, paranoia, nausea,<br/>sweating, pulse ≥ 100, BP ≥ 140/90"] --> D4["Stimulant drug intoxication likely"]
    LF --> B5["Smells of alcohol, slurred speech, incoordination, unsteady gait"] --> D5["Alcohol intoxication likely"]
    LF --> B6["Known alcohol/drug user who has stopped/reduced intake with tremor,<br/>sweating, nausea, severe restlessness/agitation or hallucinations"] --> D6["Alcohol/drug withdrawal likely"]
    LF --> B7["Exposure via ingestion/inhalation/absorption of<br/>medication/unknown substance"] --> D7["Poisoning likely"]
    LF --> REF["Refer urgently unless (known schizophrenia, hypoglycaemia on insulin, known alcohol use)"]
    NU --> DM{"For at least 6 months ≥ 1 of: memory problems, disorientation,<br/>language difficulty, less able to cope with daily activities and work/social function?"}
    DM -- Yes --> DEM["Consider dementia 166"]
```

## Decision nodes → rules

The onset question comes first. A Yes (any of the four sudden/recent forms) opens the "Manage
urgently" lists; a No to all four opens the dementia list. Psychosis and withdrawal are gated on
their key finding, which makes them `possible` and opens their follow-up (`rules_out_diagnosis`).

| Node | Modelled as | Rule |
|---|---|---|
| Complaint | Abnormal behavior **or** Disturbance in thinking | trigger of `Check onset of abnormal thoughts or behaviour`; first conjunct of every rule below |
| RB = Yes | complaint with Sudden onset **or** Recent qualifier | `Urgent: abnormal thoughts or behaviour of sudden or recent onset`; opens the four lists below |
| ST = Yes | `Muscle weakness` / `Numbness` + Sudden onset + Asymmetry, or sudden difficulty talking / visual disturbance (asked in `Check for stroke, delirium or poisoning …`) | `Diagnose possible stroke in abnormal thoughts or behaviour`, `Diagnose possible TIA in abnormal thoughts or behaviour` |
| B1 → D1 | Fluctuation of level of consciousness (same list) **and** temperature ≥ 38 °C | `Diagnose probable delirium in abnormal thoughts or behaviour` |
| B2 → D2 | any of Elevated mood, Increased energy, Pressure of speech, Feeling irritable (reckless: no concept), asked in `Check for mania or psychosis …` | `Diagnose probable mania in abnormal thoughts or behaviour` |
| B3 gate | Lack of insight (same list) | `Diagnose possible psychosis from lack of insight` → `Check for psychosis` (gated) |
| B3 → D3 | Lack of insight **and** any of Hallucinations, Delusion, Incoherent speech | `Diagnose probable psychosis in abnormal thoughts or behaviour` |
| B4 → D4 | any of dilated pupil, restlessness, paranoid ideation, sweating (asked in `Check for intoxication …`), nausea (common symptom), pulse ≥ 100, systolic ≥ 140, diastolic ≥ 90 | `Diagnose probable stimulant drug intoxication in abnormal thoughts or behaviour` |
| B5 → D5 | any of smell of alcohol on breath, slurred speech, incoordination, unsteady when walking (same list) | `Diagnose probable alcohol intoxication in abnormal thoughts or behaviour` |
| B6 gate | stopped drinking / decreased alcohol consumption / abstinent from drug misuse (asked in `Check for stopped or reduced alcohol/drug use …`) | `Diagnose possible alcohol/drug withdrawal from stopped or reduced intake` → `Check for alcohol/drug withdrawal` (gated) |
| B6 → D6 | the gate **and** any of tremor, sweating, nausea, severe restlessness, severe agitation, hallucinations | `Diagnose probable alcohol/drug withdrawal in abnormal thoughts or behaviour` |
| B7 → D7 | exposure to Drug or medicament **or** to Substance (unknown), asked with stroke and delirium | `Diagnose probable poisoning in abnormal thoughts or behaviour` |
| RB = No → DM asked | complaint and a No to all four sudden/recent forms | `Check for dementia in abnormal thoughts or behaviour not needing urgent attention` |
| DM = Yes | any of memory impairment, disorientated, language difficulty, difficulty coping, with onset ≥ 6 months ago | `Diagnose possible dementia in abnormal thoughts or behaviour` |
| Manage urgently / Refer urgently unless | management and cross-references only | not encoded (`management_step` / `cross_reference_only`) |
