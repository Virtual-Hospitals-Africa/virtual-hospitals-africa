# APC adult pages: gating follow-up questions on possible diagnoses

Brief for agents reworking `s_expression/rules/apc-adult/*.lisp` (APC 2026 page numbering) so the
health worker sees short, focused follow-up lists. Read `docs/rules-guide.md` and
`docs/apc-adult-rules-briefing.md` first: this brief changes **how a page's questions are
organised**, not the rule language or the file layout, which those documents cover.

Worked examples, done 2026-12-13, each with its flowchart and remaining-questions file:

- **Page 82, skin symptoms** (`82-skin-symptoms.lisp`): red-box diagnoses gated on their key
  findings, with follow-ups handed to the pages that own them.
- **Page 86, itch with no rash** (`86-itch-with-no-rash.lisp`): a Yes/No flowchart asked one
  question at a time, each opened by the previous No. See "Gating on an absence".

## The problem

A `check_for` task opens straight from a presenting complaint and lists every finding the page's
red box and algorithm mention. A nurse recording "Itching" was shown about 45 follow-ups from page
82 alone (anaphylaxis, meningococcal disease, drug reaction and mpox features), plus more from the
other skin pages. Most of them only matter once one specific finding is present.

At the start of this work: 145 tasks, 1,885 `check_for` items; only 6 tasks were opened by a
possible diagnosis, and 86 tasks open straight from a complaint with more than 8 items.

## The pattern: gate, then follow up

The APC red box is usually written as "**key finding** with any of **features** → **D** likely".
Encode it as:

1. **Gate.** The complaint's task asks only for the key findings that make each diagnosis
   possible. Aim for 8 items or fewer per task.
2. **Possible.** A `possible` diagnosis rule fires on the key finding(s) alone.
3. **Follow up.** A `check_for` task with `(diagnosis (snomed_concept "D" "disorder") possible)` as
   its trigger asks for the features. Add `rules_out_diagnosis` when "none of these" genuinely
   makes D improbable.
4. **Probable and priority.** The `probable` rule needs the key finding and a feature. Urgency
   comes from `(active (condition D))` in a `system_priority_evaluation`.

Page 82, red box bullet 2 ("purple/red rash with any of neck stiffness, drowsy/confused,
temperature ≥ 38°C, headache: meningococcal disease likely"):

```lisp
;; 1. gate: in the skin symptoms task, ask only for the rash
(clinical_finding (snomed_concept "Purpuric rash" "disorder"))
(clinical_finding (snomed_concept "Non-blanching rash" "disorder"))

;; 2. possible
(system_diagnosis_rule
  "Diagnose possible meningococcal disease from purple/red rash"
  (diagnosis (snomed_concept "Meningococcal infectious disease" "disorder") possible)
  adult
  (or (clinical_finding (snomed_concept "Purpuric rash" "disorder"))
      (clinical_finding (snomed_concept "Non-blanching rash" "disorder"))))

;; 3. follow up
(task
  "Check for meningococcal disease"
  adult
  (diagnosis (snomed_concept "Meningococcal infectious disease" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Stiff neck" "finding"))
    (clinical_finding (snomed_concept "Drowsy" "finding"))
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
    (clinical_finding (snomed_concept "Headache" "finding")))
  rules_out_diagnosis)

;; 4. probable rule on rash + any feature (temperature comes from vitals),
;;    and an Urgent priority rule on (active (condition Meningococcal infectious disease))
```

### Hand off to the page that owns the diagnosis

Before writing a follow-up task, look for one that already exists:

```bash
grep -n '(diagnosis (snomed_concept "Anaphylaxis" "disorder") possible)' s_expression/rules/apc-adult/*.lisp
```

If another page already has a gated follow-up, probable rule and priority rule for D (page 28
anaphylaxis, page 40 mpox, page 88 drug rash, page 39 malaria, page 102 TB), your page only needs
the gate and the possible rule. Page 82 says "check for anaphylaxis 28", so it no longer carries
12 anaphylaxis priority rules: page 28 decides. **Don't duplicate another page's logic.** If the
owning page misses a case yours needs, say so in your report instead of editing it.

### Don't ask for what is already recorded

The checks treat common symptoms (`shared/common_symptoms.ts`), warning signs
(`shared/warning_signs.ts`) and routine vitals (temperature, pulse, RR, BP, SpO₂, glucose) as
already collected, and in practice they are recorded before the follow-ups appear. A rule can use
them without any task asking for them. Page 82's mpox rule ("rash and ≥ 1 of headache, backache,
fatigue, sore throat, cough, T > 38.5 …") asks for nothing at all.

## Engine facts that make this work

- **Descendants and qualifiers match.** A pattern matches a record of the same or a narrower
  concept carrying at least the pattern's qualifiers. `Generalized pruritus` + `Sudden onset`
  satisfies page 28's `Itching` + `Sudden onset`.
- **Answered findings carry over.** A follow-up item that an existing record already satisfies is
  shown as answered (`existingFindingsMatching` in `db/models/additional_tasks.ts`). Reusing the
  owning page's wording, or a narrower concept, avoids asking twice.
- **`rules_out_diagnosis` never overrides a probable diagnosis.** If every item in the follow-up is
  answered No, the possible diagnosis becomes improbable, unless D is already probable or
  definite (`insertImprobable` in `db/models/system_diagnosis_rules.ts`). So a probable rule that
  can also fire on a vital (T ≥ 38) is safe alongside it.
- **Matching certainty.** `(diagnosis D possible)` in a trigger matches a possible diagnosis.
  `(active (condition D))` matches probable or definite.
- **Possible diagnoses are shown to the health worker.** Gate on findings that really warrant
  "consider D" (purpuric rash, not any red rash), and prefer `rules_out_diagnosis` on the
  follow-up so a No answer clears them.

## Constraints from the tests

These are unchanged from `docs/apc-adult-rules-briefing.md`, but they shape where rules go:

- **A `probable` rule's evidence must be checked for in the same file**, in a `check_for` or a
  task trigger, unless it is a vital, warning sign or common symptom. A `possible` rule is exempt.
  So the probable rule lives in the file whose follow-up task asks for its features. Page 82's
  "serious drug reaction likely" moved to page 88 for this reason.
- **A priority rule's evidence must be checked for in the same file**, or be `(active (condition D))`
  where D is probable somewhere. Prefer the latter.
- **Every `check_for` item must be used** as evidence by some rule or another task's trigger.
- **One `probable` rule per disorder** across the directory, unless they genuinely differ.

## When not to gate

- A red-box bullet that is a stand-alone sign ("unable to breathe", "BP < 90/60 with confusion")
  stays in the complaint's own task. Gating only pays when one finding opens several.
- Don't invent a possible diagnosis just to hide questions. The gate must be a diagnosis the page
  names ("likely", "consider", "suspect", "check for D").
- Yes/No decision trees: follow the arrows. A question asked only on an earlier answer belongs in
  its own task, opened by that answer (a Yes finding, a possible diagnosis, or a `(no X)`), never
  in the complaint's first list.

## Gating on an absence

A page whose premise is an absence ("itch with **no** rash") can put the `(no X)` in its task's
trigger: page 86 opens on `(and (clinical_finding Itching) (no (clinical_finding Eruption of
skin)))`. For that to work:

- Some task must ask for **exactly** X, so "None of the above" records a No on it. No matching is
  exact on this branch: a No to `Generalized rash` does not satisfy `(no Eruption of skin)`. Page 82
  asks for `Eruption of skin` for this reason.
- The checks count a trigger's `(no X)` as covering X for the page's probable rules.
- A No recorded on its own, after the positive finding, does set off task creation, and so does
  the reverse order (verified 2026-12-13 against the test database for page 19's ketones task and
  page 86). The `FindingsAdded` listener evaluates rules for Yes and No records alike
  (`getApplicableBasedOnNewRecords` in `db/models/rules_with_evidence.ts`).
- **Yes/No chains:** when a flowchart asks question 2 only on question 1's No, make each question its
  own task, opened by the trigger plus the earlier Nos. Page 86 does this ("very dry skin?" → "new
  medication?" → "yellow skin/eyes?"). A Yes ends the chain at its "likely" box, so the nurse is
  never asked a question the flowchart would have skipped. Single-question tasks are fine.
- Don't turn every exclusion into a `(no X)`. Each one is a question the nurse must answer No to.
  Keep the one the page's title is about, and leave the rest in "Could not model".

## Known limits to record, not work around

- **Diagnoses can't carry qualifiers yet** ("serious drug reaction", "severe pneumonia",
  "complicated pyelonephritis", "uncontrolled hypertension", "advanced HIV disease"). Use the plain
  concept, or a precoordinated one where SNOMED has it (`Severe pre-eclampsia`, `Severe
  dehydration`, `Uncontrolled asthma`), and note the intended qualifier in remaining-questions.
  Tracked in the Notion task "Rules engine: support qualifiers on diagnoses".
- "Unexplained", "within N hours of" and similar wording stays in "Could not model".

## Sources

- **Page image (2026):** `static/medical-resources/pack-2026/adult/pages/<page>.png`. Read it with
  the Read tool. It is the authority for arrows, branches and what sits inside the red box.
- **Page text (2026):** `static/medical-resources/pack-2026/adult/text/<page>.txt`
  (`pdftotext -layout`), for exact wording.
- **Not** `static/medical-resources/za/primary-care/adult/thumbnails/`: those are the 2023
  edition, and page numbers differ (2023 p82 is nail symptoms).
- **SNOMED:** the `vha-snomed` MCP server (`search_snomed`). Every concept must come back from a
  search, name and category exact.

## Per-page checker

```bash
deno task script check_apc_pages 82 88       # your pages
deno task script check_apc_pages --noise     # every task's size, gated or open
```

It reads the `.lisp` files from disk (no compile needed, so parallel authors don't collide),
mirrors `test/shared/compiled_s_expressions.test.ts` for the pages named, and lists each task's
size. Open tasks over 8 items are flagged. It needs the local database for the SNOMED checks.

**Done for a page means:** no issues reported for it, and every open task at 8 items or fewer, or
the remaining-questions file says why not. Pages 28, 34, 36, 39, 42, 51, 63 and 98 already fail
one check (checked-for items no rule uses); fix that as part of the page.

## Rules of the road

- Edit only your batch's files: `<page>-*.lisp`, `<page>-*-flowchart.md`,
  `<page>-*-remaining-questions.md`. Never edit tests, compiled `s_expression/*.ts`, `docs/`, or
  another batch's pages. Don't run `deno task compile:s_expressions` or touch the database; the
  coordinator does that once all batches are in.
- Update the flowchart and remaining-questions files to match (page 82's are the model). In
  remaining-questions, add a "Gate, then follow up" decision listing each gate, where it hands
  off, and anything that now fires more or less often than before.
- A parse error in any file stops the checker. If it isn't your file, another author is mid-edit:
  wait and re-run.

## Reporting back

For each page: the gates (key finding → possible diagnosis → which page follows up); open-task item
counts before → after; rules added, removed and moved; the checker's final output; any case that
now fires less often than the page intends, and why that's safe or a question; any change you need
on another batch's page.

## Batches

Grouped so that pages sharing a complaint, or handing off to each other, are in one batch.
"Open items" is the number of `check_for` items in tasks that open straight from a complaint,
per page, at the start (from `--noise`).

| Batch                               | Pages (open items)                                                              | Notes                                                                                                                                                                                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Emergencies I                    | 14 (35), 15 (6), 16 (31), 17 (6), 18 (20), 19 (18), 20 (1), 21 (25)             | Vaccination, emergency patient, CPR, consciousness, glucose, seizures. Many stand-alone emergency signs: gate only where the page names a diagnosis.                                                                                                |
| 2. Emergencies II                   | 22 (22), 23 (37), 24 (39), 26 (23), 27 (21), 28 (17 + 24 gated), 29 (38)        | Owns anaphylaxis (28), the hand-off target for 14, 29, 82, 88 and others. Keep page 28's gate wording stable.                                                                                                                                       |
| 3. Injury, abuse, mental health     | 30 (58), 31 (32), 32 (8), 33 (16), 34 (9), 35 (10), 36 (42), 98 (18), 158 (4)   |                                                                                                                                                                                                                                                     |
| 4. General symptoms                 | 38 (35), 39 (6 + 16 gated), 42 (35), 43 (17), 44 (13), 45 (52), 46 (27)         | Fever (38) is a hand-off target for many pages. Page 42 has an mpox task: coordinate with batch 9's page 40.                                                                                                                                        |
| 5. Head and neck                    | 47 (45), 48 (55), 49 (40), 51 (23), 52 (27), 53 (28), 54 (15), 55 (5)           |                                                                                                                                                                                                                                                     |
| 6. Gut                              | 56 (51), 57 (48), 58 (11), 59 (14), 60 (18), 61 (8)                             |                                                                                                                                                                                                                                                     |
| 7. Genital, urinary, women's health | 63 (16), 64 (23), 69 (29), 73 (11), 170 (3), 176 (11), 177 (21), 182 (10)       | 181 has no rules (treatment-only red box): nothing to do.                                                                                                                                                                                           |
| 8. Limbs, back, skin lesions        | 77 (21), 78 (43), 79 (34), 80 (25), 81 (30), 89 (30), 90 (27), 93 (12), 94 (23) |                                                                                                                                                                                                                                                     |
| 9. Skin rashes and mpox             | 40 (19 + 67 gated), 83 (10), 84 (18), 85 (28), 87 (21), 88 (21)                 | Pages 82 and 86 are done and read-only. Pages 84–85 share the "Itching" complaint with 82: page 82 asks `Eruption of skin`, so a Yes can open them. Page 40's "who to suspect" task opens on any skin lesion. Page 88's severity task has 20 items. |
| 10. Chronic conditions              | 102, 111, 122, 130, 145, 148, 151, 152, 154, 196, 197                           | Mostly small. 102 (TB) and 130 (HIV) are hand-off targets.                                                                                                                                                                                          |

## Coordinator steps after the batches

1. `deno task script check_apc_pages --all`, then `deno task compile:s_expressions`.
2. `deno task test test/shared/compiled_s_expressions.test.ts`. At the start, 8 pages already
   failed one check (28, 34, 36, 39, 42, 51, 63, 98: checked-for items that no rule uses).
3. `deno task rules:rebuild`, then **restart `deno task start`**: the event processor evaluates
   rules from the compiled `s_expression/*.ts` it loaded at startup and doesn't watch files. Try
   each batch's main complaints in the triage UI on a new encounter.
4. Collect the cross-batch requests from the reports and settle them in one pass.
