# Page 64 – Abnormal vaginal discharge: remaining questions

## Decisions made

- **Gate, then follow up (2026-12-13).** The first list went from 23 items to 9, and the rest
  moved into small tasks that open only on the answer the page draws them from:
  - **Yes/No tree, one question per task.** The first list asks only "sexually active?". A Yes
    opens "lower abdominal pain or pain on moving the cervix?"; No to both opens the itchy/vulval
    candidiasis question. A No opens the vulval question; No to all three vulval signs opens "pain
    on moving the cervix?"; a No to that opens the cervical signs. So a sexually active patient is
    never asked about the cervix twice, and nobody is asked the cervical signs unless the page
    reaches them.
  - **Peritonitis signs** (guarding, rigidity, rebound tenderness) are asked only when
    `Abdominal pain` is recorded. That is an adult warning sign (Urgent), already asked at triage,
    and peritonitis without abdominal pain is not something a nurse would be examining for. A
    patient with peritonitis signs but no recorded abdominal pain is therefore no longer asked
    (**less often**). It is safe for priority: abdominal pain alone is already Urgent through the
    warning sign, and every page 64 priority is Urgent.
  - **The `Peritonitis` item** is dropped from the list; its Urgent rule is now
    `(active (condition Peritonitis))`, which pages 56 and 57 diagnose as probable from guarding or
    rigidity.
  - **Missed/overdue period** is one item, `Missed period`; `Menstrual period late` is dropped
    (neither concept is under the other, and "missed/overdue" is one question on the page).
  - **Recent delivery** is now `Postpartum state` (was `Delivery finding` + `Recent`), the same
    concept page 73 asks and page 182's trigger, so a Yes opens the postnatal red box and is
    answered once across pages 64 and 73.
  - **9 items, one over the limit.** Every item is a red-box sign except "sexually active?", the
    root of the approach tree. `Pregnancy` is also a required brief-history question, so in
    practice it is already answered and 8 new questions remain. No red-box sign was dropped to
    reach 8.
- **Trigger.** The check_for task and the urgent rule are triggered by `Vaginal discharge` (finding).
  It is not a recorded common symptom or warning sign, so the rules only fire once a health worker
  records it.
- **Shock/SBP < 80** is encoded as `(or Shock (< SBP 80))` on this page only, per the all-pages
  decision. Footnote 1 ("If SBP < 80, pulse ≥ 100, respiratory rate > 30, confusion/restlessness,
  weakness, shock likely") is not expanded into a shock definition.
- **Pulse > 100** is strict, as the red box writes it.
- **Recent delivery/TOP/miscarriage**: `Postpartum state` (see above), and
  `Induced termination of pregnancy` and `Miscarriage`, each with the `Recent` qualifier. A recent
  TOP also opens page 176's post-TOP review.
- **Pregnant or missed/overdue period**: `Pregnancy` or `Missed period`.
- **Peritonitis (guarding, rigidity, rebound tenderness)** is encoded as an `or` of an active
  `Peritonitis` and the three listed signs, each its own Urgent rule.
- **"Treat for X" read as probable X**, as the gold standard does for "Treat for anaphylaxis":
  cervicitis (`Inflammation of cervix`), bacterial vaginosis, vaginal candidiasis
  (`Candidiasis of vagina`) and LAP syndrome (`Female pelvic inflammatory disease`).
- **"Assess for UTI → 69"** is read as "consider UTI": a possible diagnosis of
  `Urinary tract infectious disease`.
- **LAP syndrome** comes from both paths that reach "pain on moving the cervix = Yes". These are
  sexually active, or not sexually active with a vulva that is not red, scratched or inflamed.
- **Bacterial vaginosis** covers the whole path "not sexually active → not curd-like/vulva not
  red, scratched or inflamed". The page starts BV treatment there before the speculum examination,
  and the later branches add treatment on top of it.
- The diagnosis rules do not require the absence of the red-box items ("not needing urgent
  attention"). This follows the gold standard, and the urgent priority is evaluated separately.
- **Itchy discharge** is `Pruritus of vagina` (disorder), a precoordinated concept.
- **Pain on moving the cervix** is `Pain on movement of cervix` (finding).
- Cervical redness and swelling and vulval scratch marks use `finding_site` on a
  general finding (Erythema, Swelling, Scratch marks), because there is no
  precoordinated concept. All body structures were checked with `snomed exists`.

## Could not model

- **"In the last 3 months"** (sexual activity): the finding `Sexually active` is taken as current.
  The rules fire more often than the page intends for someone who was sexually active more than
  3 months ago. An onset comparison would mean "became sexually active within 3 months", which is
  wrong.
- **"Curd-like" discharge**: no concept, so it is left out. Both candidiasis branches fire less
  often than intended, because a curd-like discharge with normal vulva is not caught. On the
  not-sexually-active path, such a patient falls to bacterial vaginosis instead.
- The HIV testing, PrEP and "assess and advise ↻ 62" steps, as well as all drugs, partner
  notification, return and referral advice, are management.

## SNOMED gaps

- Curd-like vaginal discharge: none found ("curd" only finds substances; `Finding of consistency
  of vaginal discharge` has only `Leukorrhea` as a child).
- Lower abdominal pain (LAP) syndrome: no concept; `Female pelvic inflammatory disease` used.
- Sexually active in the last 3 months: only "last month", "last six months" and "last year"
  exist; `Sexually active` used.
- Overdue period: no concept covering both missed and late periods; `Missed period` used for both.
- Cervicitis: no FSN "Cervicitis"; `Inflammation of cervix` used.

## Checker issues left in place

- None. (The earlier `Scratch marks` artefact no longer appears with the current checker.)
- The first list has 9 items, one over the limit: see "Gate, then follow up" above.

## Questions for a clinician

- Is `Female pelvic inflammatory disease` an acceptable diagnosis for "LAP syndrome"? Or should
  the syndromic endpoint stay undiagnosed?
- Should the syndromic "Treat for …" endpoints be `probable` diagnoses, or only `possible`?
- Is "discharge itchy" better recorded as `Pruritus of vagina` (used) or `Pruritus of vulva`?
- In the not-sexually-active branch, should a patient with an itchy (not curd-like, no vulval
  signs) discharge go to candidiasis? The page lists itch only on the sexually-active branch; the
  encoding follows that.
- "Recent" for TOP/miscarriage has no time window on the page; how recent is meant (e.g. 6
  weeks)? Recent delivery is now `Postpartum state` (6 weeks): is that right?
- Is it acceptable to examine for guarding, rigidity and rebound tenderness only when abdominal
  pain is recorded?
- Should a recorded sexual-activity finding carry a time window, so that "in the last 3 months"
  can be checked?
