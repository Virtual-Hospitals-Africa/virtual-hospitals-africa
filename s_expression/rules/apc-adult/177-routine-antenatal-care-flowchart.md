# Page 177 – Routine antenatal care: flowchart

The whole page sits inside the red box. The urgent-attention list feeds one priority rule; the
columns below it are mainly management, except the vaginal-bleeding Yes/No question, which yields
the miscarriage/ectopic diagnoses.

```mermaid
flowchart TD
  P[Pregnant patient] --> RB{Any red-box item?}
  RB -->|Seizures| SZ[Seizures]
  P -->|BP ≥ 140/90| SPEP[Severe pre-eclampsia possible: ask headache, blurred vision, abdominal pain, proteinuria]
  SPEP --> RB
  P -->|T ≥ 38 °C| FEV[Ask severe back/abdominal pain]
  FEV --> RB
  RB -->|BP ≥ 140/90 + persistent headache / blurred vision / abdominal pain| SPE[Treat as severe pre-eclampsia]
  RB -->|BP ≥ 160/110 + ≥ 1+ proteinuria| SPE
  RB -->|BP ≥ 160/110 without proteinuria| SHT[Treat as severe hypertension]
  RB -->|Painful contractions < 37 weeks| PTL[Preterm labour likely]
  RB -->|Sudden gush of clear/pale fluid, no contractions| PROM[PROM likely]
  RB -->|Vaginal bleeding| VB[Vaginal bleeding]
  RB -->|Temp ≥ 38 °C + severe back/abdominal pain; difficulty breathing; swollen painful calf; decreased/no fetal movements; shock/SBP < 80| URG[Urgent]
  SZ --> URG
  SPE --> URG
  SHT --> URG
  PTL --> URG
  PROM --> URG
  VB --> URG
  SZ --> G20{Gestation}
  G20 -->|< 20 weeks| P20[→ page 20]
  G20 -->|20 weeks to 1 week postpartum| ECL[Treat for eclampsia]
  VB --> GA{Early pregnancy < 22 weeks?}
  GA -->|≥ 22 weeks| LATE[Late pregnancy: management only]
  GA -->|< 22 weeks| OS{Cervical os open/dilated or POC in cervical os/vagina?}
  OS -->|No| TC[Threatened or complete miscarriage likely; refer to exclude ectopic pregnancy]
  OS -->|Yes| II[Incomplete or inevitable miscarriage likely]
```

| Node | Rule(s) in `177-routine-antenatal-care.lisp` |
|---|---|
| Pregnant patient → red-box checks | task "Check for urgent routine antenatal care conditions" (8 items; seizure is a warning sign and difficulty breathing the `Dyspnea` common symptom, already recorded) |
| Any red-box item → Urgent | priority "Urgent: pregnant patient with <bullet>" |
| BP ≥ 140/90 (vitals) → severe pre-eclampsia possible | diagnosis "Diagnose possible severe pre-eclampsia from raised BP in antenatal patient" → gated task "Check for severe pre-eclampsia" (headache, blurred vision, abdominal pain, proteinuria; `rules_out_diagnosis`) |
| Treat as severe pre-eclampsia | diagnosis "Diagnose probable severe pre-eclampsia in antenatal patient" (referenced by the priority rule) |
| Temperature ≥ 38 °C (vital) → severe back/abdominal pain? | task "Check for severe back or abdominal pain in pregnant patient with fever" |
| Sudden gush of fluid → contractions? | task "Check for contractions in pregnant patient with sudden gush of fluid" |
| Treat as severe hypertension | inlined in the priority rule (no SNOMED concept) |
| Preterm labour likely | diagnosis "Diagnose probable preterm labour in antenatal patient" (gestation < 37 weeks not representable) |
| PROM likely | diagnosis "Diagnose probable prelabour rupture of membranes in antenatal patient" |
| Treat for eclampsia | not encoded: the 20 weeks to 1 week postpartum window is not representable (see remaining questions) |
| Early pregnancy < 22 weeks? | not representable; the bleeding rules below omit it |
| Os/POC question (open/dilated, POC in os/vagina) | task "Check for miscarriage signs in pregnant patient with vaginal bleeding" |
| No → threatened or complete miscarriage | "Diagnose possible threatened miscarriage in antenatal patient", "Diagnose possible complete miscarriage in antenatal patient" |
| No → refer to exclude ectopic | "Diagnose possible ectopic pregnancy in antenatal patient with vaginal bleeding" |
| Yes → incomplete or inevitable miscarriage | "Diagnose possible incomplete miscarriage in antenatal patient", "Diagnose possible inevitable miscarriage in antenatal patient" |
| < 20 weeks → page 20; late pregnancy branch | cross-reference / management only, not encoded |
