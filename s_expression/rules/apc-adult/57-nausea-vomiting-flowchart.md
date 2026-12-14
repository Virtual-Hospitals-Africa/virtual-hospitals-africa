# Page 57 – Nausea/vomiting: flowchart

Source: APC 2026 page 57 (`static/medical-resources/pack-2026/adult/pages/57.png`). The red box is a
list (any one item makes the patient urgent); the lower half is a two-question algorithm for the
patient not needing urgent attention.

Page 57 asks only the red-box signs it owns. Signs already recorded (headache, chest pain, vitals,
consciousness) are read, not asked, and red-box bullets owned by another page are handed off.

```mermaid
flowchart TD
    START["Nausea or vomiting (common symptoms)"] --> G["Urgent questions: stiff neck, purpuric rash, shock,<br/>vomiting blood, jaundice, rapid deep breathing,<br/>sudden nausea, sudden vomiting"]
    START -. "already recorded" .-> FREE["Headache, chest pain, SBP, drowsy/confused<br/>(consciousness assessment)"]
    FREE --> URG["Urgent"]
    G -- "Stiff neck, purpuric rash, drowsy/confused" --> MEN["Meningitis likely. Urgent"]
    G -- "Shock, vomiting blood, jaundice, rapid deep breathing" --> URG
    G -- "Sudden nausea/vomiting" --> ANQ{"Sudden itch/rash, face/tongue swelling, wheeze,<br/>collapse, exposure to medication/food, insect sting<br/>(difficulty breathing, dizziness, BP, insect bite already recorded)"}
    ANQ -- "any" --> ANA["Anaphylaxis possible → p28"]
    START -- "Diarrhoea recorded" --> P58["p58 asks watery diarrhoea and cholera outbreak area → cholera likely → p59"]
    START -- "Abdominal pain recorded" --> P56["p56 asks guarding/rigidity, RLQ pain, sudden severe upper pain<br/>→ peritonitis / appendicitis / pancreatitis likely. Urgent"]
    START -- "Constipation recorded" --> P60["p60 asks no stools or flatus; Urgent with abdominal pain/distension"]

    START --> NU["Non-urgent questions: thirst, dry mouth, poor skin turgor,<br/>cramping pain, loss of appetite, body pain, epigastric pain"]
    NU -- "Thirst, dry mouth or poor turgor" --> DEH["Dehydration likely"]
    START --> PREG["Exclude pregnancy → pregnancy possible"]
    NU --> Q1{"Vomiting with cramping pain, diarrhoea, loss of appetite,<br/>body pain or fever?"}
    Q1 -- Yes --> GE["Gastroenteritis likely"]
    NU -- "Epigastric pain" --> Q2["p56: worse with eating, hunger or lying down/bending?<br/>→ dyspepsia likely → BMI/waist → GORD likely"]
    Q2 -. No .-> OTHER["Stress/anxiety ↻98; palliative care ↻191; discuss/refer (not modelled)"]
```

## Red box items → rules

| Red box item                                                           | Modelled as                                                                                                         | Rule                                                                                           |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Headache ↗47                                                           | `Headache` (common symptom), not asked                                                                              | `Urgent: nausea/vomiting with headache`                                                        |
| Chest pain ↗24                                                         | `Chest pain` (warning sign), not asked                                                                              | `Urgent: nausea/vomiting with chest pain`                                                      |
| Watery diarrhoea + cholera outbreak area: cholera likely ↗59           | Handed off: `Diarrhea` is a common symptom; page 58 asks and diagnoses                                              | page 58: `Diagnose probable cholera in diarrhoea`, `Urgent: diarrhoea with … cholera`          |
| Neck stiffness, drowsy/confused or purple/red rash: meningitis likely  | `Stiff neck`, `Purpuric rash` asked; drowsy/confused from the consciousness assessment                              | `Diagnose probable meningitis in nausea/vomiting`; `Urgent: nausea/vomiting with meningitis`   |
| Guarding or rigidity: peritonitis likely                               | Handed off to page 56 (abdominal pain is a warning sign)                                                            | page 56: `Diagnose probable peritonitis from abdominal pain` and its Urgent rule               |
| Pain in right lower abdomen: appendicitis likely                       | Handed off to page 56                                                                                               | page 56: `Diagnose probable appendicitis from abdominal pain` and its Urgent rule              |
| Sudden severe upper abdominal pain spreading to back: pancreatitis     | Handed off to page 56 (sudden onset → severe upper pain → pancreatitis possible → spreading to back)               | page 56: `Diagnose probable pancreatitis from abdominal pain` and its Urgent rule              |
| Shock/SBP < 80                                                         | `Shock` asked; SBP from vitals                                                                                      | `Urgent: nausea/vomiting with shock`, `… systolic blood pressure < 80 mmHg`                    |
| Vomiting blood                                                         | `Hematemesis`                                                                                                       | `Urgent: nausea/vomiting with hematemesis`                                                     |
| Jaundice                                                               | `Jaundice`                                                                                                          | `Urgent: nausea/vomiting with jaundice`                                                        |
| Abdominal pain/distension and no stools or flatus/wind                 | Handed off to page 60 (constipation is a common symptom)                                                            | page 60: `Urgent: constipation with no stools or flatus for 24 hours`                          |
| Drowsy/confused                                                        | Consciousness assessment: reacts to voice, confused, reacts to pain, unresponsive                                   | `Urgent: nausea/vomiting with drowsy or confused`                                              |
| Rapid deep breathing                                                   | `Kussmaul's respiration`                                                                                            | `Urgent: nausea/vomiting with kussmaul's respiration`                                          |
| Sudden N/V and any of …: check for anaphylaxis ↻28                     | Sudden nausea or vomiting opens 9 features; rule also reads difficulty breathing, dizziness, BP, insect bite        | `Check for anaphylaxis features in sudden nausea/vomiting`; `Diagnose possible anaphylaxis in nausea/vomiting`; page 28 from there |

## Decision nodes (lower half) → rules

| Node                                                       | Modelled as                                                                                     | Rule                                                                           |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Thirst, dry mouth or poor skin turgor → dehydration likely | N/V and any of `Increased thirst`, `Xerostomia`, `Decreased skin turgor`                        | `Diagnose probable dehydration in nausea/vomiting`                             |
| Exclude pregnancy ↻174                                     | N/V                                                                                             | `Diagnose possible pregnancy in nausea/vomiting`                               |
| Q1 = Yes                                                   | `Finding of vomiting` and any of abdominal colic, diarrhoea, loss of appetite, body pain, fever | `Diagnose probable gastroenteritis in nausea/vomiting`                         |
| Q1 = No → Q2 = Yes                                         | `Epigastric pain` asked here; page 56's follow-up asks what makes it worse                      | page 56: `Check for dyspepsia in epigastric pain`, `Diagnose probable dyspepsia from abdominal pain` |
| Dyspepsia + BMI/waist                                      | page 56                                                                                         | page 56: `Measure waist circumference and BMI for dyspepsia`, `Diagnose probable GORD …` |
| Q2 = No                                                    | Stress/anxiety, palliative care, referral                                                       | Not modelled                                                                   |
