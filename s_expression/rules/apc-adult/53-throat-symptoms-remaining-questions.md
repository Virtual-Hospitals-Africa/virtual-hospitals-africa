# Page 53 – Throat symptoms: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** Two open tasks asked 18 and 10 items. Now:
  - **Anaphylaxis → page 28.** The red-box task asks 6 items: unable to open mouth, unable to
    swallow, the two "red swelling blocking airway" findings and sudden face/tongue swelling. The
    swelling alone makes anaphylaxis `possible`; page 28's `Check for anaphylaxis` asks the
    features and exposures, and its probable and Urgent rules decide. Page 53's 12 feature and
    exposure items and its anaphylaxis Urgent rule are removed, as on pages 49, 52 and 82.
  - **Assess box and flowchart** follow the arrows: sore throat → swallowing problems and the
    pseudomembrane (Q1, 4 items). Difficult/painful swallowing → white patches (oesophageal
    candida). Q1 No (both pseudomembranes answered No) → Q2: swollen tonsils, exudate, cough,
    runny nose, red throat.
  - Cough and runny nose are common symptoms but stay in the Q2 task: the bacterial rule needs
    their **No** ("no cough or no runny nose"), and a recorded Yes shows as already answered.
  - **Diphtheria** stays here; page 51 ("consider diphtheria 53") hands its diphtheria question
    to this page's sore-throat task.
- **Less often since 2026-12-13:** page 53's own Urgent rule for "sudden face/tongue swelling and
  any of …" is gone. Urgency now needs page 28's probable anaphylaxis (an exposure plus two symptom
  groups, or an exposure to a known allergen). Page 28's check task doesn't ask about **wheeze**,
  which this red box lists.

- **Trigger (reconciled).** "Throat symptoms" has no SNOMED concept. The red-box task
  (`Check for urgent throat symptom conditions`), the Urgent rule and the possible-anaphylaxis
  rule use `(or Sore throat, Difficulty swallowing, Swallowing painful)`, so a patient whose throat
  symptom is a swallowing problem still gets the red-box check. The Assess task and the bacterial /
  viral tonsillopharyngitis rules use `Sore throat`. This lets the Assess task check for
  difficulty and pain on swallowing ("Ask about swallowing problems"), which constraint 3 would
  forbid if they were in its own `due_to`. Side effect: a patient presenting only with a
  swallowing problem is not walked through the Assess box (white patches, pseudomembrane, tonsils).
- **Red box → `Urgent: throat symptoms with <bullet>`.** "Refer urgently" means `Urgent`, not
  Emergency. This page doesn't escalate further. A recorded `Upper respiratory tract obstruction`
  also matches the existing Emergency warning sign `Respiratory obstruction` by descent.
- **"Red swelling blocking airway"** is encoded as `(and Pharyngeal swelling, Upper respiratory
  tract obstruction)`. "Red" isn't coded separately.
- **The anaphylaxis bullet** is a `possible` anaphylaxis diagnosis on the sudden swelling alone, so
  that page 28's anaphylaxis check is triggered ("check for anaphylaxis 28"); see "Gate, then
  follow up".
- **Oesophageal candida likely** → probable `Candidiasis of esophagus` from (difficulty or pain on
  swallowing) AND white patches on oral mucosa.
- **Q1 = Yes** → possible `Diphtheria caused by Corynebacterium diphtheriae` from sore throat AND
  a pseudomembrane in the pharynx or nose. Mild fever is "with or without", so it is not required.
- **Q1 = No** is encoded as "no pseudomembrane in throat and none in nose". The full negation would
  also allow "no sore throat". That was left out because every patient on this flow already has a
  throat symptom.
- **Q2 = Yes** → probable `Bacterial tonsillitis`: swollen tonsils AND (exudate on tonsils OR no
  cough OR no runny nose), plus Q1 = No.
- **Q2 = No** → probable `Viral tonsillitis`: (no swollen tonsils) OR (swollen tonsils without
  exudate, with cough and runny nose), plus Q1 = No. A positive anchor (red throat or swollen
  tonsils) comes from the descriptive box on that branch, so the rule doesn't fire on absences
  alone.
- **"Tonsillopharyngitis"** has no SNOMED concept. `Bacterial tonsillitis` (is-a Infective
  pharyngitis) and `Viral tonsillitis` (is-a Viral pharyngitis) were used.
- **"Check for … bleeding"** isn't in any `check_for`, because no decision on the page uses it
  (Will's constraint 2).
- **No `measure` task.** Pulse, BP and oxygen saturation for diphtheria are routine vitals and
  part of management.

## Could not model

- "Unable to swallow **at all**": no qualifier for completeness; `Unable to swallow` is used.
- "**Thick grey** layer": colour/thickness of the pseudomembrane is not encoded.

- "If food/liquid gets stuck with swallowing, refer": this is a referral (management) with no
  diagnosis, so it isn't encoded.
- The supporting features of bacterial tonsillopharyngitis (rash, red spots, strawberry tongue)
  are "may also have". They are not diagnostic criteria, so they aren't encoded.
- "Tender neck lymph nodes" in the viral descriptive box isn't required, so the viral rule
  fires more often than a reading that needs every listed feature.
- Age split (≤ 21 / > 21 years), antibiotics, recurrent episodes (≥ 6 per year): these are
  management.

## SNOMED gaps

- No "Throat symptom" finding. The substitute is the three-finding `or` above.
- No "tonsillopharyngitis" concepts (bacterial or viral). The substitutes are Bacterial
  tonsillitis and Viral tonsillitis.
- No "Diphtheria" disorder by that exact name. The substitute is `Diphtheria caused by
  Corynebacterium diphtheriae`.
- No precoordinated "pharyngeal/nasal pseudomembrane". The substitute is `Pseudomembrane`
  (morphologic abnormality) with finding site `Pharyngeal structure` / `Nasal structure`, both
  verified.
- No "Allergen" substance. The substitute is the footnote's allergen classes.

## Checker issues left in place

- None (`deno task script check_apc_pages 53` reports no issues on 2026-12-13; the two
  `(no Pseudomembrane …)` items once listed here are no longer reported).

## Questions for a clinician

- Viral rule: is "no swollen tonsils and red throat" the right reading of the No branch, or should
  any sore throat without the bacterial features count as viral?
- Bacterial/viral rules need an explicit "No" for pseudomembrane at both pharynx and nose. Is that
  workable at the point of care, or should a single pseudomembrane finding be used?

- Should "throat symptoms" include anything beyond sore throat and difficult or painful
  swallowing (e.g. hoarseness, throat irritation)? And should a patient presenting only with
  difficult or painful swallowing go through the Assess box and flowchart (the final build sends
  them through the red-box check only)?
- Is "Red swelling blocking airway" better recorded as airway obstruction alone? If so, the
  `and` with pharyngeal swelling makes the rule fire less often.
- On the viral branch, is the descriptive box ("Red throat and/or swollen tonsils, tender neck
  lymph nodes, cough, runny nose") a requirement or only a description? We required only red
  throat or swollen tonsils.
- Does the "Check for … white patches" step refer to tonsillar exudate (as encoded) or to oral
  white patches (candida)?
