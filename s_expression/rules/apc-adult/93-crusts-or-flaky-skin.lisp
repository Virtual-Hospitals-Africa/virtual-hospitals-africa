;; Page 93 - Crusts or flaky skin
;; Red box is a pointer only: "Check if the patient needs urgent attention 82" (triage lives on page 82).
;; "Are there crusts or flaky skin?" is the gate: crusts open the impetigo questions, flaky skin the
;; seborrhoeic dermatitis, psoriasis and eczema questions. Dry, itchy flaky skin opens the eczema sites.
(task
  "Check for impetigo in crusts on skin"
  adult
  (clinical_finding (snomed_concept "Crust on skin" "finding"))
  (check_for
    ;; "Blisters which dry to form yellow crusts"
    (clinical_finding (snomed_concept "Crust on skin" "finding") (qualifier (snomed_concept "Yellow color" "qualifier value")))
    (clinical_finding (snomed_concept "Blister of skin" "disorder"))
  )
)
(task
  "Check for causes of flaky skin"
  adult
  (clinical_finding (snomed_concept "Scaly skin" "finding"))
  (check_for
    ;; Seborrhoeic dermatitis: red/pink scaly patches with fine, greasy scales
    (clinical_finding (snomed_concept "Erythema" "finding"))
    (clinical_finding (snomed_concept "Greasy skin" "finding"))

    ;; Psoriasis: well-defined, raised plaques covered with silvery scale
    (clinical_finding (snomed_concept "Skin plaque" "disorder") (qualifier (snomed_concept "Well defined" "qualifier value")) (qualifier (snomed_concept "Raised" "qualifier value")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Silver color" "qualifier value")))

    ;; Eczema: patches of dry, scaly, itchy skin (sites asked below)
    (clinical_finding (snomed_concept "Xeroderma" "disorder"))
    (clinical_finding (snomed_concept "Itching of skin" "finding"))
  )
)
;; Eczema: "... on wrists, ankles, inside elbows or behind knees", asked once the flaky skin is dry and itchy
(task
  "Check eczema sites in dry, itchy flaky skin"
  adult
  (and (clinical_finding (snomed_concept "Scaly skin" "finding"))
       (clinical_finding (snomed_concept "Xeroderma" "disorder"))
       (clinical_finding (snomed_concept "Itching of skin" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Skin structure of wrist region" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Skin structure of ankle" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Skin structure of antecubital fossa" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Skin structure of popliteal fossa" "body structure")))
  )
)
(system_diagnosis_rule
  "Diagnose probable impetigo (crusts or flaky skin)"
  (diagnosis
    (snomed_concept "Impetigo" "disorder")
    probable
  )
  adult
  ;; Crusts branch: "Blisters which dry to form yellow crusts"
  (and (clinical_finding (snomed_concept "Blister of skin" "disorder"))
       (clinical_finding (snomed_concept "Crust on skin" "finding") (qualifier (snomed_concept "Yellow color" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose probable seborrhoeic dermatitis (crusts or flaky skin)"
  (diagnosis
    (snomed_concept "Seborrheic dermatitis" "disorder")
    probable
  )
  adult
  ;; Flaky skin branch: "Red/pink scaly patches with fine, greasy scales"
  (and (clinical_finding (snomed_concept "Scaly skin" "finding"))
       (clinical_finding (snomed_concept "Erythema" "finding"))
       (clinical_finding (snomed_concept "Greasy skin" "finding")))
)
(system_diagnosis_rule
  "Diagnose probable psoriasis (crusts or flaky skin)"
  (diagnosis
    (snomed_concept "Psoriasis" "disorder")
    probable
  )
  adult
  ;; Flaky skin branch: "Well-defined, raised plaques covered with silvery scale"
  (and (clinical_finding (snomed_concept "Skin plaque" "disorder") (qualifier (snomed_concept "Well defined" "qualifier value")) (qualifier (snomed_concept "Raised" "qualifier value")))
       (clinical_finding (snomed_concept "Scaly skin" "finding") (qualifier (snomed_concept "Silver color" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose probable eczema (crusts or flaky skin)"
  (diagnosis
    (snomed_concept "Eczema" "disorder")
    probable
  )
  adult
  ;; Flaky skin branch: "Patches of dry, scaly, itchy skin on wrists, ankles, inside elbows or behind knees"
  (and (or (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Skin structure of wrist region" "body structure")))
           (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Skin structure of ankle" "body structure")))
           (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Skin structure of antecubital fossa" "body structure")))
           (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Skin structure of popliteal fossa" "body structure"))))
       (clinical_finding (snomed_concept "Xeroderma" "disorder"))
       (clinical_finding (snomed_concept "Itching of skin" "finding")))
)
