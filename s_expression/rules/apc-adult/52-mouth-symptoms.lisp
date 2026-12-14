;; Page 52 - Mouth symptoms
;; Red box: give urgent attention to the patient with mouth symptoms and any of the listed signs.
;; Sudden face/tongue swelling makes anaphylaxis possible; page 28's check task, probable and Urgent
;; rules take it from there ("check for anaphylaxis 28"), as on pages 49 and 82.
;; Approach: the first task asks only for each column's examination finding; a Yes opens that
;; column's follow-up questions.
(task
  "Check for urgent mouth symptom conditions"
  adult
  (or
    (clinical_finding (snomed_concept "Mouth symptoms" "finding"))
    (clinical_finding (finding_site (snomed_concept "Structure of mouth and/or pharynx" "body structure")))
  )
  (check_for
    (clinical_finding (snomed_concept "Unable to open mouth" "finding"))

    ;; Sudden face/tongue swelling: anaphylaxis possible (check for anaphylaxis 28)
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; Approach to the patient with mouth symptoms not needing urgent attention: "Ask about dry mouth ...
;; check for redness, white patches, blisters, ulcers or cracks"
(task
  "Check mouth for white patches, blisters, ulcers, cracks and dry mouth"
  adult
  (or
    (clinical_finding (snomed_concept "Mouth symptoms" "finding"))
    (clinical_finding (finding_site (snomed_concept "Structure of mouth and/or pharynx" "body structure")))
  )
  (check_for
    ;; White patches on cheeks, gums, tongue, palate: oral thrush likely
    (clinical_finding (snomed_concept "White patches on oral mucosa" "finding"))

    ;; Painful blisters on lips/mouth: herpes simplex likely
    (clinical_finding (snomed_concept "Blister" "morphologic abnormality") (finding_site (snomed_concept "Lip structure" "body structure")))
    (clinical_finding (snomed_concept "Blister" "morphologic abnormality") (finding_site (snomed_concept "Oral cavity structure" "body structure")))

    ;; Painful ulcer/s with central white patch: aphthous ulcer likely
    (clinical_finding (snomed_concept "Ulcer of mouth" "disorder"))

    ;; Red, cracked corners of mouth: angular cheilitis likely
    (clinical_finding (snomed_concept "Fissure" "morphologic abnormality") (finding_site (snomed_concept "Structure of angle of mouth" "body structure")))

    ;; Dry mouth
    (clinical_finding (snomed_concept "Xerostomia" "finding"))
  )
)
;; White patches: "If difficulty or pain on swallowing, oesophageal candida likely"
(task
  "Check for swallowing problems in oral white patches"
  adult
  (clinical_finding (snomed_concept "White patches on oral mucosa" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Difficulty swallowing" "finding"))
    (clinical_finding (snomed_concept "Swallowing painful" "finding"))
  )
)
;; Red, cracked corners of mouth: "If crusts and blisters around mouth, impetigo likely";
;; "If very itchy, contact dermatitis likely"
(task
  "Check for impetigo or contact dermatitis in cracked corners of mouth"
  adult
  (clinical_finding (snomed_concept "Fissure" "morphologic abnormality") (finding_site (snomed_concept "Structure of angle of mouth" "body structure")))
  (check_for
    (clinical_finding (snomed_concept "Crust" "morphologic abnormality") (finding_site (snomed_concept "Skin structure of perioral region of face" "body structure")))
    (clinical_finding (snomed_concept "Blister" "morphologic abnormality") (finding_site (snomed_concept "Skin structure of perioral region of face" "body structure")))
    (clinical_finding (snomed_concept "Itching" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
;; Dry mouth: "If thirst, urinary frequency, weight loss, check for diabetes 19"
(task
  "Check for diabetes features in dry mouth"
  adult
  (clinical_finding (snomed_concept "Xerostomia" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Increased thirst" "finding"))
    (clinical_finding (snomed_concept "Increased frequency of urination" "finding"))
    (clinical_finding (snomed_concept "Weight decreased" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable oral thrush (mouth symptoms page)"
  (diagnosis
    (snomed_concept "Candidiasis of mouth" "disorder")
    probable
  )
  adult
  (clinical_finding (snomed_concept "White patches on oral mucosa" "finding"))
)
(system_diagnosis_rule
  "Diagnose probable oesophageal candida (mouth symptoms page)"
  (diagnosis
    (snomed_concept "Candidiasis of esophagus" "disorder")
    probable
  )
  adult
  ;; Box sits under the white-patches column: white patches and difficulty or pain on swallowing
  (and (clinical_finding (snomed_concept "White patches on oral mucosa" "finding"))
       (or (clinical_finding (snomed_concept "Difficulty swallowing" "finding"))
           (clinical_finding (snomed_concept "Swallowing painful" "finding"))))
)
(system_diagnosis_rule
  "Diagnose probable herpes simplex (mouth symptoms page)"
  (diagnosis
    (snomed_concept "Herpes simplex" "disorder")
    probable
  )
  adult
  (or (clinical_finding (snomed_concept "Blister" "morphologic abnormality") (finding_site (snomed_concept "Lip structure" "body structure")))
      (clinical_finding (snomed_concept "Blister" "morphologic abnormality") (finding_site (snomed_concept "Oral cavity structure" "body structure"))))
)
(system_diagnosis_rule
  "Diagnose probable aphthous ulcer (mouth symptoms page)"
  (diagnosis
    (snomed_concept "Aphthous ulcer of mouth" "disorder")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Ulcer of mouth" "disorder"))
)
(system_diagnosis_rule
  "Diagnose probable angular cheilitis (mouth symptoms page)"
  (diagnosis
    (snomed_concept "Angular cheilitis" "disorder")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Fissure" "morphologic abnormality") (finding_site (snomed_concept "Structure of angle of mouth" "body structure")))
)
(system_diagnosis_rule
  "Diagnose probable impetigo around the mouth (mouth symptoms page)"
  (diagnosis
    (snomed_concept "Impetigo" "disorder")
    probable
  )
  adult
  ;; Red, cracked corners of mouth column: "If crusts and blisters around mouth, impetigo likely"
  (and (clinical_finding (snomed_concept "Fissure" "morphologic abnormality") (finding_site (snomed_concept "Structure of angle of mouth" "body structure")))
       (clinical_finding (snomed_concept "Crust" "morphologic abnormality") (finding_site (snomed_concept "Skin structure of perioral region of face" "body structure")))
       (clinical_finding (snomed_concept "Blister" "morphologic abnormality") (finding_site (snomed_concept "Skin structure of perioral region of face" "body structure"))))
)
(system_diagnosis_rule
  "Diagnose probable contact dermatitis at corners of mouth (mouth symptoms page)"
  (diagnosis
    (snomed_concept "Contact dermatitis" "disorder")
    probable
  )
  adult
  ;; Red, cracked corners of mouth column: "If very itchy, contact dermatitis likely"
  (and (clinical_finding (snomed_concept "Fissure" "morphologic abnormality") (finding_site (snomed_concept "Structure of angle of mouth" "body structure")))
       (clinical_finding (snomed_concept "Itching" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose possible diabetes from dry mouth (mouth symptoms page)"
  (diagnosis
    (snomed_concept "Diabetes mellitus" "disorder")
    possible
  )
  adult
  ;; Dry mouth column: "If thirst, urinary frequency, weight loss, check for diabetes 19"
  (and (clinical_finding (snomed_concept "Xerostomia" "finding"))
       (or (clinical_finding (snomed_concept "Increased thirst" "finding"))
           (clinical_finding (snomed_concept "Increased frequency of urination" "finding"))
           (clinical_finding (snomed_concept "Weight decreased" "finding"))))
)
;; Red box bullet 2: sudden face/tongue swelling and any of ..., check for anaphylaxis 28.
;; The swelling alone makes anaphylaxis possible; page 28 asks the features and exposures.
(system_diagnosis_rule
  "Diagnose possible anaphylaxis from mouth symptoms"
  (diagnosis
    (snomed_concept "Anaphylaxis" "disorder")
    possible
  )
  adult
  (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value"))))
)

(system_priority_evaluation
  "Urgent: mouth symptoms with inability to open mouth or anaphylaxis signs: unable to open mouth"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Mouth symptoms" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of mouth and/or pharynx" "body structure")))
    )
    (clinical_finding (snomed_concept "Unable to open mouth" "finding"))
  )
)
;; Anaphylaxis: no priority rule here. Page 28's Urgent rule on (active Anaphylaxis) decides.
