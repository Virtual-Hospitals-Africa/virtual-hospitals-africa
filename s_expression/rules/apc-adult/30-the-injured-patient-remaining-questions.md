# Page 30 – The injured patient: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13): no diagnosis gates, short themed lists instead.** Every
  red-box bullet is a stand-alone urgent sign for its injury group ("Wound and any of …"), so none
  is hidden behind a possible diagnosis (the page names only shock and concussion, and both are
  "likely" from the signs themselves). Instead each injury opens short lists of its own signs:
  - `Traumatic injury` → which injury (wound, fracture, head injury), bruising + blood in urine,
    shock features (8, unchanged).
  - `Wound` → poor perfusion, excessive/pulsatile bleeding, penetrating wound sites (10 → 7).
  - `Fracture of bone` → two lists: circulation and nerves below the fracture (4) and serious
    fracture types (5), down from one list of 17.
  - `Fracture of rib` (a Yes in the fracture-types list) → how many ribs (6). This is the only
    finding-gated follow-up: the rib count is asked only once a rib fracture is recorded.
  - `Injury of head` → three lists: consciousness and neurology (8), skull fracture signs (8),
    other injuries, intoxication and concussion features (4), down from one list of 23.
  - Open items per injury type: wound 10 → 7, fracture 17 → 9 (+ 6 only with a rib fracture),
    head injury 23 → 20 in three lists. The head-injury lists stay long because all 13 bullets in
    its red-box group apply to every head injury; none can be dropped or gated without missing an
    urgent sign.
- **Already recorded, so no longer asked:** `Seizure` and `Fracture, open` (adult warning signs
  "Seizure" and "Compound Fracture"), `Finding of vomiting` (common symptom). Their priority rules
  stay. `Acute confusion` and `Restlessness` are warning signs only for children, so the shock
  questions still ask them.
- **Poor perfusion (cold, pale, numb, no pulse)** is now the one finding `Impairment of peripheral
  tissue perfusion`, which matches the bullet as written and covers "pale" (before: four separate
  items, `Limb ischemia`, `Cold extremity`, `Numbness of limbs`, `Peripheral pulse absent`, and no
  pallor). A `Limb ischemia`, `Cold extremity` or `Peripheral pulse absent` recorded elsewhere no
  longer makes a wound/fracture Urgent here (**less often**), but severe limb ischaemia is an adult
  warning sign (Very urgent) of its own.
- **Drug/alcohol intoxication** is `Intoxication` only: `Alcohol intoxication` is its descendant
  (checked against the database), so a recorded alcohol intoxication still matches. Its separate
  question and Urgent rule were removed.
- **> 2 rib fractures**: the six count concepts are now asked only after a Yes to `Fracture of rib`,
  and one Urgent rule takes any of them.
- **Red box as four Urgent rule groups.** Each group ("Bruising and blood in urine", "Wound and any of",
  "Fracture and any of", "Head injury and any of") is its own `system_priority_evaluation`,
  written as one `(and <group finding> <sign>)` rule per sign, with the group's `check_for` tasks
  triggered by the group finding. All are `Urgent`, as the page says "Give urgent attention"; nothing is escalated.
- **Presenting complaint** is `Traumatic injury` (disorder), the concept VHA's warning-sign table
  already uses. `Wound`, `Fracture of bone` and `Injury of head` are *not* SNOMED descendants of it
  (their common parent is `Traumatic or non-traumatic injury`), so each group has its own task
  triggered by its own finding, and the top task checks for all three.
- **Shock (footnote 1)** is encoded as this page's own logic: `Diagnose probable shock in the
  injured patient` = an injury finding **and** any one of SBP < 80, pulse ≥ 100, respiratory rate
  > 30, confusion, restlessness, weakness. No shared shock definition is used. The red box's
  "If shock/SBP < 80, give sodium chloride …" is management and not encoded.
- **Concussion likely** (lower "Head injury" box) → `Diagnose probable concussion after head
  injury`: head injury **and** (mild headache, dizziness or clouded consciousness).
- **> 2 rib fractures** = Fracture of three / four / five / six / seven / eight OR more ribs.
  `Fracture of multiple ribs` was not used because it includes two ribs.
- **Clear fluid from nose/ear** is encoded literally (Nasal discharge / Ear discharge + `Clear`),
  not as CSF rhinorrhoea/otorrhoea, which would be an interpretation.
- **"Suspected" fractures** (femur, pelvis, spine, skull) are recorded as the fracture finding
  itself.
- **Bruising** = `Contusion` (no "Bruising" FSN).
- **Bottom of the red box** (BP < 90/60, pulse > 100 or < 50, respiratory rate > 20 or < 9,
  SpO₂ < 94% or drop in GCS → reassess ABC) is monitoring of an already urgent patient and routes
  to page 16; accounted for as management, not as extra urgency criteria. BP < 90/60 therefore
  does not appear in a rule on this page.
- No `measure` task: GCS has no unit in the language, and BP, pulse, RR and SpO₂ are routine vitals.
- No flowchart file: the page has grouped "and any of" lists, not Yes/No branches. The task
  structure is listed under "Gate, then follow up" above.

## Could not model

- **"Vomiting ≥ 2 times"**: the language cannot count episodes. Any vomiting (`Finding of
  vomiting`) is used, so the head-injury rule fires **more often** than the page intends.
- **"below injury" / "below fracture"**: the location of poor perfusion, weakness or numbness
  relative to the injury cannot be expressed; limb-level findings are used (fires more often).
- **"Mild" headache** depends on the health worker recording the `Mild` qualifier; an unqualified
  headache will not trigger the concussion rule (dizziness or fogginess still will).
- **"not needing urgent attention"** context of the concussion box is not modelled; concussion is
  also diagnosed in patients who meet red-box criteria.
- "Refer same day if pregnant, known bleeding disorder, on anticoagulant, high-speed collision …"
  is a referral rule (management), not encoded.

## SNOMED gaps

- **Muscle tightness** (fracture group, "Increasing pain, muscle tightness, numbness in limb"): no
  fitting concept (`Muscle tension` is a stress/tone finding; `Tightness in arm` is site-specific).
  Not encoded; increasing limb pain and limb numbness are.
- **Penetrating wound of head / of chest**: no precoordinated concepts; used `Penetrating wound` +
  `finding_site` `Head structure` / `Thoracic structure` (both confirmed body structures).
  `Chest structure` does not exist as an FSN.
- **Drug intoxication**: no FSN; `Intoxication` used.
- **Pale limb**: no limb pallor finding (`Pallor` does not exist; only face/organ pallor). Covered
  by `Impairment of peripheral tissue perfusion` for the whole "poor perfusion" bullet.
- **"Respond poorly to light"** has no parent covering both sluggish and absent reactions without
  also covering normal ones (`Finding of pupil reaction to light`), so both stay.
- **"Respond poorly to light"**: `Sluggish pupil movement` and `No pupillary reaction to light` used.
  `Abnormal pupil reaction` was rejected: its only SNOMED child is poor dilation to mydriatic drops.
- **Weakness**: no "Weakness" finding; `Asthenia` used. **Bruising**: `Contusion` used.
  **Hemotympanum**: FSN is `Hematotympanum`.

## Checker issues left in place

- None.

## Questions for a clinician

1. Footnote 1 ("If SBP < 80, pulse ≥ 100, respiratory rate > 30, confusion/restlessness,
   weakness, shock likely"): is any **one** sign enough, or are several needed together? The rule
   currently uses any one, so pulse ≥ 100 alone in an injured patient gives probable shock.
2. "Increasing pain, muscle tightness, numbness in limb": any one, or all together (compartment
   syndrome picture)? Currently any one.
3. Poor perfusion is now one question (`Impairment of peripheral tissue perfusion`). Is that clear
   enough for a health worker, or should cold limb and absent pulse be asked as well?
4. Is "any vomiting" an acceptable stand-in for "vomiting ≥ 2 times" after head injury, or should
   it be narrower (e.g. `Persistent vomiting`)?
5. Should "Bruising and blood in urine" require bruising in a particular area (e.g. loin/flank)?
   The page does not say; any contusion is used.
6. Should "clear fluid leaking from nose/ear" be recorded as CSF rhinorrhoea/otorrhoea rather
   than clear nasal/ear discharge? (Encoded literally as clear discharge.)
7. Should probable concussion exclude patients who have any urgent head-injury sign?
