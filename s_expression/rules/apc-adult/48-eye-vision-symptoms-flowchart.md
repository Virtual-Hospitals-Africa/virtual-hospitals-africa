# Page 48 – Eye/vision symptoms: flowchart

Source: APC 2026 page 48 (red box, "Manage and refer urgently", and the approach for patients not
needing urgent attention).

Stand-alone red-box signs are asked in the first task. A red-box bullet that needs a key finding
plus more asks only the key finding there; the rest is asked once the key finding is Yes. The
approach section is asked one question at a time, following the arrows.

```mermaid
flowchart TD
  A[Eye or vision symptoms] --> RB["p48 asks: sudden weakness / numbness, difficulty talking,<br/>sudden visual disturbance / eye movement / bulging / drooping,<br/>excessive discharge, swollen eyelid, one painful eye, eye injury,<br/>metallic foreign body, shingles, corneal ulcer, hazy cornea, yellow eyes"]
  RB -- "weakness / numbness / talking / sudden visual disturbance" --> STR["Stroke or TIA likely (→ 152). Urgent"]
  RB -- "excessive discharge" --> GONP["Gonococcal conjunctivitis possible"]
  GONP --> GONQ{"p48 asks: sudden redness? recent STI symptoms?"}
  GONQ -- "both" --> GON["Gonococcal conjunctivitis likely. Urgent"]
  GONQ -- "neither" --> GONX["Gonococcal conjunctivitis improbable"]
  RB -- "swollen eyelid" --> ORBQ{"p48 asks: eyelid red? painful?"}
  ORBQ -- "both" --> ORB["Orbital cellulitis likely. Urgent"]
  RB -- "one painful eye" --> PRQ{"p48 asks: that eye red? watery?"}
  PRQ -- "either" --> PRU["One painful red/watery eye. Urgent"]
  PRQ -- "red" --> GLQ{"p48 asks: blurred vision, haloes, dilated unreactive pupil<br/>(headache / nausea / vomiting already recorded)"}
  GLQ -- "all, + headache/nausea/vomiting" --> GL["Acute glaucoma likely. Urgent"]
  RB -- "eye injury" --> INJ{"p48 asks: penetrating wound, penetrating foreign body,<br/>eyelid laceration?"}
  INJ -- "any" --> INJU[Urgent]
  RB -- "shingles" --> HZ{"p48 asks: involving eye? nose?"}
  HZ -- "either" --> HZU[Urgent]
  RB -- "yellow eyes" --> JAU["Jaundice likely (→ 94). Urgent"]
  A --> BP{"BP ≥ 140/90? (vital)"}
  BP -- Yes --> PREG{"p48 asks: pregnant? ≤ 1 week postpartum?"}
  PREG -- Yes --> PE["Treat as severe pre-eclampsia (→ 177). Urgent"]
  A --> BP2["BP ≥ 180/110 (vital). Urgent"]
  A --> CW["Chemical burn (warning sign). Urgent"]
  A --> E1["p48 asks: eyes discharging or watery? lump on eyelid?"]
  E1 -- "discharging or watery" --> IT{"p48 asks: prominent itch?"}
  IT -- Yes --> AL{"p48 asks: both eyes? eczema, hayfever, asthma?"}
  AL -- "any" --> ALC[Allergic conjunctivitis likely]
  AL -- "none" --> LOC["Localised cause likely (not modelled)"]
  IT -- No --> DT{"p48 asks: clear discharge? pus? enlarged lymph nodes?<br/>(fever, sore throat already recorded)"}
  DT -- "clear + fever / sore throat / nodes" --> VIR[Viral conjunctivitis likely]
  DT -- "pus" --> BAC[Bacterial conjunctivitis likely]
  E1 -- "lump on eyelid" --> LP{"p48 asks: painful?"}
  LP -- Yes --> STY[Stye likely]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
|---|---|---|
| A | `(or Eye / vision finding, finding_site Structure of eye proper)` | `Check for urgent eye/vision conditions` (16 items), `Check for discharging or watery eyes and eyelid lumps` |
| Stroke or TIA likely | any of Muscle weakness + Sudden onset, Numbness + Sudden onset, Difficulty talking, Visual disturbance + Sudden onset | `Diagnose probable stroke or TIA in a patient with eye/vision symptoms`; `Urgent: eye/vision symptoms with cerebrovascular accident` |
| Gonococcal gate | Discharge from eye + Excessive | `Diagnose possible gonococcal conjunctivitis from excessive eye discharge` |
| Gonococcal follow-up | `(diagnosis Gonococcal conjunctivitis possible)` → Red eye + Sudden onset, STI + Recent, `rules_out_diagnosis` | `Check for gonococcal conjunctivitis`; `Diagnose probable gonococcal conjunctivitis`; `Urgent: … with gonococcal conjunctivitis` |
| Orbital cellulitis | Swelling of eyelid → eyelid erythema, eyelid pain | `Check for orbital cellulitis in swollen eyelid`; `Diagnose probable orbital cellulitis`; `Urgent: … with orbital cellulitis` |
| One painful red/watery eye | Pain in eye + Unilateral → Red eye / Watery eye + Unilateral | `Check for red or watery eye in one painful eye`; `Urgent: … with pain in eye (unilateral) and …` |
| Acute glaucoma | `(and Pain in eye, Red eye)` → blurring, haloes, fixed dilated pupil | `Check for acute glaucoma in painful red eye`; `Diagnose probable acute glaucoma …`; `Urgent: … with acute angle closure` |
| Eye injury | Injury of eye region → penetrating wound, penetrating wound with foreign body, eyelid laceration | `Check for penetrating eye injury or eyelid laceration`; per-injury `Urgent` rules |
| Metallic foreign body | asked in the red-box task | `Urgent: … with metal foreign body in eye region` |
| Shingles | Herpes zoster → Herpes zoster ophthalmicus, Herpes zoster @ Nasal structure | `Check for shingles involving eye or nose`; two `Urgent` rules |
| Pre-eclampsia | BP ≥ 140/90 → Pregnancy, Postpartum state | `Check for pregnancy in eye/vision symptoms with raised blood pressure`; `Urgent: … with pregnancy or onset of postpartum state …` |
| BP ≥ 180/110 and not pregnant | vitals and `(no Pregnancy)` | `Urgent: … ≥ 110 mmHg and no pregnancy` |
| Chemical burn | warning sign | `Urgent: … with chemical burn` |
| Other stand-alone signs | asked in the red-box task | per-sign `Urgent` rules; `Diagnose probable jaundice from yellow eyes` |
| Itch? | Discharge from eye or Watery eye → Itching of eye | `Check for itch in discharging or watery eyes` |
| Allergic conjunctivitis | Itch Yes → both eyes, eczema, hayfever, asthma | `Check for allergic conjunctivitis in itchy discharging or watery eyes`; `Diagnose probable allergic conjunctivitis` |
| Localised cause | Not encoded (no SNOMED concept; see remaining questions) | — |
| Clear or pus? | `(no Itching of eye)` → serous / purulent discharge, enlarged lymph nodes | `Check discharge type in discharging or watery eyes without itch`; viral and bacterial conjunctivitis rules |
| Stye | Lump in eyelid → eyelid pain | `Check for pain in eyelid lump`; `Diagnose probable stye` |
| Superficial foreign body, poor vision | Management / vision testing, not encoded | — |
