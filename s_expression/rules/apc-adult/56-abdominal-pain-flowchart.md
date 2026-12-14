# Page 56 – Abdominal pain: flowchart

Source: APC 2026 page 56 (`static/medical-resources/pack-2026/adult/pages/56.png`): red box and the
"Approach to the patient with abdominal pain not needing urgent attention" algorithm below it.

Page 56 asks the red box's stand-alone signs and only the key finding for each red-box diagnosis.
A Yes to a key finding opens its own follow-up (`check_for` task opened by the finding or by
`(diagnosis X possible)`). The non-urgent approach asks one key finding per branch, and a Yes opens
that branch's questions.

```mermaid
flowchart TD
    START["Abdominal pain (warning sign)"] --> G1["Urgent questions (history):<br/>pregnancy, recent delivery/miscarriage/TOP, unable to pass urine,<br/>RLQ pain, severe RUQ pain, sudden onset"]
    START --> G2["Urgent questions (examination):<br/>jaundice, abdominal mass, pelvic mass, guarding, rigidity"]
    START -. "already recorded" .-> FREE["Chest pain (warning sign), glucose ≥ 11.1 (vital)"]
    G1 -- "Pregnant" --> PVB{"Vaginal bleeding?"}
    G2 -- "Abdominal mass" --> PUL{"Pulsatile?"}
    PUL -- Yes --> AAA["Abdominal aortic aneurysm likely. Urgent"]
    G1 -- "RLQ pain" --> APP{"Nausea/vomiting/fever<br/>(already recorded)?"}
    APP -- Yes --> APPL["Appendicitis likely. Urgent"]
    G2 -- "Guarding/rigidity" --> PER["Peritonitis likely. Urgent"]
    PER -- "and T ≥ 38" --> VD{"Abnormal vaginal discharge?"}
    VD -- Yes --> INF["Infection likely"]
    G1 -- "Severe RUQ pain" --> CHP["Cholecystitis possible"]
    CHP --> CHQ{"Loss of appetite (nausea, fever already recorded)?"}
    CHQ -- "any" --> CHL["Cholecystitis likely. Urgent"]
    CHQ -- "none" --> CHX["Cholecystitis improbable"]
    G1 -- "Sudden onset" --> SUD{"Sudden severe upper abdominal pain?"}
    SUD -- Yes --> PAP["Pancreatitis possible"]
    PAP --> PAQ{"Spreading to back? (N/V already recorded)"}
    PAQ -- "Yes, with N/V" --> PAL["Pancreatitis likely. Urgent"]
    PAQ -- No --> PAX["Pancreatitis improbable"]
    G1 -- "Sudden onset" --> ANQ{"Sudden itch/rash, face/tongue swelling, collapse,<br/>exposure to medication/food, insect sting<br/>(difficulty breathing, dizziness, BP, insect bite already recorded)"}
    ANQ -- "any" --> ANA["Anaphylaxis possible → p28"]
    START -- "Constipation recorded" --> P60["p60 asks no stools or flatus for 24 h; Urgent there"]

    START --> NU["Non-urgent questions: cramping pain, lower abdominal pain,<br/>epigastric pain, recurrent pain/discomfort"]
    NU -- "Cramping pain" --> GEQ{"Loss of appetite, body pain<br/>(vomiting, diarrhoea, fever already recorded)?"}
    GEQ -- "any" --> GE["Gastroenteritis likely → 57"]
    NU -- "Lower abdominal pain" --> LAQ{"Crampy pain only during periods?<br/>Abnormal discharge? Pain on moving cervix?"}
    LAQ -- "During periods" --> DYS["Dysmenorrhoea likely → 72"]
    LAQ -- "Discharge or cervix pain" --> LAP["Treat for LAP syndrome → 64"]
    NU -- "Epigastric pain (also from p57)" --> DQ{"Worse with eating, hunger or lying down/bending?"}
    DQ -- Yes --> DYSP["Dyspepsia likely"]
    DYSP --> GORD["Measure BMI, waist: BMI ≥ 25 and waist ≥ 80 cm → GORD likely"]
    NU -- "Recurrent pain/discomfort" --> IBQ{"≥ 2 of: distension, change in stool<br/>frequency/appearance, mucus"}
    IBQ -- Yes --> IBS["IBS likely"]
```

## Decision nodes → rules

| Node                                                  | Modelled as                                                                                                                                       | Rule                                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Red box questions (history)                           | `(clinical_finding Abdominal pain)` (warning sign) → 8 items                                                                                      | `Check for urgent abdominal pain conditions`                                                                    |
| Red box questions (examination)                       | `(clinical_finding Abdominal pain)` → 5 items                                                                                                     | `Examine the abdomen for urgent abdominal pain conditions`                                                      |
| Pregnant with vaginal bleeding                        | `(and Abdominal pain Pregnancy)` → `Bleeding from vagina`                                                                                        | `Check for vaginal bleeding in pregnancy with abdominal pain`; `Urgent: abdominal pain with pregnancy and …`    |
| Recent delivery/miscarriage/TOP, urine, jaundice, mass | Stand-alone signs                                                                                                                                 | `Urgent: abdominal pain with <sign>`                                                                            |
| Chest pain, glucose ≥ 11.1                            | Warning sign; vital                                                                                                                               | `Urgent: abdominal pain with chest pain`, `… blood glucose status ≥ 11.1 mmol/L`                                |
| Pulsatile abdominal mass                              | `(and Abdominal pain Abdominal mass)` → `Pulsatile mass of abdomen`                                                                               | `Check for pulsatile abdominal mass`; `Diagnose probable abdominal aortic aneurysm …`; Urgent on the condition   |
| RLQ pain + N/V/fever                                  | `Right lower quadrant pain` and (`Nausea`, `Finding of vomiting` or `(active Fever)`)                                                             | `Diagnose probable appendicitis from abdominal pain`; `Urgent: abdominal pain with appendicitis`                |
| Guarding or rigidity                                  | `Abdominal guarding` or `Abdominal rigidity`                                                                                                      | `Diagnose probable peritonitis from abdominal pain`; `Urgent: abdominal pain with peritonitis`                  |
| Guarding/rigidity + T ≥ 38 + discharge                | Trigger `(and (or guarding rigidity) T ≥ 38)` → `Vaginal discharge problem`                                                                       | `Check for abnormal vaginal discharge in guarding with fever`; `Diagnose probable infection …`                  |
| Severe RUQ pain                                       | `Right upper quadrant pain` + Severe                                                                                                              | `Diagnose possible cholecystitis from severe right upper abdominal pain`                                        |
| Cholecystitis follow-up                               | `(diagnosis Cholecystitis possible)` → `Loss of appetite`, `rules_out_diagnosis`                                                                  | `Check for cholecystitis`                                                                                       |
| Cholecystitis likely                                  | severe RUQ pain and (`Nausea`, fever or `Loss of appetite`)                                                                                       | `Diagnose probable cholecystitis from abdominal pain`; `Urgent: abdominal pain with cholecystitis`              |
| Sudden pain → sudden severe upper pain                | `Abdominal pain` + Sudden onset → `Upper abdominal pain` + Sudden onset + Severe                                                                  | `Check for sudden severe upper abdominal pain`; `Diagnose possible pancreatitis …`                              |
| Pancreatitis follow-up                                | `(diagnosis Pancreatitis possible)` → 3 radiation-to-back concepts, `rules_out_diagnosis`                                                         | `Check for pancreatitis`                                                                                        |
| Pancreatitis likely                                   | sudden severe upper pain, radiating to back, and nausea or vomiting                                                                               | `Diagnose probable pancreatitis from abdominal pain`; `Urgent: abdominal pain with pancreatitis`                |
| Sudden pain + anaphylaxis features                    | `Abdominal pain` + Sudden onset → 8 features; rule also reads difficulty breathing, dizziness, BP, insect bite                                    | `Check for anaphylaxis features in sudden abdominal pain`; `Diagnose possible anaphylaxis …`; page 28 from there |
| No stools or flatus for 24 h                          | Not asked here: page 60 asks once `Constipation` (common symptom) is recorded                                                                    | page 60: `Urgent: constipation with no stools or flatus for 24 hours`                                           |
| Non-urgent questions                                  | `(clinical_finding Abdominal pain)` → 5 key findings                                                                                              | `Check for causes of abdominal pain not needing urgent attention`                                               |
| Gastroenteritis likely                                | `Abdominal colic` → loss of appetite, body pain; rule: colic and any of vomiting, diarrhoea, loss of appetite, body pain, fever                   | `Check for gastroenteritis in cramping abdominal pain`; `Diagnose probable gastroenteritis from abdominal pain` |
| Lower abdominal pain (woman) branch                   | `Lower abdominal pain` → menstrual cramps, vaginal discharge, pain on moving cervix                                                               | `Check for dysmenorrhoea and LAP syndrome in lower abdominal pain`                                              |
| Dysmenorrhoea likely                                  | `Abdominal colic` at lower abdomen, `During menstruation`                                                                                         | `Diagnose probable dysmenorrhoea from abdominal pain`                                                           |
| Treat for LAP syndrome 64                             | `Lower abdominal pain` and (`Vaginal discharge problem` or `Pain on movement of cervix`)                                                          | `Diagnose probable LAP syndrome from lower abdominal pain` (`Female pelvic inflammatory disease`)               |
| Q2 = Yes: dyspepsia likely                            | `Epigastric pain` → postprandial, hunger pain, positional; rule as before                                                                         | `Check for dyspepsia in epigastric pain`; `Diagnose probable dyspepsia from abdominal pain`                     |
| GORD likely                                           | dyspepsia evidence and BMI ≥ 25 and waist ≥ 80 cm                                                                                                 | `Measure waist circumference and BMI for dyspepsia`; `Diagnose probable GORD …`                                 |
| IBS likely                                            | recurrent pain/discomfort → 4 features; `any2`                                                                                                    | `Check for irritable bowel syndrome in recurrent abdominal pain`; `Diagnose probable irritable bowel syndrome …` |
| Urinary, ART, weight loss, constipated, diarrhoea     | Cross-references to other pages                                                                                                                   | – (constipation and diarrhoea are common symptoms, so pages 60 and 58 open on their own)                        |

## Notes

- "Is patient a woman?" and the sex-specific waist cut-offs cannot be expressed (no sex predicate),
  so the lower-abdominal-pain questions are asked of men too.
- The Yes/No routing between the non-urgent branches is not enforced; each branch opens on its own
  key finding.
