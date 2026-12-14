# Page 60 – Constipation: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** Before: open tasks of 7, 1 and 10 items. Now 6, 1 and 7.
  The colorectal cancer list no longer asks what is already recorded: `Diarrhea` and `Fatigue`
  (common symptoms) and `Abdominal pain` (warning sign, which also matches cramps, `Abdominal
  colic`). They still count in the possible rule.
- **This page owns "no stools or flatus/wind for past 24 hours"** for pages 56 and 57 too. Their
  copies of the question and their Urgent rules are removed: constipation is a recorded common
  symptom, so this page's task opens, and its Urgent rule needs only abdominal pain or distension,
  which covers page 56's "abdominal pain and" and page 57's "abdominal pain/distension and".
- **Red box rule**: `Obstipation` and `Unable to break wind`, each present and each with
  `(>= (onset …) (time_ago 24 hours))`, and (abdominal pain or distension). The plain findings are
  now listed beside their onset comparisons; the checker does not count a finding that appears only
  inside an onset as used (it flagged `Unable to break wind` on pages 56 and 60).
- **Faecal impaction is one rule for pages 58 and 60**: probable `Fecal impaction` on `Fullness of
  rectum due to feces`. Who is examined is decided by each page's rectal-check task: here,
  constipation with bed-bound (`Bed-ridden`, or `Unable to walk` on the mobility assessment),
  palliative care, or overflow diarrhoea, now also `(active Chronic constipation with overflow)` so
  page 58's probable overflow diarrhoea opens the check. Before, page 60 used `Hard stool` at
  `Rectum structure` and page 58 used `Fullness of rectum due to feces`, with two probable rules.
- **Colorectal cancer**: "If patient has any of above symptoms, discuss/refer" → `possible`
  `Malignant neoplasm of cecum and/or colon and/or rectum` on constipation and any listed symptom.
- **Overflow diarrhoea**: `Chronic constipation with overflow` (disorder).

## Fires more or less often than before

- **More often:** probable impaction no longer requires the gate in the rule (the rectal finding is
  asked only behind a gate), and the rectal check also opens on stretcher/immobile at vitals and on
  page 58's probable overflow diarrhoea.
- **More often:** the urgent questions now also serve abdominal pain and nausea/vomiting patients
  who report constipation (they asked the same before on their own pages).
- **Unchanged:** possible colorectal cancer reads the same symptoms; only the recorded ones are no
  longer asked.

## Could not model

- **"> 65 years"** (impaction gate): no age-in-years expression. Fires **less often** for patients
  over 65 who are not bed-bound, not in palliative care and have no overflow diarrhoea.
- **"Check Hb. If < 12 (woman) or < 13 (man), anaemia likely"**: Hb has no observable or unit.
- **TSH bullet**: a lab value, no diagnosis named.
- **Colorectal cancer risk** (> 50 years plus history/family history): a risk statement; age not
  representable.
- **"Persistent"** abdominal discomfort and **"unexplained"** weakness/fatigue: unqualified concepts
  are used, so the possible rule fires **more often**.
- **"Change in stool consistency"**: no concept that does not overlap with constipation itself.
- Medication review, pregnancy (175), palliative care (191), lifestyle advice, laxatives and the
  referral criteria are management.

## SNOMED gaps

- "No stools / absolute constipation": no concept. `Obstipation` (disorder).
- "Receiving palliative care": `Seen by palliative care service` (low confidence).
- "Bed-bound": `Bed-ridden`, or `Unable to walk` from the mobility assessment.
- "Solid immobile bulk of stool in rectum": no precoordinated concept. `Fullness of rectum due to
  feces` (page 58's choice); `Hard stool` at `Rectum structure` was this page's earlier choice.
- "Tenesmus": `Tenesmus of anus and/or rectum`.

## Checker issues left in place

- None.

## Questions for a clinician

1. Does "No stools or flatus/wind" mean neither stools nor flatus (as encoded), or either one?
2. Is Obstipation an acceptable stand-in for "no stools in 24 hours"?
3. Should the colorectal cancer symptoms raise a possible diagnosis for every constipated patient
   who has them, or only with the risk factors (> 50 years plus history)?
4. Is `Fullness of rectum due to feces` or `Hard stool` in the rectum the better record of "solid
   immobile bulk of stool"?
5. Is "Stretcher/Immobile" on the mobility assessment a fair reading of "bed-bound"?
