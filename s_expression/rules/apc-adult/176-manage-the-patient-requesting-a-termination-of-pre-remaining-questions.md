# Page 176 – Manage the patient requesting a termination of pregnancy (TOP): remaining questions

## Reconciliation

Final build is builder A's, merged with builder B's open questions (see reconcile.json). B read
"(closed cervix and small uterus)" as descriptive; A's conjunctive reading is kept and the question
stays open below.

## Decisions made

- **Gate, then follow up (2026-12-13).** One list of 11 became three, following the page's
  Yes/No chain:
  - Q1 (the red-box review question) asks adnexal mass, guarding, rebound tenderness and
    foul-smelling discharge (4); the vitals are recorded already.
  - An adnexal mass opens `Check for ectopic pregnancy after a termination of pregnancy`, which
    asks closed cervix and small uterus (2), and makes `Ectopic pregnancy` **possible** (new rule:
    the red box says "If adnexal mass, ectopic pregnancy likely"). Probable and Urgent still need
    all three, as before. No `rules_out_diagnosis`: a No to closed cervix or small uterus does not
    make an ectopic pregnancy improbable after an adnexal mass. The follow-up is opened by the mass
    itself, not by the possible diagnosis, so page 177's possible ectopic pregnancy does not open it.
  - Q2 (incomplete TOP) is asked only on a No to all four Q1 findings, as the arrows draw it (5).
    It does not wait for normal vitals: Q2 is still asked when only a vital is abnormal, which the
    page would skip (**more often**, harmless). A Yes to any Q1 finding means Q2 is no longer asked
    (**less often**: an incomplete TOP is not looked for once the patient is urgent anyway, which
    is what the page draws). A Yes to `Bleeding from vagina` also opens page 73.
- **Scope.** Only the lower part of the page ("Review the patient who had a TOP within the past 14
  days") has triage or diagnostic logic. The upper part (comorbidities → refer, gestation routing,
  medical/surgical TOP regimens, pain relief, return advice, follow-up) is management and routing and
  is not encoded. No `manage` or `measure` tasks: temperature, SBP, pulse and respiratory rate are
  routine vitals.
- **Trigger.** "Had a TOP within the past 14 days" is
  `(<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))`,
  using `<=` per the brief's rule for "within N". It is the trigger of the `check_for` task and the
  first conjunct of every rule.
- **Red box → Urgent.** "Yes" to any item of the review question → "Manage urgently 182" is encoded
  as `Urgent` (the page does not escalate further).
- **Adnexal mass criterion.** "adnexal mass (closed cervix and small uterus)" is encoded as adnexal
  mass AND closed cervix AND small uterus, in the Urgent rule and in the probable ectopic pregnancy
  rule ("If adnexal mass, ectopic pregnancy likely").
- **guarding/rebound abdominal tenderness** is split into `Abdominal guarding` OR `Rebound tenderness`.
- **SBP < 80** is encoded alone, as written (no shock finding on this page).
- **Incomplete TOP likely.** "enlarged uterus or open cervical os with bleeding/products of
  conception visible" is read as enlarged uterus OR (open os AND (bleeding OR products of conception
  at the os OR in the vagina)).
- The `due_to` of the probable incomplete TOP rule does not require "No" to the urgent question;
  the question task does (see above). If its findings are recorded some other way, both can fire
  together; the Urgent priority still applies.

## Could not model

- **Hb < 6**: no haemoglobin observable/unit in the language. Dropped from the Urgent `or`, so the
  Urgent rule fires **less often** than the page intends (a patient whose only finding is Hb < 6 is missed).
- The "No" precondition of the incomplete-TOP question can only be partly expressed: the vitals'
  "No" (T < 38, SBP ≥ 80, …) is not in the task trigger, which would need every vital recorded.
- The 14-day window depends on the TOP finding being recorded with the date of the TOP as its onset.
  If onset is the date of recording, a TOP done earlier but recorded today would still match.
- The pre-TOP comorbidity question and gestation thresholds lead only to referral/booking, not to a
  diagnosis; nothing to encode at triage level.

## SNOMED gaps

- "foul-smelling discharge": no exact concept; used `Offensive vaginal discharge` (finding), a child
  of `Finding of odor of vaginal discharge`.
- "bleeding" at the open cervical os: `Bleeding from cervix` does not exist; used `Bleeding from vagina` (finding).
- "adnexal mass": `Adnexal mass` does not exist as a name; used `Mass of uterine adnexa` (finding).

## Checker issues left in place

- None.

## Questions for a clinician

- Is "(closed cervix and small uterus)" part of the adnexal-mass criterion (as encoded), or just a
  description, so that an adnexal mass alone should make the patient urgent and ectopic pregnancy likely?
- Is a recent TOP recorded in the app as a finding with an onset date? If not, none of these rules
  fire. The complaint is not a common symptom or warning sign.
- Should "foul-smelling discharge" include non-vaginal discharge (e.g. wound), or is vaginal right?
- Does "enlarged uterus or open cervical os with bleeding/products of conception visible" mean
  enlarged uterus **or** (open os with bleeding/POC), as encoded, or (enlarged uterus or open os)
  **with** bleeding/POC visible?
- Should "products of conception visible" cover POC seen in the vagina as well as at the cervical os
  (as encoded), or only at the os?
- Should Hb < 6 be added once a haemoglobin observable exists?
