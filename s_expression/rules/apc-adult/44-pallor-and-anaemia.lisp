;; Page 44 - Pallor and anaemia
;; See 44-pallor-and-anaemia-flowchart.md. Red-box items that are already recorded are not asked
;; again: pulse, RR and SBP (vitals), dizzy/faint (Dizziness, a common symptom), chest pain (warning
;; sign).
(task
  "Check for urgent pallor/anaemia conditions"
  adult
  ;; Pallor = pale conjunctiva or palms. No SNOMED concept for pale palms: Pale complexion (VHA vocabulary)
  ;; and Pale discoloration of entire skin of body (synonym "Abnormal pallor skin of body") stand in for skin pallor
  (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
      (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
      (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
      (clinical_finding (snomed_concept "Anemia" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Shock" "disorder"))
    (clinical_finding (snomed_concept "Palpitations" "finding"))

    (clinical_finding (snomed_concept "Leg swelling symptom" "finding"))
    (clinical_finding (snomed_concept "Jaundice" "finding"))

    ;; Black or bloody stools
    (clinical_finding (snomed_concept "Melena" "disorder"))
    (clinical_finding (snomed_concept "Hematochezia" "finding"))

    ;; Widespread/easy bruising
    (clinical_finding (snomed_concept "Easy bruising" "finding"))

    ;; Purple/red rash that does not disappear with pressure
    (clinical_finding (snomed_concept "Purpuric rash" "disorder"))
  )
)
;; "If fever now or in past 3 days, and in a malaria area in past 3 months, malaria likely 39".
;; Same question and concept as page 39, so an answer there shows as answered here.
(task
  "Check for malaria area exposure in pallor/anaemia with fever"
  adult
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (active (condition (snomed_concept "Fever" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "History of travel with high risk of exposure to communicable disease" "situation"))
  )
)
(system_diagnosis_rule
  "Diagnose probable malaria in pallor/anaemia"
  (diagnosis
    (snomed_concept "Malaria" "disorder")
    probable
  )
  adult
  ;; "If fever now or in past 3 days, and in a malaria area in past 3 months, malaria likely"
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (active (condition (snomed_concept "Fever" "finding")))
    (clinical_finding (snomed_concept "History of travel with high risk of exposure to communicable disease" "situation"))
    (<= (onset (clinical_finding (snomed_concept "History of travel with high risk of exposure to communicable disease" "situation"))) (time_ago 3 months))
  )
)
;; Hb < 6: not representable (no haemoglobin observable/unit)

(system_priority_evaluation
  "Urgent: pallor/anaemia with pulse, function ≥ 100 bpm"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
  )
)

(system_priority_evaluation
  "Urgent: pallor/anaemia with respiratory rate ≥ 30 bpm"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (>= (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
  )
)
;; Shock/SBP < 80, as written on this page
(system_priority_evaluation
  "Urgent: pallor/anaemia with shock"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (clinical_finding (snomed_concept "Shock" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: pallor/anaemia with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: pallor/anaemia with dizziness"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (clinical_finding (snomed_concept "Dizziness" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: pallor/anaemia with chest pain"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (clinical_finding (snomed_concept "Chest pain" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: pallor/anaemia with palpitations"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (clinical_finding (snomed_concept "Palpitations" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: pallor/anaemia with leg swelling symptom"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (clinical_finding (snomed_concept "Leg swelling symptom" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: pallor/anaemia with jaundice"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (clinical_finding (snomed_concept "Jaundice" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: pallor/anaemia with melena"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (clinical_finding (snomed_concept "Melena" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: pallor/anaemia with hematochezia"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (clinical_finding (snomed_concept "Hematochezia" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: pallor/anaemia with easy bruising"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (clinical_finding (snomed_concept "Easy bruising" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: pallor/anaemia with purpuric rash"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Pale complexion" "finding"))
        (clinical_finding (snomed_concept "Pale conjunctiva" "finding"))
        (clinical_finding (snomed_concept "Pale discoloration of entire skin of body" "finding"))
        (clinical_finding (snomed_concept "Anemia" "disorder")))
    (clinical_finding (snomed_concept "Purpuric rash" "disorder"))
  )
)
