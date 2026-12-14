# Page 90 – Skin ulcer or non-healing wound: diagnosis — remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** Open items went from 9 + 18 to 5 in the first task, and
  each later question is asked only on the answer that leads to it: infection → its severe signs
  (4); bedridden or wheelchair → pressure ulcer sites (8); Q1 = No → lower leg or foot (2); Q1 = No
  and a lower leg / foot ulcer → foot pulses (2); Q3 = No → venous features (3); Q4 = No → known
  diabetes (1). The pressure ulcer, arterial, venous and diabetic probable rules and the Urgent
  rules are unchanged.
- **Critical limb ischaemia handed to page 80.** This page asks claudication (needed for Q3
  anyway); page 80's `Diagnose possible critical limb ischaemia from muscle pain on exercise`,
  its gated `Check for critical limb ischaemia` (leg pain at rest, leg ulcer, gangrene of leg) and
  its probable rule take it from there. This page's own CLI probable rule, `Pain provoked by rest`
  and unsited `Gangrenous disorder` are removed. `Urgent: skin ulcer or non-healing wound with
  critical limb ischaemia` still fires on `(active (condition Critical lower limb ischemia))`.
  - **Fires more often:** page 80's red box counts an **ulcer** with exercise muscle pain as
    critical limb ischaemia; this page's red box names only pain at rest or gangrene, and sends
    claudication with a leg ulcer to "arterial ulcer likely" (not urgent). A claudicant with a leg
    ulcer can now be both arterial ulcer and critical limb ischaemia (Urgent). This was already
    possible before, since a leg ulcer opened page 80's tasks, which asked `Ulcer of lower
    extremity`.
  - **Fires less often:** gangrene not on the leg (e.g. a hand) with claudication no longer counts.

- **Reconciled** from two independent builds; base is build A, with B's wheelchair concept, B's narrower arterial-ulcer concept and B's ulcer/wound context on the critical limb ischaemia rule. See `reconcile.json`.

- **Presenting complaint** is `Skin ulcer` (disorder) or `Wound, non-healed` (morphologic abnormality). Neither is a recorded common symptom or warning sign, so the tasks fire only when one of them is recorded.
- **Red box, bullet 1:** "Infection" is encoded as `Infected ulcer of skin` or `Local infection of wound`. The parenthesis "(surrounding skin red/warm/swollen)" is read as how to recognise infection, not as separate criteria. The page's numbers are encoded exactly: systolic BP < 80, pulse > 100 (strict), temperature ≥ 38°C. "Confused" is `Acute confusion`. "Crepitus" is `Subcutaneous crepitus`, following the footnote ("under the skin").
- **Red box, bullet 2:** "critical limb ischaemia likely" is page 80's `probable` rule for `Critical lower limb ischemia` (see above). The urgent rule references `(active_condition …)`.
- **Flowchart:** each "X likely" is a `probable` rule. Each later rule requires every earlier question answered No, encoded with `(no X)`:
  - Q1 No: (not bedridden and not wheelchair-dependent) or no ulcer at any of the pressure sites.
  - Q2 Yes: an ulcer on the lower leg or the foot.
  - Q3 No: no claudication, no weak foot pulse and no absent foot pulse.
  - Q4 No: no hyperpigmentation, no varicose veins and no chronic leg swelling.
  So the rules are mutually exclusive, as on the page. One consequence: a negation fires only if the health worker answered "no" explicitly.
- **Pressure ulcer sites** come from the figure, which has no text. Its dots are read as: occiput, upper spine, scapulae, elbows, sacrum, hips, ankles and heels. Each site is `Skin ulcer` with a `finding_site`.
- "In wheelchair" is `Dependence on wheelchair` (finding).
- **Arterial ulcer** is `Ischemic ulcer of lower limb`, since the branch only covers lower leg/foot ulcers.
- "Reduced foot pulses" is `Weak arterial pulse` with `finding_site` `Foot structure`. "Absent" is `Foot pulse absent`.
- "Darkening of skin around ulcer" is `Hyperpigmentation of skin`. The "around ulcer" part is not expressed.
- There are no `measure` tasks. Glucose is a routine vital, and "check glucose 19" is a cross-reference in the No box.

## Could not model

- **The No-to-Q2 / No-to-Q5 box** (ask about trauma, surgery, rash, burn, cancer, radiation; test for diabetes, HIV, TB) is investigation and cross-references, so it is not encoded. Neither are routine care (→91), doctor review or referral (management). "If genital ulcer → 62" is a cross-reference.
- **"Cause uncertain"** has no diagnosis to express.
- **"Surrounding skin" and "around ulcer"** cannot be tied to the ulcer's location.

## SNOMED gaps

- **No FSN for "non-healing wound"** as a disorder or finding. Used `Wound, non-healed` (morphologic abnormality).
- **No "reduced foot pulse".** Used `Weak arterial pulse` + foot site (the other build used the broader `Abnormal foot pulse`).
- **No "ulcer of lower leg"** disorder at the right level. Used `Skin ulcer` + `Structure of lower limb from knee to ankle`.
- **No "Critical limb ischaemia"** without "lower". Used `Critical lower limb ischemia`, since the page's context is the legs.

## Checker issues left in place

- None.

## Questions for a clinician

- **Critical limb ischaemia vs arterial ulcer:** page 80 calls exercise muscle pain with an ulcer
  critical limb ischaemia (Urgent); this page calls exercise muscle pain with a leg ulcer an
  arterial ulcer (refer, not urgent). Which should win for a patient with a leg ulcer?

- **Pressure ulcer sites:** is the figure's dot list (occiput, upper spine, scapulae, elbows, sacrum, hips, ankles, heels) the intended set? Should the hip dots be the buttocks or the trochanters?
- **Infection (unsettled at reconciliation):** should infection also be recognised from the parenthetical signs alone, without a recorded infection diagnosis? The other build accepted any one of erythema, warm skin or swelling (unsited). If so, is one sign enough, or all three?
- **Chronic leg swelling:** `Swelling of lower limb` + `Chronic` is used; VHA's vocabulary more often uses `Leg swelling symptom` (a narrower, patient-reported concept). Which should it be?
- **Q3 wording:** should "muscle pain in legs/buttocks on exercise" alone (without reduced pulses) make an arterial ulcer likely? The page says "or", and that is what is encoded.
- **Venous and diabetic negations:** these rules need explicit "no" answers to the earlier questions. Is that acceptable, or should they fire without them?
