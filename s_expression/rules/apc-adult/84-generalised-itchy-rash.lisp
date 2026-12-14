;; Page 84 - Generalised itchy rash
;; Red box is pointer-only ("Check if the patient needs urgent attention 82"): no priority evaluation on this page.
;; Entry: page 82 asks every skin complaint about a generalised rash; with itching, a Yes opens this page.
;; The first task asks only each picture's key finding. Scabies and eczema have site questions, asked
;; only once their key finding (burrows, dry skin) is a Yes; those follow-ups also serve page 85, whose
;; scabies and eczema bullets point here. Insect bites hand off to page 85, drug rash to page 88.
(task
  "Check for causes of generalised itchy rash"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Generalized rash" "disorder")))
  (check_for
    ;; Insect bites (-> 85): red itchy crops of bumps. Page 85's "red itchy bumps" question, same wording
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Red color" "qualifier value")))

    ;; Scabies: burrows (a Yes opens the site question)
    (clinical_finding (snomed_concept "Burrows in skin" "disorder"))

    ;; Papular pruritic eruption: hyperpigmented bumps (a Yes opens the bumps question)
    (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder"))

    ;; Eczema: dry skin (a Yes opens the site question)
    (clinical_finding (snomed_concept "Xeroderma" "disorder"))

    ;; Urticaria: very itchy, red, raised wheals that appear suddenly
    (clinical_finding (snomed_concept "Wheal" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))

    ;; Drug rash: diffuse red rash, appeared within 3 months of starting a new medication. Page 88 asks
    ;; for the new medication on every generalised rash too, so the nurse sees it once.
    (clinical_finding (snomed_concept "Erythematous rash" "disorder") (qualifier (snomed_concept "Diffuse" "qualifier value")))
    (clinical_finding (snomed_concept "New medication commenced" "finding"))
  )
)
;; "Small red bumps and burrows in webspaces of fingers, axillae, waist and genitals" (also page 85's
;; scabies bullet, which points here)
(task
  "Check for scabies sites in itchy rash with burrows"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Eruption of skin" "disorder"))
       (clinical_finding (snomed_concept "Burrows in skin" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Structure of interdigital web of hand" "body structure")))
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Axillary region structure" "body structure")))
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Structure of waist region of trunk" "body structure")))
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Genital structure" "body structure")))
  )
)
;; "Hyperpigmented, itchy bumps on limbs, trunk or face"
(task
  "Check for bumps in hyperpigmented generalised itchy rash"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Generalized rash" "disorder"))
       (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Limb structure" "body structure")))
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Trunk structure" "body structure")))
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Face structure" "body structure")))
  )
)
;; "Patches of dry, scaly, itchy skin on wrists, ankles, inside elbows or behind knees" (also page 85's
;; eczema bullet, which points here)
(task
  "Check for eczema sites in itchy rash with dry skin"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Eruption of skin" "disorder"))
       (clinical_finding (snomed_concept "Xeroderma" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Wrist region structure" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Ankle region structure" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Antecubital region structure" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Popliteal region structure" "body structure")))
  )
)
;; Insect bites likely -> 85: page 85's "Diagnose probable insect bites" covers this page's banner too.
(system_diagnosis_rule
  "Diagnose probable scabies (itchy rash)"
  (diagnosis
    (snomed_concept "Infestation caused by Sarcoptes scabiei var hominis" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Eruption of skin" "disorder"))
       (clinical_finding (snomed_concept "Burrows in skin" "disorder"))
       (or (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Structure of interdigital web of hand" "body structure")))
           (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Axillary region structure" "body structure")))
           (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Structure of waist region of trunk" "body structure")))
           (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Genital structure" "body structure")))
       )
  )
)
(system_diagnosis_rule
  "Diagnose probable papular pruritic eruption (generalised itchy rash)"
  (diagnosis
    (snomed_concept "Papular pruritic eruption of skin due to human immunodeficiency virus infection" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Generalized rash" "disorder"))
       (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder"))
       (or (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Limb structure" "body structure")))
           (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Trunk structure" "body structure")))
           (clinical_finding (snomed_concept "Papule of skin" "disorder") (finding_site (snomed_concept "Face structure" "body structure")))
       )
  )
)
(system_diagnosis_rule
  "Diagnose probable eczema (itchy rash)"
  (diagnosis
    (snomed_concept "Eczema" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Eruption of skin" "disorder"))
       (clinical_finding (snomed_concept "Xeroderma" "disorder"))
       (or (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Wrist region structure" "body structure")))
           (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Ankle region structure" "body structure")))
           (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Antecubital region structure" "body structure")))
           (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Popliteal region structure" "body structure")))
       )
  )
)
(system_diagnosis_rule
  "Diagnose probable urticaria (generalised itchy rash)"
  (diagnosis
    (snomed_concept "Urticaria" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Generalized rash" "disorder"))
       (clinical_finding (snomed_concept "Wheal" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; "Drug rash likely -> 88": page 88's severity task opens on a probable drug rash as well as a possible one.
(system_diagnosis_rule
  "Diagnose probable drug rash (generalised itchy rash)"
  (diagnosis
    (snomed_concept "Eruption caused by drug" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (clinical_finding (snomed_concept "Generalized rash" "disorder"))
       (clinical_finding (snomed_concept "Erythematous rash" "disorder") (qualifier (snomed_concept "Diffuse" "qualifier value")))
       (<= (onset (clinical_finding (snomed_concept "New medication commenced" "finding"))) (time_ago 3 months))
  )
)
