;; Page 89 - Skin lump/s
;; Gate, then follow up: the page sorts lumps by what they look like. The first task asks only the
;; headline of each column (a mole, a painful lump, papules, purple/brown lumps, acne lesions); each
;; headline opens that column's remaining features. A lump beneath the skin (the complaint itself)
;; opens the epidermoid cyst / lipoma questions.
(task
  "Check for skin lump/s features"
  adult
  (or (clinical_finding (snomed_concept "Mass of skin" "finding"))
      (clinical_finding (snomed_concept "Mass of subcutaneous tissue" "finding")))
  (check_for
    ;; Mole (red box: refer same week)
    (clinical_finding (snomed_concept "Melanocytic nevus" "disorder"))

    ;; Painful lump: opens the boil/abscess features
    (clinical_finding (snomed_concept "Pain of skin" "finding"))

    ;; Papules: open the wart, molluscum and red-papule (acne) features
    (clinical_finding (snomed_concept "Papule of skin" "disorder"))

    ;; Purple/brown lumps: Kaposi's sarcoma
    (clinical_finding (snomed_concept "Mass of skin" "finding") (qualifier (snomed_concept "Purple color" "qualifier value")))
    (clinical_finding (snomed_concept "Mass of skin" "finding") (qualifier (snomed_concept "Brown color" "qualifier value")))

    ;; Acne: pustules, nodules and blackheads (red papules are asked with the papules)
    (clinical_finding (snomed_concept "Pustule" "disorder"))
    (clinical_finding (snomed_concept "Skin nodule" "disorder"))
    (clinical_finding (snomed_concept "Comedone" "disorder"))
  )
)
;; "If painful, firm, red, warm lump which softens in the centre to discharge pus, boil/abscess likely"
(task
  "Check for boil or abscess in a painful skin lump"
  adult
  (and (or (clinical_finding (snomed_concept "Mass of skin" "finding"))
           (clinical_finding (snomed_concept "Mass of subcutaneous tissue" "finding")))
       (clinical_finding (snomed_concept "Pain of skin" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Mass of skin" "finding") (qualifier (snomed_concept "Firm" "qualifier value")))
    (clinical_finding (snomed_concept "Redness of skin over lesion" "finding"))
    (clinical_finding (snomed_concept "Temperature of skin over lesion warm" "finding"))
    (clinical_finding (snomed_concept "Fluctuant" "finding"))
    (clinical_finding (snomed_concept "Skin discharge" "finding"))
  )
)
;; Papule columns: warts (round, raised, rough), molluscum (small, central dimple), acne (red papules)
(task
  "Check papule features (skin lump/s)"
  adult
  (clinical_finding (snomed_concept "Papule of skin" "disorder"))
  (check_for
    ;; Warts: round, raised papules with rough surfaces
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Round shape" "qualifier value")) (qualifier (snomed_concept "Raised" "qualifier value")))
    (clinical_finding (snomed_concept "Rough skin" "finding"))

    ;; Molluscum contagiosum: small pearly bumps with central dimples
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Small" "qualifier value")))
    (clinical_finding (snomed_concept "Skin dimple" "finding"))

    ;; Acne: red papules
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Red color" "qualifier value")))
  )
)
;; Molluscum: "Does not involve palms/soles", asked once small dimpled papules are recorded
(task
  "Check palms and soles for molluscum contagiosum (skin lump/s)"
  adult
  (and (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Small" "qualifier value")))
       (clinical_finding (snomed_concept "Skin dimple" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Palm (region) structure" "body structure")))
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Structure of sole of foot" "body structure")))
  )
)
;; Kaposi's sarcoma: "Painless, purple/brown lumps on skin"
(task
  "Check for Kaposi's sarcoma in purple or brown skin lumps"
  adult
  (or (clinical_finding (snomed_concept "Mass of skin" "finding") (qualifier (snomed_concept "Purple color" "qualifier value")))
      (clinical_finding (snomed_concept "Mass of skin" "finding") (qualifier (snomed_concept "Brown color" "qualifier value"))))
  (check_for
    (clinical_finding (snomed_concept "Mass of skin" "finding") (qualifier (snomed_concept "Painless" "qualifier value")))
  )
)
;; "Smooth, well defined lump beneath skin": epidermoid cyst (round, firm) or lipoma (soft, painless)
(task
  "Check for epidermoid cyst or lipoma in a lump beneath the skin"
  adult
  (clinical_finding (snomed_concept "Mass of subcutaneous tissue" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Mass of subcutaneous tissue" "finding") (qualifier (snomed_concept "Smooth" "qualifier value")) (qualifier (snomed_concept "Well defined" "qualifier value")))
    (clinical_finding (snomed_concept "Mass of subcutaneous tissue" "finding") (qualifier (snomed_concept "Round shape" "qualifier value")) (qualifier (snomed_concept "Firm" "qualifier value")))
    (clinical_finding (snomed_concept "Mass of subcutaneous tissue" "finding") (qualifier (snomed_concept "Soft" "qualifier value")) (qualifier (snomed_concept "Painless" "qualifier value")))
  )
)
(task
  "Check for mole features needing same-week referral (skin lump/s)"
  adult
  (clinical_finding (snomed_concept "Melanocytic nevus" "disorder"))
  (check_for
    ;; Is irregular in shape or colour
    (clinical_finding (snomed_concept "Irregular outline of pigmented skin lesion" "disorder"))
    (clinical_finding (snomed_concept "Mixed color of pigmented skin lesion" "disorder"))

    ;; Changed in size, shape or colour
    (clinical_finding (snomed_concept "Change in skin lesion" "finding"))
    (clinical_finding (snomed_concept "Changing shape of pigmented skin lesion" "disorder"))
    (clinical_finding (snomed_concept "Changing color of pigmented skin lesion" "disorder"))

    ;; Bleeds easily / Itches
    (clinical_finding (snomed_concept "Bleeds easily" "finding"))
    (clinical_finding (snomed_concept "Itching of pigmented skin lesion" "disorder"))
  )
)
(task
  "Measure width of mole (skin lump/s)"
  adult
  (clinical_finding (snomed_concept "Melanocytic nevus" "disorder"))
  (measure
    (measurement (snomed_concept "Lesion size, largest dimension" "observable entity") mm)
  )
)
(system_diagnosis_rule
  "Diagnose probable boil (skin lump/s)"
  (diagnosis
    (snomed_concept "Furuncle" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Pain of skin" "finding"))
       (clinical_finding (snomed_concept "Mass of skin" "finding") (qualifier (snomed_concept "Firm" "qualifier value")))
       (clinical_finding (snomed_concept "Redness of skin over lesion" "finding"))
       (clinical_finding (snomed_concept "Temperature of skin over lesion warm" "finding"))
       (clinical_finding (snomed_concept "Fluctuant" "finding"))
       (clinical_finding (snomed_concept "Skin discharge" "finding")))
)
(system_diagnosis_rule
  "Diagnose probable skin abscess (skin lump/s)"
  (diagnosis
    (snomed_concept "Abscess of skin and/or subcutaneous tissue" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Pain of skin" "finding"))
       (clinical_finding (snomed_concept "Mass of skin" "finding") (qualifier (snomed_concept "Firm" "qualifier value")))
       (clinical_finding (snomed_concept "Redness of skin over lesion" "finding"))
       (clinical_finding (snomed_concept "Temperature of skin over lesion warm" "finding"))
       (clinical_finding (snomed_concept "Fluctuant" "finding"))
       (clinical_finding (snomed_concept "Skin discharge" "finding")))
)
(system_diagnosis_rule
  "Diagnose probable warts (skin lump/s)"
  (diagnosis
    (snomed_concept "Viral wart of skin and/or mucous membrane caused by human papillomavirus" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Round shape" "qualifier value")) (qualifier (snomed_concept "Raised" "qualifier value")))
       (clinical_finding (snomed_concept "Rough skin" "finding")))
)
(system_diagnosis_rule
  "Diagnose probable molluscum contagiosum (skin lump/s)"
  (diagnosis
    (snomed_concept "Infection of skin caused by Molluscum contagiosum" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Small" "qualifier value")))
       (clinical_finding (snomed_concept "Skin dimple" "finding"))
       (no (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Palm (region) structure" "body structure"))))
       (no (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Structure of sole of foot" "body structure")))))
)
(system_diagnosis_rule
  "Diagnose probable Kaposi's sarcoma (skin lump/s)"
  (diagnosis
    (snomed_concept "Kaposi's sarcoma" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Mass of skin" "finding") (qualifier (snomed_concept "Painless" "qualifier value")))
       (or (clinical_finding (snomed_concept "Mass of skin" "finding") (qualifier (snomed_concept "Purple color" "qualifier value")))
           (clinical_finding (snomed_concept "Mass of skin" "finding") (qualifier (snomed_concept "Brown color" "qualifier value")))))
)
(system_diagnosis_rule
  "Diagnose probable epidermoid cyst (skin lump/s)"
  (diagnosis
    (snomed_concept "Epidermoid cyst of skin" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Mass of subcutaneous tissue" "finding") (qualifier (snomed_concept "Smooth" "qualifier value")) (qualifier (snomed_concept "Well defined" "qualifier value")))
       (clinical_finding (snomed_concept "Mass of subcutaneous tissue" "finding") (qualifier (snomed_concept "Round shape" "qualifier value")) (qualifier (snomed_concept "Firm" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose probable lipoma (skin lump/s)"
  (diagnosis
    (snomed_concept "Lipoma" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Mass of subcutaneous tissue" "finding") (qualifier (snomed_concept "Smooth" "qualifier value")) (qualifier (snomed_concept "Well defined" "qualifier value")))
       (clinical_finding (snomed_concept "Mass of subcutaneous tissue" "finding") (qualifier (snomed_concept "Soft" "qualifier value")) (qualifier (snomed_concept "Painless" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose probable acne (skin lump/s)"
  (diagnosis
    (snomed_concept "Acne" "disorder")
    probable
  )
  adult
  (or (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Red color" "qualifier value")))
      (clinical_finding (snomed_concept "Pustule" "disorder"))
      (clinical_finding (snomed_concept "Skin nodule" "disorder"))
      (clinical_finding (snomed_concept "Comedone" "disorder")))
)

(system_priority_evaluation
  "Urgent: mole needing same-week referral (skin lump/s): irregular outline of pigmented skin lesion"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Melanocytic nevus" "disorder"))
    (clinical_finding (snomed_concept "Irregular outline of pigmented skin lesion" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: mole needing same-week referral (skin lump/s): mixed color of pigmented skin lesion"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Melanocytic nevus" "disorder"))
    (clinical_finding (snomed_concept "Mixed color of pigmented skin lesion" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: mole needing same-week referral (skin lump/s): change in skin lesion"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Melanocytic nevus" "disorder"))
    (clinical_finding (snomed_concept "Change in skin lesion" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: mole needing same-week referral (skin lump/s): changing shape of pigmented skin lesion"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Melanocytic nevus" "disorder"))
    (clinical_finding (snomed_concept "Changing shape of pigmented skin lesion" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: mole needing same-week referral (skin lump/s): changing color of pigmented skin lesion"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Melanocytic nevus" "disorder"))
    (clinical_finding (snomed_concept "Changing color of pigmented skin lesion" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: mole needing same-week referral (skin lump/s): lesion size, largest dimension > 6 mm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Melanocytic nevus" "disorder"))
    (> (measurement (snomed_concept "Lesion size, largest dimension" "observable entity") mm) 6)
  )
)

(system_priority_evaluation
  "Urgent: mole needing same-week referral (skin lump/s): bleeds easily"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Melanocytic nevus" "disorder"))
    (clinical_finding (snomed_concept "Bleeds easily" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: mole needing same-week referral (skin lump/s): itching of pigmented skin lesion"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Melanocytic nevus" "disorder"))
    (clinical_finding (snomed_concept "Itching of pigmented skin lesion" "disorder"))
  )
)
