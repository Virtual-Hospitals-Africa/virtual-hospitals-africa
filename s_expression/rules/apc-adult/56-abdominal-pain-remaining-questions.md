# Page 56 – Abdominal pain: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** Before: two open tasks of 37 and 14 items on every
  abdominal pain. Now the red box is two open tasks (8 history items, 5 examination items) holding
  the stand-alone signs and one key finding per red-box diagnosis, and the non-urgent approach is
  one open task of 5 key findings. Each key finding opens its own follow-up:
  - Pregnancy → vaginal bleeding (1 item). Abdominal mass → pulsatile? (1 item) → abdominal aortic
    aneurysm likely.
  - Right lower quadrant pain → appendicitis likely with nausea/vomiting/fever, all already
    recorded: no follow-up needed.
  - Severe right upper quadrant pain → cholecystitis **possible** → `Check for cholecystitis` asks
    loss of appetite (nausea and fever are already recorded), with `rules_out_diagnosis`.
  - Sudden onset → `Check for sudden severe upper abdominal pain` (1 item) → pancreatitis
    **possible** → `Check for pancreatitis` asks about the pain spreading to the back (3 items), with
    `rules_out_diagnosis`. Nausea/vomiting is already recorded.
  - Sudden onset → `Check for anaphylaxis features in sudden abdominal pain` (8 items) → anaphylaxis
    **possible** → page 28's check task, probable rule and Urgent rule. Difficulty breathing (the
    rule's `Difficulty breathing` also matches the `Dyspnea` common symptom), dizziness, insect bite
    and BP are already recorded and not asked.
  - Guarding/rigidity with T ≥ 38 → abnormal vaginal discharge (1 item) → infection likely.
  - Non-urgent: cramping pain → loss of appetite, body pain (gastroenteritis); lower abdominal pain
    → menstrual cramps, vaginal discharge, pain on moving cervix (dysmenorrhoea, LAP syndrome);
    epigastric pain → worse with eating/hunger/position (dyspepsia, then GORD); recurrent
    pain/discomfort → the four IBS features.
- **Total seen on a plain abdominal pain: 18 items** (8 + 5 + 5), down from 51. The two red-box
  tasks are split by history and examination; between them they hold 9 stand-alone red-box signs
  and 4 key findings, none of which can be dropped (see Checker issues).
- **Hand-offs.**
  - Anaphylaxis → page 28. The page-56 anaphylaxis Urgent rule is removed: page 28 decides, and
    abdominal pain is an Urgent warning sign anyway.
  - "No stools or flatus/wind for past 24 hours" → page 60. Constipation is a recorded common
    symptom; page 60's task asks `Obstipation`, `Unable to break wind` and distension, and its
    Urgent rule needs only abdominal pain or distension. The page-56 obstruction Urgent rule and its
    two questions are removed ("If constipated → 60" is on this page too).
  - Page 57's peritonitis, appendicitis and pancreatitis bullets now use this page's questions and
    rules (abdominal pain is a warning sign, so these tasks open for the nausea/vomiting patient
    with abdominal pain).
  - Page 57's dyspepsia box is the same as this page's: `Check for dyspepsia in epigastric pain`
    opens on `Epigastric pain` from either page, and the dyspepsia/GORD rules and the BMI/waist
    measure task live here.
- **Infection likely** keeps its probable `Infectious disease` rule; its Urgent rule is removed
  because it needs guarding/rigidity, which already makes peritonitis probable and Urgent.
- **LAP syndrome** (new): "abnormal vaginal discharge or pain on moving the cervix → treat for LAP
  syndrome 64" is a probable `Female pelvic inflammatory disease`, page 64's concept for LAP
  syndrome. Page 64's own rule needs both discharge and pain on moving the cervix; this page draws
  either, so the two rules differ.
- **"Sudden"** skin signs in the anaphylaxis follow-up use page 82's forms (`Generalized pruritus`
  / `Generalized rash` / face and tongue `Swelling`, each with `Sudden onset`), so page 28 shows
  them as answered and its own possible rule fires on them too. The page asks "generalised
  itch/rash" without "sudden", so the possible rule also accepts the plain forms when recorded
  elsewhere (e.g. page 82's `Generalized rash`).
- **Diagnosis concepts** are the page's words: `Appendicitis`, `Cholecystitis`, `Pancreatitis`.
  Descendants match, so the Urgent rules also fire on the "Acute …" forms diagnosed elsewhere.
- **BP < 90/60** is systolic < 90 or diastolic < 60.
- **Recent delivery/miscarriage/termination**: `Postpartum state`; `Miscarriage` and `Induced
  termination of pregnancy` with the `Recent` qualifier. No single SNOMED concept covers all three.
- **Pancreatitis "spreading to back"**: lumbar and left/right thoracic radiation concepts.
- **Abnormal vaginal discharge**: `Vaginal discharge problem` (a child of `Vaginal discharge`, so a
  Yes also opens page 64's task).
- "Check for pregnancy in all women of child-bearing potential" is the `Pregnancy` item. Pointers
  (24, 177, 182, 19, 69, 57, 72, 64, 37, 60, 58, 131, 164, 156), management (IV fluids,
  antibiotics, morphine, omeprazole, lifestyle advice) and "discuss/refer" are not encoded.

## Fires more or less often than before

- **Unchanged:** the anaphylaxis possible rule fires on the same features as before (the rule
  accepts the itch/rash and swelling with or without `Sudden onset`); only the questions moved
  behind "sudden onset".
- **Less often:** "no stools or flatus for 24 hours" is asked only when constipation is recorded as
  a common symptom. Priority is unchanged (abdominal pain is an Urgent warning sign).
- **Less often:** the sudden severe upper pain question is asked only after "sudden onset" is
  answered Yes; recording the narrower finding directly still opens the pancreatitis follow-up.
- **Less often:** a pulsatile abdominal mass is asked only after an abdominal mass is recorded
  (`Pulsatile mass of abdomen` is a child of `Abdominal mass`, so recording it directly still
  counts).
- **Less often:** the IBS, dyspepsia and gastroenteritis features are asked only after their key
  finding.
- **More often:** probable LAP syndrome is new.
- Cholecystitis and pancreatitis can now be **improbable** when the follow-up is all No.

## Could not model

- **"Recent"** delivery has no time window (`Postpartum state`); "recent onset" gastroenteritis
  symptoms not modelled → fire **more often** than the page intends.
- **"During peri-umbilical percussion"**: plain guarding/rigidity → fires **more often**.
- **Sex** ("lower abdomen *and* is patient a woman", waist ≥ 80 cm woman / ≥ 94 cm man): no sex
  predicate. Men with lower abdominal pain (including right lower quadrant pain) are asked about
  menstrual cramps, vaginal discharge and pain on moving the cervix. GORD uses waist ≥ 80 cm for
  everyone → fires **more often** for men with waist 80–93 cm.
- **"only during periods"** (dysmenorrhoea): "only" not modelled.
- **IBS "pain relieved with passing stool"**: no concept; dropped from the `any2` → IBS fires
  **less often**.
- **Dyspepsia "lying down/bending forward"**: `Pain aggravated by position` is broader.
- **Flowchart Yes/No routing** (epigastric question only when not lower abdominal pain in a woman;
  IBS box only after both Nos): not enforced, since "is patient a woman" cannot be expressed.
- **Discuss/refer list** (Hb < 12/13, melaena, dysphagia, persistent vomiting, weight loss, age > 50
  with recurrent symptoms, gastric surgery, family history of cancer): referral, not encoded.
- "Within past few hours" for allergen exposure (footnote 1): exposures recorded in the encounter
  are taken as recent.

## SNOMED gaps

- `Pain radiating to back` (finding): none → lumbar + thoracic L/R radiation concepts.
- `Abnormal vaginal discharge` (finding): none → `Vaginal discharge problem`.
- `Gastroenteritis` (disorder): FSN is `Inflammation of stomach and intestine`.
- `Dyspepsia`: FSN is `Indigestion` (finding).
- `Body pain`: none → `Generalized aches and pains`.
- `Cramping abdominal pain`, `Colicky abdominal pain`: none → `Abdominal colic`.
- Epigastric pain worse with eating / lying down / bending: `Epigastric pain` + `Postprandial`,
  `Hunger pain`, `Pain aggravated by position`.
- Pain relieved by passing stool: none, not encoded.
- `Lower abdominal pain syndrome`: none → `Female pelvic inflammatory disease` (as page 64).
- No concept covering recent delivery, miscarriage and termination together.

## Checker issues left in place

- None. Every open task is at 8 items or fewer. The two red-box tasks (8 + 5) are split by history
  and examination; together they are 13 items because the red box has 9 stand-alone signs
  (pregnancy, recent delivery, miscarriage, termination, unable to pass urine, jaundice, abdominal
  mass, pelvic mass, and guarding/rigidity as 2 concepts) plus 4 key findings (right lower quadrant
  pain, severe right upper quadrant pain, sudden onset). None is dropped.

## Questions for a clinician

- Is "infection likely" (guarding/rigidity + T ≥ 38 °C + abnormal vaginal discharge) meant as pelvic
  inflammatory disease / pelvic peritonitis, rather than the generic `Infectious disease`?
- Is it acceptable that "no stools or flatus for 24 hours" is asked only when the patient reports
  constipation?
- The sudden-pain anaphylaxis follow-up asks the itch/rash and swelling as sudden-onset (to match
  page 28). Is that the intended question?
- Is probable LAP syndrome (`Female pelvic inflammatory disease`) on lower abdominal pain with
  either vaginal discharge or pain on moving the cervix right?
- Should "recent" delivery/miscarriage/termination have a time window (e.g. 6 weeks)?
- BMI: VHA computes BMI as a vital under its own concept; this page measures `Body mass index`
  (observable entity). Should the GORD rule read the computed vital instead?
