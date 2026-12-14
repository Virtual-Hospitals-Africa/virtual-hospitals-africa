# Page 57 – Nausea/vomiting: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** Before: two open tasks of 36 and 12 items on every nausea
  or vomiting. Now: an urgent task of 8 items, a non-urgent task of 7, and the anaphylaxis features
  (9 items) only after sudden nausea/vomiting. Total on a plain nausea/vomiting: 15 items, down
  from 48.
- **Not asked, already recorded.** Headache (common symptom), chest pain (warning sign), SBP < 80
  and BP < 90/60 (vitals), drowsy/confused (the consciousness assessment in the vitals: reacts to
  voice = `Impairment of mental alertness`, confused = `Clouded consciousness`, `Responds to pain`,
  `Unresponsive`), difficulty breathing (the rule's `Difficulty breathing` matches the `Dyspnea`
  common symptom), dizziness, insect bite, vomiting, diarrhoea, fever.
- **Hand-offs.**
  - **Cholera → page 58.** Diarrhoea is a recorded common symptom; page 58 asks watery diarrhoea and
    the cholera outbreak area for every diarrhoea and owns the probable cholera rule and its Urgent
    rule. This page's cholera rule, Urgent rule and two questions are removed.
  - **Peritonitis, appendicitis, pancreatitis → page 56.** Abdominal pain is a warning sign, so
    page 56's tasks open for a nausea/vomiting patient with abdominal pain. Page 56's probable rules
    already require nausea/vomiting where the page does (appendicitis: RLQ pain with N/V/fever;
    pancreatitis: with N/V), and its Urgent rules cover them. This page's three probable rules
    (`Acute appendicitis`, `Acute pancreatitis`, `Peritonitis`), three Urgent rules and seven
    questions are removed.
  - **No stools or flatus → page 60** once constipation is recorded; page 60's Urgent rule needs
    abdominal pain or distension. The page-57 obstruction Urgent rule and its five questions are
    removed.
  - **Anaphylaxis → page 28.** The page-57 anaphylaxis Urgent rule is removed: page 28's check task,
    probable rule and Urgent rule decide.
  - **Dyspepsia and GORD → page 56.** The same flowchart box is on both pages. This page asks
    `Epigastric pain`; page 56's `Check for dyspepsia in epigastric pain` opens on it. This page's
    dyspepsia and GORD rules and its BMI/waist measure task are removed.
- **Meningitis likely**: nausea/vomiting with stiff neck, purpuric rash, or impaired consciousness
  on the consciousness assessment. `Drowsy` and `Acute confusion` are no longer asked.
- **Sudden nausea/vomiting** is asked in the urgent task; a Yes opens `Check for anaphylaxis features
  in sudden nausea/vomiting`. Its skin signs use page 82's sudden-onset forms, so page 28 shows them
  as answered. The possible rule also accepts the plain forms recorded elsewhere, as before.
- **Thirst** is now `Increased thirst` (was `Thirst due to water deprivation`), the concept pages 58
  and 59 use, so one answer serves all three pages.
- **Gastroenteritis** needs plain `Finding of vomiting` (the common symptom); the `Recent` qualifier
  is dropped, so the rule no longer depends on a qualifier the nurse might not record.
- **Shock/SBP < 80**: `Shock` (disorder) asked, or systolic BP < 80. Footnote 1 (the definition of
  shock) is not imported.
- **Rapid deep breathing**: `Kussmaul's respiration`.
- **Exclude pregnancy** → `possible` Pregnancy.
- Glucose (routine vital) and all medicines, fluids and referral steps are management and are not
  encoded.

## Fires more or less often than before

- **Less often:** cholera, peritonitis, appendicitis and pancreatitis in a nausea/vomiting patient
  now depend on diarrhoea or abdominal pain being recorded (both are in practice: watery diarrhoea
  is diarrhoea, and the abdominal bullets are abdominal pain). On page 56 the sudden severe upper
  pain is asked only after "sudden onset" is answered Yes. Pancreatitis now also accepts pain
  spreading to the thoracic back (**more often**).
- **Less often:** the obstruction bullet is asked only when constipation is recorded.
- **Less often:** meningitis from "drowsy/confused" needs the consciousness assessment to record
  more than alert. A `Drowsy` or `Acute confusion` finding recorded elsewhere no longer counts here.
- **More often:** gastroenteritis no longer needs vomiting to be marked `Recent`.
- **Unchanged:** the anaphylaxis possible rule reads the same features as before (plus the
  sudden-onset forms), only the questions moved behind "sudden".

## Could not model

- **"Not needing urgent attention"**: the lower-half rules fire whether or not a red-box item
  applies. The "Q1 = No" precondition for dyspepsia is not modelled (fires **more often**).
- **"Recent onset" vomiting**: any recorded vomiting counts (fires **more often**).
- **Sex**: the possible pregnancy rule cannot be limited to women; page 56's GORD waist cut-off.
- **Medication review, alcohol/drug screening, stress/anxiety, palliative care** and the
  "discuss/refer" lists are management or referral and are not modelled.
- Footnote 2's time window ("within the past few hours") for allergen exposure.

## SNOMED gaps

- No `Thirst` finding: `Increased thirst`.
- No `Dry mouth` finding: `Xerostomia`.
- No `Gastroenteritis` FSN: `Inflammation of stomach and intestine`.
- No "drowsy/confused" single concept: the four consciousness-assessment concepts.
- `Shock` and `Hematemesis` exist only as disorders, used as such.

## Checker issues left in place

- None.
- **Open task over 8 items:** `Check for anaphylaxis features in sudden nausea/vomiting` has 9. It
  opens only on sudden nausea/vomiting, and holds the page's anaphylaxis list minus what is already
  recorded: four sudden skin signs, wheeze, collapse, exposure to medication, exposure to food,
  insect sting. Wheeze is on this page's list (not page 56's), and none can be dropped without
  dropping a feature the red box names.

## Questions for a clinician

- Is drowsy/confused on the consciousness assessment (reacts to voice or worse, or confused) the
  right reading of "drowsy/confused" for meningitis likely?
- Should drowsiness or confusion alone in a patient with nausea/vomiting give probable meningitis,
  as the box literally says, or should it also require another meningitis sign?
- Is recording exposure to *Vibrio cholerae* an acceptable way to capture "has been in a cholera
  outbreak area"?
- Should dyspepsia be suppressed when gastroenteritis is likely (flowchart Q1 = No)?
