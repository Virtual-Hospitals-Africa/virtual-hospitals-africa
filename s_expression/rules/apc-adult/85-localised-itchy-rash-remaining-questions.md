# Page 85 – Localised itchy rash: remaining questions

Final build, reconciled from two independent builds (A and B); see `reconcile.json` for each
difference and why it was resolved that way.

## Decisions made

- **Gate, then follow up (2026-12-13).**
  - **Entry.** The page opens on `(and (clinical_finding Itching) (clinical_finding Eruption of
    skin) (no (clinical_finding Generalized rash)))`. Page 82 asks every skin complaint about any
    rash and about a generalised rash, and "None of the above" records the No; so itching with a
    rash that is not generalised opens this page, mirroring page 86 (itching + no rash) and page 84
    (itching + generalised rash). Before, one 28-item task opened on `Pruritic rash`, which no task
    asks for. A recorded `Pruritic rash` still satisfies `Itching` and `Eruption of skin`.
  - **First task** (4 items, down from 28): burrows, dry skin, dark round macules, and the
    flowchart's first question, red itchy bumps.
  - **Scabies and eczema hand off to page 84** ("likely → 84"). Page 85 asks only the key finding
    (burrows, `Xeroderma`); page 84's site follow-ups and probable rules open on itching + any rash +
    that finding, so they serve this page too. Page 85's own scabies and eczema probable rules were
    removed (one probable rule per disorder). Their wording changes: scabies no longer needs
    "very itchy" (`Itching` + `Severe`) and takes the sites on the red bumps (page 84's form), not on
    the burrows; eczema takes `Xeroderma` plus `Scaly skin` at a site, not `Scaly skin` + `Dry` at a
    site.
  - **Fixed drug eruption**: a Yes to dark round macules opens "after ingestion of a medication?"
    (1 item). It stays a probable rule here; page 88 has its own in the drug-rash context, with the
    same macule question.
  - **Yes/No chain.** A Yes to red itchy bumps opens the insect-bites box questions (blisters,
    darkening, yellow crusts; 3 items). A No opens "is the rash on the feet?" (1). Feet Yes opens the
    tinea pedis question (6); feet No opens psoriasis / pityriasis rosea / tinea corporis (7).
  - **Insect bites is shared with page 84** ("insect bites likely → 85"): page 84 asks the same red
    bumps question, and this page's probable rule and follow-up need only itching and the bumps.
- **The red box is a pointer only** ("Check if the patient needs urgent attention ↻ 82"). There is
  no priority evaluation on this page.
- **Red bumps** are encoded as `Papule of skin` + `Red color`, the same question page 84 asks.
- **Scabies** is encoded as `Infestation caused by Sarcoptes scabiei var hominis`, because no
  "Scabies" FSN exists (page 84's rule).
- **Feet** is `Eruption of skin` at `Skin structure of foot`. Its No opens the head/face/trunk/limbs
  question: the page's other site.
- **Fixed drug eruption** is `Macule of skin` with `Dark color` and `Round shape` qualifiers +
  `Exposure to … Drug or medicament` (the gold-standard exposure form). The time order ("after
  ingestion") isn't modelled.
- **Insect bites likely** is itching + red papules. Blistering and darkening are optional ("may
  have") and are used only for papular urticaria.
- **Papular urticaria and impetigo** sit inside the insect-bites box, so both require the insect-bite
  evidence plus their own feature. For papular urticaria that is a blister of skin or
  `Post-inflammatory hyperpigmentation` ("heals with darkened skin"); for impetigo it is a yellow
  crust. Papular urticaria is encoded as `Prurigo simplex`, its SNOMED synonym.
- **No-branch diagnoses** (psoriasis, pityriasis rosea, tinea) are **asked** only after the No to
  red itchy bumps and the feet answer, but their probable rules don't require those answers, so a
  finding recorded some other way still counts. The tinea pedis findings carry their own foot sites.
- **Pityriasis rosea** is a herald patch (`Skin lesion` + `Large` + `Annular shape` on the skin of
  the chest or back) **and** `Oval shaped lesion` + `Multiple` + `Small`.
- **Tinea pedis** is a fissure in skin, peeling or scaly skin of the interdigital web of the foot,
  **or** `Scaly skin` + `Thickened` on the sole, heel or border of the foot ("sides of feet" means
  both borders).
- **Optional features aren't encoded:** "often on knees, elbows, lower back, scalp" and "may have
  pitted nails" (psoriasis); "typically followed within 2 weeks" and "may have Christmas tree
  pattern on back" (pityriasis rosea); "usually occurs in crops" (insect bites); "often start as
  itchy patches with red edges" (fixed drug eruption); "slow-growing" (tinea corporis).

## Could not model

- **Fires less often (2026-12-13):** the psoriasis, pityriasis rosea and tinea questions are no
  longer asked of a patient with red itchy bumps, and tinea pedis is asked only when the rash is on
  the feet (psoriasis etc. only when it is not). That follows the arrows. A patient with both a foot
  rash and a body rash is asked only the feet question.
- **"Rash on scalp → 95"**: routing only. Nothing sends scalp rashes to page 95.
- **Pityriasis rosea timing.** "Typically followed within 2 weeks by smaller, oval, scaly patches"
  can't be encoded, because the language can't compare the onsets of two findings. The rule
  therefore fires somewhat more often than the page intends. "Fine scale in centre", "scaly" (for
  the oval patches) and the Christmas-tree pattern aren't encoded either.
- **Tinea corporis.** "Slow-growing" and "clear in centre" have no concepts, so the rule fires more
  often than intended. "Raised edges" is approximated by a raised annular lesion.
- **Time order and course:** "after ingestion of a medication" and "heals with darkened skin" are
  encoded without their time element.
- **"Very itchy" (scabies)** is no longer required: page 84's scabies rule, which this page now
  hands off to, needs itching, burrows and red bumps at a listed site (**more often**).
- **"Localised"** is a No to `Generalized rash`, not a concept of its own.
- **"Ask where rash started and how it progressed. Look at distribution…"** is an examination
  instruction. Its content is carried by the site-specific findings.
- **Pointers and management aren't encoded:** nails ↻ 97, surrounding skin red/warm/swollen or
  yellow crusts ↻ 93, → 84, → 88, → 93, advice, medicines, HIV and diabetes tests, referral, and
  "If diagnosis uncertain, discuss/refer".

## SNOMED gaps

- `Scabies` (disorder) isn't an FSN; used `Infestation caused by Sarcoptes scabiei var hominis`.
- `Papular urticaria` (disorder) isn't an FSN; used `Prurigo simplex`, which has it as a synonym.
- `Rash` (finding) and `Itchy rash` don't exist; the entry is `Itching` + `Eruption of skin`
  (`Pruritic rash` (disorder) is a descendant of both).
- `Dry skin` (finding) doesn't exist; used `Xeroderma` (disorder), as page 84 does.
- No "rash on feet" concept; used `Eruption of skin` at `Skin structure of foot`.
- Herald patch, silvery scale, ring of scale, raised edge and central clearing have no concepts;
  used qualifiers on `Skin lesion` / `Scaly skin`.
- `Thickened skin` (finding) doesn't exist; used `Scaly skin` + `Thickened`.
- `Patch` (morphologic abnormality) doesn't exist.
- `Back structure` doesn't exist; used `Skin structure of back`.
- Every body site was confirmed with `exists`: Structure of interdigital web of foot, Skin structure
  of chest, Skin structure of back, Skin structure of foot, Skin structure of sole of foot, Skin
  structure of heel and Skin structure of border of foot.

## Checker issues left in place

- None.

## Questions for a clinician

- Is "red itchy bumps" (itching + red papules) too broad for "insect bites likely"? It overlaps
  scabies, which also has red papules, so both diagnoses can fire together. Should insect bites
  require something more, such as no burrows?
- Should the No-branch diagnoses (psoriasis, pityriasis rosea, tinea) require the absence of red
  itchy bumps in their rules, as well as in when they are asked?
- Is "rash on the feet?" the right single question for "check site of rash", given a rash on both
  the feet and the body then only gets the tinea pedis question?
- Should the pityriasis rosea rule fire on a herald patch plus multiple small oval lesions alone,
  without the 2-week sequence?
- Should the psoriasis rule also accept pitted nails? The page says "check nails" but also "may have
  pitted nails". As written, pitted nails aren't checked for.
- Should impetigo be diagnosed from yellow crusts alone, outside the insect-bite context? The tinea
  box also mentions yellow crusts (→ 93) but doesn't say "impetigo likely".
- Is `Prurigo simplex` the concept VHA wants for papular urticaria?
- "Healed with darkening of skin" is encoded as `Post-inflammatory hyperpigmentation`; the other
  build used the broader `Hyperpigmentation of skin`. Is the specific concept right for papular
  urticaria?
