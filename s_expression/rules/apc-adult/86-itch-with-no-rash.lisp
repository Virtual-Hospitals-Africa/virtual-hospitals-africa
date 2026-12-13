;; Page 86 - Itch with no rash
;; Red box is a pointer only ("Check if the patient needs urgent attention 82"): no priority evaluation here.
;; "Confirm there is no rash" is the trigger: page 82 asks about any rash (Eruption of skin) for every
;; skin complaint, and a No there, with itching, opens this page's questions.
;; The flowchart is a chain of questions, each asked only on the previous one's No, so each question
;; is its own task opened by the No before it: a Yes ends the chain at that "likely" box.
(task
  "Check for very dry skin in itch with no rash"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (no (clinical_finding (snomed_concept "Eruption of skin" "disorder"))))
  (check_for
    ;; Is the skin very dry?
    (clinical_finding (snomed_concept "Severe dry skin" "disorder"))
  )
)
(task
  "Check for new medication in itch with no rash"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (no (clinical_finding (snomed_concept "Eruption of skin" "disorder")))
       ;; Is the skin very dry? = No
       (no (clinical_finding (snomed_concept "Severe dry skin" "disorder"))))
  (check_for
    ;; Did the patient start any new medication in the weeks before the itch started?
    (clinical_finding (snomed_concept "New medication commenced" "finding"))
  )
)
(task
  "Check for yellow skin or eyes in itch with no rash"
  adult
  (and (clinical_finding (snomed_concept "Itching" "finding"))
       (no (clinical_finding (snomed_concept "Eruption of skin" "disorder")))
       ;; Is the skin very dry? = No
       (no (clinical_finding (snomed_concept "Severe dry skin" "disorder")))
       ;; New medication? = No
       (no (clinical_finding (snomed_concept "New medication commenced" "finding"))))
  (check_for
    ;; If yellow skin/eyes, jaundice likely
    (clinical_finding (snomed_concept "Yellow skin" "finding"))
    (clinical_finding (snomed_concept "Scleral icterus" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable dry skin in itch with no rash"
  (diagnosis
    (snomed_concept "Xeroderma" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Itching" "finding"))
    (no (clinical_finding (snomed_concept "Eruption of skin" "disorder")))
    ;; Is the skin very dry? = Yes
    (clinical_finding (snomed_concept "Severe dry skin" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose probable medication side-effect in itch with no rash"
  (diagnosis
    (snomed_concept "Adverse reaction caused by drug" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Itching" "finding"))
    (no (clinical_finding (snomed_concept "Eruption of skin" "disorder")))
    ;; Is the skin very dry? = No
    (no (clinical_finding (snomed_concept "Severe dry skin" "disorder")))
    ;; New medication in the weeks before the itch started? = Yes
    (clinical_finding (snomed_concept "New medication commenced" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable jaundice in itch with no rash"
  (diagnosis
    (snomed_concept "Jaundice" "finding")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Itching" "finding"))
    (no (clinical_finding (snomed_concept "Eruption of skin" "disorder")))
    ;; Is the skin very dry? = No
    (no (clinical_finding (snomed_concept "Severe dry skin" "disorder")))
    ;; New medication? = No
    (no (clinical_finding (snomed_concept "New medication commenced" "finding")))
    ;; If yellow skin/eyes, jaundice likely
    (or (clinical_finding (snomed_concept "Yellow skin" "finding"))
        (clinical_finding (snomed_concept "Scleral icterus" "finding")))
  )
)
