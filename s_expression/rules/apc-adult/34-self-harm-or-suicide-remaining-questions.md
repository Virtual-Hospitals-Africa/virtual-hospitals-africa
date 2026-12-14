# Page 34 – Self-harm or suicide: remaining questions

## Decisions made

- **One task per flowchart question (2026-12-13).** The one list of 9 became a chain of four
  tasks (2, 2, 2, 4 items), each opened by "considered" (`Suicidal thoughts` or `Thoughts of self
  harm`) plus the earlier answers: Q1 attempted? → on No, Q2 current thoughts/plans? → on No, Q3
  act in the past year? → on Yes (or thoughts within the past month), Q4 agitated/violent/
  distressed/uncommunicative? A Yes to Q1 or Q2 ends the chain, so a patient who attempted
  self-harm is no longer asked the risk questions, which the page does not ask either. No gate is
  a possible diagnosis: the page names none before its high/low risk outcomes.
- **Unused items fixed.** `History of attempted suicide` and `History of deliberate self harm`
  were only used inside `(onset …)`, which does not count as evidence. They now also open the Q4
  task, so a past act opens Q4 whenever it happened; the high-risk rule still applies the 1-year
  window. So Q4 is **asked more often** than the page draws (for acts > 1 year ago), but high risk
  is diagnosed exactly as before. The plain `Planning suicide` item was dropped: it was used only
  inside `(onset …)`, and "plans in the past month" is the onset of the recorded thoughts/plans
  that opened the chain.
- **Q1 is opened by thoughts only.** An attempt (`Suicide attempt`, `Intentionally harming self`)
  is Q1 = Yes and Urgent on its own, so it no longer opens any task here.
- **Trigger.** The box header ("attempted/considered self-harm or suicide") is the trigger:
  `Suicide attempt` (event), `Intentionally harming self` (event), `Suicidal thoughts` or `Thoughts of self harm`
  (finding; its descendants include `Suicidal thoughts`, `Planning suicide` and
  `Thoughts of deliberate self harm`). None of these is a recorded common symptom or warning sign.
  Pages 32 and 33 ask about suicidal thoughts and planning suicide, so a Yes there opens this
  page's chain.
- **Urgent for everyone in the box.** The header says to give urgent attention to every patient who
  has attempted or considered self-harm or suicide, so `Urgent: attempted/considered self-harm or
  suicide` fires on the trigger itself, and also on `(active_condition High suicide risk)`. The page
  does not escalate further ("Refer urgently"). `Aggressive behavior` is already a Very urgent
  warning sign on its own.
- **Q1 = Yes is Urgent but not diagnosed as high risk.** On the page, the Yes branch passes the
  ABC/overdose box and joins the same management box as "High risk of self-harm or suicide", but it
  does not pass through the "High risk" box. The attempt is Urgent through the header rule.
- **Current vs past.** Q2 ("current thoughts or plans to attempt suicide") uses `Suicidal thoughts`
  and `Planning suicide` with the `Current` qualifier. Q3 uses the onset of `Thoughts of self harm`
  within 1 month, and the onset of `History of attempted suicide` / `History of deliberate self
  harm` (situations) within 1 year. Following the brief, "within" is written with `<=`.
- **Past acts are situations, not events.** `Previous known suicide attempt` (event) is a
  descendant of `Suicide attempt`, so it would also match Q1 ("has attempted"). The history
  situations avoid that.
- **"Violent"** = `Aggressive behavior`, the VHA warning sign described as "Violent or agressive
  behavior". There is no `Violent behavior` concept.
- **High / low risk outcomes** are `probable` diagnoses of `High suicide risk` and `At low risk for
  suicide`. The page's wording is "self-harm or suicide"; SNOMED has no combined concept.
- No `manage` tasks. ABC, overdose (page 27), carbon monoxide oxygen, safety, sedation and referral
  are accounted for as management steps or cross-references.

## Could not model

- **Q3 = No → Low risk** (no thoughts/plans in the past month and no act in the past year). The
  language cannot express a time-limited negative such as "no thoughts in the past month". The
  low-risk rule therefore covers only Q1 = No, Q2 = No and Q4 = No, with each answer recorded
  explicitly as No. The result: `At low risk for suicide` is diagnosed **less often** than the
  page intends. A patient on the Q3 = No path gets no risk diagnosis, but is still Urgent through
  the trigger.
- **Onset of past ideation.** The past-month branch only works if onset is recorded when the thought
  or plan happened. If onset is always the recording time, it fires for any recorded ideation
  (more often than the page intends).
- **Onset of a history situation.** The past-year rule assumes the onset recorded on
  `History of attempted suicide` / `History of deliberate self harm` is the date of the act. If the
  app records the date of entry instead, the rule fires more often than the page intends.
- The "Assess / Advise the patient whose risk is low" sections are every-visit screening and
  advice that point to other pages (159, 165, 166, 98, 32, 33, 76, 191, 200). They are not modelled.

## SNOMED gaps

- "Violent": no `Violent behavior` (finding); used `Aggressive behavior`.
- "Uncommunicative": no exact concept; used `Does not communicate` (finding).
- "High/Low risk of self-harm or suicide": used `High suicide risk` / `At low risk for suicide`.
  Alternatives: `At increased risk for deliberate self harm`, `At increased risk of
  self-injurious behavior`.

## Checker issues left in place

- None (2026-12-13). The two earlier `(no … Current)` issues are no longer reported, and the two
  unused history items are fixed (see Decisions made).

## Questions for a clinician

- Should a patient who has attempted self-harm or suicide (Q1 = Yes) also be recorded as high risk
  of self-harm or suicide? The page sends them to the same management box but not through the
  "High risk" box.
- Should every patient who has *considered* self-harm or suicide be Urgent, as the box header says,
  even when the flowchart ends at low risk?
- Should a self-harm act more than a year ago, or ideation more than a month ago, still raise the
  patient's priority in any way?
- How should staff record a past attempt so that it is not read as a current one: a history record
  (used here) or the `In the past` qualifier?

- Should a patient with no thoughts or plans in the past month and no act in the past year (the
  Q3 = No path) be recorded as low risk only after an explicit screen? The app cannot infer this
  path today.
- Does `Distress` (general) capture "distressed", or should it be `Mental distress`?
- Should high risk raise the priority above Urgent (e.g. Very urgent), given "Refer urgently" and
  "avoid leaving patient alone"?
