# Page 81 – Foot symptoms: remaining questions

Reconciled final build from builders A and B (see `reconcile.json`).

## Decisions made

- **Gate, then follow up (2026-12-13).** Open items went from 11 + 19 to 8 + 5 + 1 + 1 (the last
  three only for generalised foot pain, heel pain or foot deformity):
  - **Red box handed to page 80.** `Finding of foot region` is a descendant of `Finding of lower
    limb`, and `Foot structure` of `Lower limb structure` (checked in the local database), so every
    foot complaint already opened page 80's red-box task, which asked the same items in leg terms.
    The foot versions are descendants of page 80's concepts (`Foot pain` < `Pain in lower limb`,
    `Ulcer of foot` < `Ulcer of lower extremity`, `Gangrene of foot` < `Gangrenous disorder`,
    `Injury of foot` < `Injury of lower limb`, `Peripheral pulse absent` < `Absent pulse`), so page
    80's possible, probable and Urgent rules fire for them. This page's urgent task (11 items),
    its fracture, acute and critical limb ischaemia probable rules and its three Urgent rules are
    removed. Page 80's acute and critical limb ischaemia follow-ups are gated on a possible
    diagnosis.
  - **Fires less often:** a recorded generic `Traumatic injury` (not sited to the leg or foot)
    with unable to weight-bear no longer makes a fracture probable here; page 80 needs `Injury of
    lower limb`, which its task asks. Fracture is now `Fracture of lower limb` (page 80) rather
    than `Fracture of bone`.
  - Approach: generalised foot pain opens the neuropathy/PVD question, heel pain opens "worse on
    walking", foot deformity opens "bony lump at base of big toe".
  - Tinea pedis "thickened scaly skin on soles/heels/sides" is now thick **and** scaly skin at
    `Skin structure of foot` (2 items instead of 6). **Fires more often:** thick scaly skin on the
    top of the foot also counts.
- **Presenting complaint.** "Foot symptoms" is not a recorded common symptom or warning sign. The
  tasks use `(clinical_finding "Finding of foot region")`, whose descendants (Foot pain, Heel pain,
  Numbness of foot, Ulcer of foot, Gangrene of foot, Tinea pedis, Deformity of foot …) match. Foot
  pain alone was rejected because it would miss non-pain complaints.
- **Tinea pedis:** cracks / peeling / scaly skin at Structure of interdigital space of foot, OR
  Thick skin AND Scaly skin at Skin structure of foot.
- **Peripheral neuropathy:** generalised foot pain (Foot pain + Generalized) AND any of Burning
  feet, Paresthesia of foot (pins/needles), Numbness of foot. Diagnosis concept `Peripheral nerve
  disease` (no FSN "Peripheral neuropathy").
- **Peripheral vascular disease:** generalised foot pain AND muscle pain at lower limb or buttock.
  The PVD box does not say "on exercise", so claudication is not used there.
- **Plantar fasciitis:** Heel pain AND Pain aggravated by walking.
- **Bunion:** Deformity of foot AND Bony swelling of toe joint at First metatarsophalangeal joint
  structure ("bony lump at base of big toe"). "May have callus, redness or ulcer" is optional and
  not required. Diagnosis concept `Hallux valgus AND bunion`.
- No `measure` task: the page asks for no measurement in its triage/diagnostic logic (light-prick
  sensation and foot pulses appear only in the diabetes/PVD foot-at-risk review box).

## Could not model

- **"following injury"** (injury before inability to bear weight): co-occurrence only (page 80).
- **"Sudden severe foot pain at rest"** is asked by page 80 as sudden severe **leg** pain at rest;
  a health worker who reads "leg" narrowly may answer No for foot-only pain.
- **"Constant" and "worse at night"** (neuropathy): not encoded. Fires more often than the page
  intends.
- **"Localised" pain** (plantar fasciitis, bunion): not required as a qualifier; the specific
  findings (heel pain, deformity with bony swelling) carry the branch. Fires more often.
- **"Worse on starting walking"**: encoded as Pain aggravated by walking; "on starting" (first
  steps) is lost. Fires more often.
- **"Ensure that shoes fit properly"** (localised pain): management.
- **Joint check → page 77** (walk, sit, stand with arms folded): routing to another page; no rule.
- **Diabetes/PVD foot at risk** (callus, corns, cracks, ulcers, deformity, abnormal light-prick
  sensation, absent/reduced pulses → review more frequently) and the daily foot-care advice:
  review and management, out of scope for this pass.

## SNOMED gaps

- **Pallor of the leg**: no pallor/pale concept for limb skin (`Pallor`, `Pale skin`, `Pallor of
  skin` do not exist; `Pale complexion` is face-specific). Page 80 uses `White discoloration of
  skin` at `Lower limb structure`.
- **Peripheral neuropathy** (disorder): not an FSN. Substitute: `Peripheral nerve disease`.
- **Bunion** (disorder): not an FSN. Substitute: `Hallux valgus AND bunion` (a descendant of
  `Swelling of first metatarsophalangeal joint of hallux`, the FSN `exists` suggests).
- **"Worse at night" / "nocturnal"** qualifier: only `Night time` exists, which means "at night",
  not "worse at night"; not used.
- **"Thickened skin"**: not an FSN; `Thick skin` (finding) used.
- No "acute limb ischaemia" FSN at limb level without side; `Acute lower limb ischemia` used.
- All finding_site body structures were checked with `snomed exists`.

## Checker issues left in place

- None.

## Questions for a clinician

- Is `Intermittent claudication` an acceptable reading of "muscle pain in legs or buttocks on
  exercise", including buttock claudication?
- Should the PVD branch ("foot pain with muscle pain in legs or buttocks") require exertional pain
  (claudication), as the red-box CLI item does?
- Is it acceptable that the foot red box is asked in page 80's leg terms (see Decisions made)?
- Is thick, scaly skin anywhere on the foot (not only soles, heels, sides) acceptable for tinea
  pedis?
- Is requiring generalised foot pain for peripheral neuropathy right, or should numbness/burning of
  the feet alone suffice?
- Should the bunion rule also require (localised) foot pain, since it sits under "Localised pain"?
- Does the app record "Finding of foot region" descendants for the presenting complaint (e.g. foot
  pain), so these rules fire? Should VHA add a foot complaint to the common symptoms?
