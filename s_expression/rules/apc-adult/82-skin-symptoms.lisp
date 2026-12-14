;; Page 82 - Skin symptoms
;; Red box: only the findings that make each diagnosis possible are asked here. Each possible
;; diagnosis brings its own follow-up questions and its own probable/priority rules:
;;   anaphylaxis -> page 28, serious drug reaction -> page 88, meningococcal disease -> below,
;;   mpox -> page 40.
(task
  "Check for urgent skin symptom conditions"
  adult
  (or (clinical_finding (snomed_concept "Skin finding" "finding"))
      (clinical_finding (snomed_concept "Itching" "finding"))
      (clinical_finding (finding_site (snomed_concept "Skin structure" "body structure"))))
  (check_for
    ;; Sudden generalised itch/rash or face/tongue swelling: anaphylaxis possible (check for anaphylaxis 28)
    (clinical_finding (snomed_concept "Generalized pruritus" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Generalized rash" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))

    ;; Diffuse rash: page 88 asks about a new medication, which makes a drug rash possible
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))

    ;; Any rash (routing tree: itch with rash -> 84/85, itch with no rash -> 86). A No here, with
    ;; itching, opens page 86's questions
    (clinical_finding (snomed_concept "Eruption of skin" "disorder"))

    ;; Purple/red rash: meningococcal disease possible
    (clinical_finding (snomed_concept "Purpuric rash" "disorder"))
    (clinical_finding (snomed_concept "Non-blanching rash" "disorder"))
  )
)
;; Red box bullet 2: "Purple/red rash with any of: ... meningococcal disease likely"
(task
  "Check for meningococcal disease"
  adult
  (diagnosis (snomed_concept "Meningococcal infectious disease" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Stiff neck" "finding"))
    (clinical_finding (snomed_concept "Drowsy" "finding"))
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
    (clinical_finding (snomed_concept "Headache" "finding"))
  )
  ;; None of these (and temperature < 38) means meningococcal disease is improbable
  rules_out_diagnosis
)
;; Red box bullet 1: page 28's check task, probable rule and Urgent rule take it from here
(system_diagnosis_rule
  "Diagnose possible anaphylaxis from skin symptoms"
  (diagnosis
    (snomed_concept "Anaphylaxis" "disorder")
    possible
  )
  adult
  (or (clinical_finding (snomed_concept "Generalized pruritus" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Generalized rash" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose possible meningococcal disease from purple/red rash"
  (diagnosis
    (snomed_concept "Meningococcal infectious disease" "disorder")
    possible
  )
  adult
  (or (clinical_finding (snomed_concept "Purpuric rash" "disorder"))
      (clinical_finding (snomed_concept "Non-blanching rash" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose probable meningococcal disease from purple/red rash"
  (diagnosis
    (snomed_concept "Meningococcal infectious disease" "disorder")
    probable
  )
  adult
  (and
    (or (clinical_finding (snomed_concept "Purpuric rash" "disorder"))
        (clinical_finding (snomed_concept "Non-blanching rash" "disorder"))
    )
    (or (clinical_finding (snomed_concept "Stiff neck" "finding"))
        (clinical_finding (snomed_concept "Drowsy" "finding"))
        (clinical_finding (snomed_concept "Acute confusion" "finding"))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
        (clinical_finding (snomed_concept "Headache" "finding"))
    )
  )
)
;; Approach box: "If unexplained rash or lesion/s ... and >= 1 of ...: consider mpox 40".
;; Nothing is asked for this here: the systemic features are common symptoms or temperature,
;; already recorded. Page 40's tasks take it from here.
(system_diagnosis_rule
  "Diagnose possible mpox from skin symptoms"
  (diagnosis
    (snomed_concept "Monkeypox" "disorder")
    possible
  )
  adult
  (and
    (or (clinical_finding (snomed_concept "Eruption of skin" "disorder"))
        (clinical_finding (snomed_concept "Skin lesion" "disorder"))
        (clinical_finding (snomed_concept "Lesion of genitalia" "disorder"))
        (clinical_finding (snomed_concept "Skin lesion" "disorder") (finding_site (snomed_concept "Anal structure" "body structure")))
        (clinical_finding (snomed_concept "Lesion of rectum" "disorder"))
        (clinical_finding (snomed_concept "Oral lesion" "disorder"))
        (clinical_finding (snomed_concept "Lesion of eye" "disorder"))
    )
    (or (clinical_finding (snomed_concept "Headache" "finding"))
        (clinical_finding (snomed_concept "Backache" "finding"))
        (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
        (clinical_finding (snomed_concept "Muscle pain" "finding"))
        (clinical_finding (snomed_concept "Lymphadenopathy" "disorder"))
        (> (measurement (snomed_concept "Body temperature" "observable entity") °C) 38.5)
        (clinical_finding (snomed_concept "Fatigue" "finding"))
        (clinical_finding (snomed_concept "Sore throat" "finding"))
        (clinical_finding (snomed_concept "Nasal congestion" "finding"))
        (clinical_finding (snomed_concept "Cough" "finding"))
    )
  )
)

(system_priority_evaluation
  "Urgent: skin symptoms with meningococcal disease likely"
  adult
  Urgent
  (active (condition (snomed_concept "Meningococcal infectious disease" "disorder")))
)
