;; Page 85 - Localised itchy rash
;; Red box: "Check if the patient needs urgent attention 82" is a pointer only (see page 82); no priority evaluation here.
;; Entry: page 82 asks every skin complaint about any rash (Eruption of skin) and a generalised rash.
;; Itching with a rash, and a No to the generalised rash, opens this page.
;; The bullets' key findings and the first flowchart question are asked first. Each later question is
;; its own task, opened by the answer before it (see 85-localised-itchy-rash-flowchart.md).
;; Scabies and eczema ("-> 84") are asked by their key finding only: page 84's follow-ups and rules
;; take them from there.
(task
  "Check for causes of localised itchy rash"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Eruption of skin" "disorder"))
       (no (clinical_finding (snomed_concept "Generalized rash" "disorder"))))
  (check_for
    ;; Scabies likely -> 84: burrows (page 84 asks the sites)
    (clinical_finding (snomed_concept "Burrows in skin" "disorder"))

    ;; Eczema likely -> 84: dry skin (page 84 asks the sites)
    (clinical_finding (snomed_concept "Xeroderma" "disorder"))

    ;; Fixed drug eruption -> 88: dark coloured round macules (a Yes asks about medication)
    (clinical_finding (snomed_concept "Macule of skin" "disorder") (qualifier (snomed_concept "Dark color" "qualifier value")) (qualifier (snomed_concept "Round shape" "qualifier value")))

    ;; "Are there red itchy bumps that may have blistered or healed with darkening of skin?"
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Red color" "qualifier value")))
  )
)
;; "... after ingestion of a medication ..., fixed drug eruption likely"
(task
  "Check for medication in dark round macules"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
       (clinical_finding (snomed_concept "Macule of skin" "disorder") (qualifier (snomed_concept "Dark color" "qualifier value")) (qualifier (snomed_concept "Round shape" "qualifier value"))))
  (check_for
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Drug or medicament" "substance"))
  )
)
;; Red itchy bumps = Yes: insect bites likely. "If blisters/heals with darkened skin, papular urticaria
;; likely." "If yellow crusts, impetigo likely." (Page 84's insect bites banner points here too.)
(task
  "Check for papular urticaria or impetigo in insect bites"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Red color" "qualifier value"))))
  (check_for
    (clinical_finding (snomed_concept "Blister of skin" "disorder"))
    (clinical_finding (snomed_concept "Post-inflammatory hyperpigmentation" "disorder"))
    (clinical_finding (snomed_concept "Crust on skin" "finding") (qualifier (snomed_concept "Yellow color" "qualifier value")))
  )
)
;; Red itchy bumps = No: "Check site of rash" (feet, or head/face/trunk/limbs)
(task
  "Check site of localised itchy rash"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Eruption of skin" "disorder"))
       (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
       (no (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Red color" "qualifier value")))))
  (check_for
    (clinical_finding (snomed_concept "Eruption of skin" "disorder") (finding_site (snomed_concept "Skin structure of foot" "body structure")))
  )
)
;; Site = feet: "Cracks, peeling or scaly lesions between toes, or thickened scaly skin on soles/heels/sides of feet"
(task
  "Check for tinea pedis in localised itchy rash on feet"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
       (no (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Red color" "qualifier value"))))
       (clinical_finding (snomed_concept "Eruption of skin" "disorder") (finding_site (snomed_concept "Skin structure of foot" "body structure"))))
  (check_for
    (clinical_finding (snomed_concept "Fissure in skin" "disorder") (finding_site (snomed_concept "Structure of interdigital web of foot" "body structure")))
    (clinical_finding (snomed_concept "Peeling of skin" "finding") (finding_site (snomed_concept "Structure of interdigital web of foot" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Structure of interdigital web of foot" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Thickened" "qualifier value")) (finding_site (snomed_concept "Skin structure of sole of foot" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Thickened" "qualifier value")) (finding_site (snomed_concept "Skin structure of heel" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Thickened" "qualifier value")) (finding_site (snomed_concept "Skin structure of border of foot" "body structure")))
  )
)
;; Site = head, face, trunk or limbs (not feet): psoriasis, pityriasis rosea, tinea corporis
(task
  "Check for psoriasis, pityriasis rosea or tinea corporis in localised itchy rash"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Eruption of skin" "disorder"))
       (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
       (no (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Red color" "qualifier value"))))
       (no (clinical_finding (snomed_concept "Eruption of skin" "disorder") (finding_site (snomed_concept "Skin structure of foot" "body structure")))))
  (check_for
    ;; Psoriasis: well-defined, raised plaques covered with silvery scale
    (clinical_finding (snomed_concept "Skin plaque" "disorder") (qualifier (snomed_concept "Well defined" "qualifier value")) (qualifier (snomed_concept "Raised" "qualifier value")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Silver color" "qualifier value")))

    ;; Pityriasis rosea: one large ring on chest/back (herald patch), then smaller, oval patches
    (clinical_finding (snomed_concept "Skin lesion" "disorder") (qualifier (snomed_concept "Large" "qualifier value")) (qualifier (snomed_concept "Annular shape" "qualifier value")) (finding_site (snomed_concept "Skin structure of chest" "body structure")))
    (clinical_finding (snomed_concept "Skin lesion" "disorder") (qualifier (snomed_concept "Large" "qualifier value")) (qualifier (snomed_concept "Annular shape" "qualifier value")) (finding_site (snomed_concept "Skin structure of back" "body structure")))
    (clinical_finding (snomed_concept "Oval shaped lesion" "finding") (qualifier (snomed_concept "Multiple" "qualifier value")) (qualifier (snomed_concept "Small" "qualifier value")))

    ;; Tinea corporis: lesion/s with raised edges / ring of scale
    (clinical_finding (snomed_concept "Skin lesion" "disorder") (qualifier (snomed_concept "Annular shape" "qualifier value")) (qualifier (snomed_concept "Raised" "qualifier value")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Annular shape" "qualifier value")))
  )
)
;; Scabies likely -> 84 and eczema likely -> 84: page 84's "Diagnose probable scabies (itchy rash)"
;; and "Diagnose probable eczema (itchy rash)" cover this page.
(system_diagnosis_rule
  "Diagnose probable fixed drug eruption (localised itchy rash)"
  (diagnosis
    (snomed_concept "Fixed drug eruption" "disorder")
    probable
  )
  adult
  ;; "dark coloured round macules ... after ingestion of a medication"
  (and (clinical_finding (snomed_concept "Macule of skin" "disorder") (qualifier (snomed_concept "Dark color" "qualifier value")) (qualifier (snomed_concept "Round shape" "qualifier value")))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Drug or medicament" "substance")))
)
(system_diagnosis_rule
  "Diagnose probable insect bites (itchy rash)"
  (diagnosis
    (snomed_concept "Insect bite - wound" "disorder")
    probable
  )
  adult
  ;; Q = Yes: "red itchy bumps" (blistering / darkening optional: "may have"). Page 84's banner
  ;; ("red itchy crops of bumps ..., insect bites likely -> 85") asks the same question.
  (and (clinical_finding (snomed_concept "Itching" "finding"))
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Red color" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose probable papular urticaria (localised itchy rash)"
  (diagnosis
    (snomed_concept "Prurigo simplex" "disorder")
    probable
  )
  adult
  ;; Insect bites box: "If blisters/heals with darkened skin, papular urticaria likely" (Prurigo simplex = papular urticaria)
  (and (clinical_finding (snomed_concept "Itching" "finding"))
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Red color" "qualifier value")))
    (or (clinical_finding (snomed_concept "Blister of skin" "disorder"))
      (clinical_finding (snomed_concept "Post-inflammatory hyperpigmentation" "disorder"))))
)
(system_diagnosis_rule
  "Diagnose probable impetigo (localised itchy rash)"
  (diagnosis
    (snomed_concept "Impetigo" "disorder")
    probable
  )
  adult
  ;; Insect bites box: "If yellow crusts, impetigo likely"
  (and (clinical_finding (snomed_concept "Itching" "finding"))
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Red color" "qualifier value")))
    (clinical_finding (snomed_concept "Crust on skin" "finding") (qualifier (snomed_concept "Yellow color" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose probable psoriasis (localised itchy rash)"
  (diagnosis
    (snomed_concept "Psoriasis" "disorder")
    probable
  )
  adult
  ;; Q = No, head/face/trunk/limbs: "Well-defined, raised plaques covered with silvery scale"
  (and (clinical_finding (snomed_concept "Skin plaque" "disorder") (qualifier (snomed_concept "Well defined" "qualifier value")) (qualifier (snomed_concept "Raised" "qualifier value")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Silver color" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose probable pityriasis rosea (localised itchy rash)"
  (diagnosis
    (snomed_concept "Pityriasis rosea" "disorder")
    probable
  )
  adult
  ;; Q = No: one large ring on chest/back (herald patch), followed by smaller, oval, scaly patches
  (and (or (clinical_finding (snomed_concept "Skin lesion" "disorder") (qualifier (snomed_concept "Large" "qualifier value")) (qualifier (snomed_concept "Annular shape" "qualifier value")) (finding_site (snomed_concept "Skin structure of chest" "body structure")))
      (clinical_finding (snomed_concept "Skin lesion" "disorder") (qualifier (snomed_concept "Large" "qualifier value")) (qualifier (snomed_concept "Annular shape" "qualifier value")) (finding_site (snomed_concept "Skin structure of back" "body structure"))))
    (clinical_finding (snomed_concept "Oval shaped lesion" "finding") (qualifier (snomed_concept "Multiple" "qualifier value")) (qualifier (snomed_concept "Small" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose probable tinea corporis (localised itchy rash)"
  (diagnosis
    (snomed_concept "Tinea corporis" "disorder")
    probable
  )
  adult
  ;; Q = No: "Slow-growing lesion/s with raised edges/ring of scale, clear in centre"
  (or (clinical_finding (snomed_concept "Skin lesion" "disorder") (qualifier (snomed_concept "Annular shape" "qualifier value")) (qualifier (snomed_concept "Raised" "qualifier value")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Annular shape" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose probable tinea pedis (localised itchy rash)"
  (diagnosis
    (snomed_concept "Tinea pedis" "disorder")
    probable
  )
  adult
  ;; Q = No, feet: "Cracks, peeling or scaly lesions between toes, or thickened scaly skin on soles/heels/sides of feet"
  (or (clinical_finding (snomed_concept "Fissure in skin" "disorder") (finding_site (snomed_concept "Structure of interdigital web of foot" "body structure")))
    (clinical_finding (snomed_concept "Peeling of skin" "finding") (finding_site (snomed_concept "Structure of interdigital web of foot" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Structure of interdigital web of foot" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Thickened" "qualifier value")) (finding_site (snomed_concept "Skin structure of sole of foot" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Thickened" "qualifier value")) (finding_site (snomed_concept "Skin structure of heel" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Thickened" "qualifier value")) (finding_site (snomed_concept "Skin structure of border of foot" "body structure"))))
)
