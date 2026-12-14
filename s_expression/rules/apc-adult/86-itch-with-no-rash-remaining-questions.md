# Page 86 – Itch with no rash: remaining questions

## Decisions made

- **Red box is a pointer only** ("Check if the patient needs urgent attention ↻ 82"). It is
  accounted for as `cross_reference_only`; this page has no priority evaluation. The page's own
  diagnostic flowchart is encoded.
- **Trigger is "itch with no rash" (2026-12-13):** `(and (clinical_finding Itching) (no
  (clinical_finding Eruption of skin)))`. Page 82's skin-symptoms task asks about any rash
  (`Eruption of skin`) for every skin complaint, which is page 82's routing tree (itch → rash 84/85
  or no rash 86). A No there, with itching, opens this page's first question. Before, one task
  opened on any itching and asked eight, half of them exclusions.
- **One task per flowchart question (2026-12-13).** Each question is asked only on the previous
  one's No: "Is the skin very dry?" first; a No opens "new medication?"; a No to that opens yellow
  skin/eyes. A Yes ends the chain at its "likely" box, so a patient with very dry skin is never
  asked about medication or jaundice.
- **"Confirm there is no rash, scabies, lice or insect bites"**: only "no rash" is kept, in the
  trigger and in every "likely" rule as `(no Eruption of skin)`. Scabies, lice and insect bites are
  no longer asked here: they are pages 84/85's diagnoses, and a health worker who sees them records
  them, which routes the patient there. The rules therefore fire **more often** than the page
  intends when scabies, lice or bites are present but unrecorded.
- **A No opens the task.** Recording the No to `Eruption of skin` after the itching sets off task
  creation, and so does the reverse order (verified 2026-12-13 against the test database).
- **Yes/No branches are chained**: the medication rule requires `(no Severe dry skin)`; the jaundice
  rule requires `(no Severe dry skin)` and `(no New medication commenced)`, following the arrows.
- **"Very dry"** = `Severe dry skin` (disorder), a child of `Xeroderma`.
- **Dry skin (xeroderma/ichthyosis) likely** → probable `Xeroderma` only.
- **Medication side-effect likely** → probable `Adverse reaction caused by drug`.
- **Jaundice likely** → probable `Jaundice` (finding); yellow eyes = `Scleral icterus`.
- **Routing** to 84, 85, 61 and 94, the "itch persists > 2 weeks" tests and same-day referral,
  antihistamines, skin-care advice, palliative care and "discuss/refer" are management or routing
  and are not encoded.

## Could not model

- **"In the weeks before the itch started"**: the language compares an onset with a time ago, not
  two onsets with each other. The medication rule accepts any recorded `New medication commenced`,
  so it fires **more often** than the page intends (e.g. medication started after the itch).
- **"If itch persists > 2 weeks"** could be written as `(>= (onset Itching) (time_ago 2 weeks))`,
  but everything it leads to (tests for anaemia, HIV, diabetes; same-day referral) is management, so
  no rule consumes it.

## SNOMED gaps

- `Scabies` (disorder) does not exist; used `Infestation caused by Sarcoptes scabiei var hominis`.
- No plain "Lice" concept; used `Louse infestation` (disorder).
- `Dry skin` (finding) does not exist; `Xeroderma` (disorder) carries it as a synonym, and
  `Severe dry skin` (disorder) for "very dry".
- No "Yellow eyes" concept; used `Scleral icterus` (finding).

## Checker issues left in place

- None.

## Questions for a clinician

- Should "Dry skin (xeroderma/ichthyosis)" also produce a probable `Ichthyosis` diagnosis, or is
  `Xeroderma` enough?
- Is `Adverse reaction caused by drug` the right diagnosis, or the narrower `Pruritus caused by
  drug`?
- Is it safe to drop the scabies, lice and insect-bite exclusions (see Decisions made)?
- Should "yellow skin/eyes" also accept the recorded `Jaundice` finding directly?
- Should jaundice be diagnosed from yellow skin/eyes even when the skin is very dry or a new
  medication was started? The page draws it only on the No/No branch, and the rule follows the
  drawing.
- Is "very dry" skin well captured by `Severe dry skin`, or should any dry skin (`Xeroderma`) count?

## Reconciliation

- Builder A used `Infestation caused by Pediculus` for "lice"; the final build keeps B's broader
  `Louse infestation`, since the page says just "lice" (which also covers pubic lice, _Pthirus_).
