;; Page 22 - Wheeze/tight chest
;; See 22-wheeze-tight-chest-flowchart.md for the decision nodes behind each rule.
(task
  "Check for wheeze/tight chest severity and causes"
  adult
  (or (clinical_finding (snomed_concept "Wheezing" "finding"))
      (clinical_finding (snomed_concept "Tight chest" "finding")))
  (check_for
    ;; Red box, life threatening: unable to talk, drowsy or confused
    (clinical_finding (snomed_concept "Unable to speak" "finding"))
    (clinical_finding (snomed_concept "Drowsy" "finding"))
    (clinical_finding (snomed_concept "Acute confusion" "finding"))

    ;; Red box, severe: unable to talk in full sentences, agitated
    (clinical_finding (snomed_concept "Unable to complete a sentence in one breath" "finding"))
    (clinical_finding (snomed_concept "Feeling agitated" "finding"))

    ;; Difficulty breathing worse on lying flat: heart failure possible. Page 23's
    ;; "Check for heart failure" asks about leg swelling and decides "heart failure likely"
    (clinical_finding (snomed_concept "Orthopnea" "finding"))

    ;; Sudden wheeze/tight chest: anaphylaxis possible ("check for anaphylaxis 28"). Page 28's
    ;; "Check for anaphylaxis" asks the itch/rash, swelling, BP, dizziness/collapse, abdominal pain,
    ;; vomiting and allergen questions and decides
    (clinical_finding (snomed_concept "Wheezing" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Tight chest" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
(task
  "Check for wheeze in tight chest"
  adult
  ;; Silent chest = tight chest but no wheeze, so a patient with tight chest is examined for wheeze
  (clinical_finding (snomed_concept "Tight chest" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Wheezing" "finding"))
  )
)
(task
  "Measure PEFR in wheeze/tight chest"
  adult
  (or (clinical_finding (snomed_concept "Wheezing" "finding"))
      (clinical_finding (snomed_concept "Tight chest" "finding")))
  ;; PEFR is expressed as a percentage of the predicted normal value (footnote 2)
  (measure (measurement (snomed_concept "Recorded/predicted peak expiratory flow rate ratio" "observable entity") %))
)
;; "If difficulty breathing worse on lying flat and leg swelling ... heart failure likely": Orthopnea
;; makes heart failure possible (page 23's "Diagnose possible heart failure from breathlessness lying
;; flat"), and page 23's follow-up and probable rule take it from there. The other branch ("patient
;; >= 50 years with first episode of wheeze/tight chest") needs age, which the language cannot
;; express; see remaining questions.
(system_diagnosis_rule
  "Diagnose possible anaphylaxis from sudden wheeze/tight chest"
  (diagnosis
    (snomed_concept "Anaphylaxis" "disorder")
    possible
  )
  adult
  ;; "If sudden wheeze/tight chest and any of: generalised itch/rash, face/tongue swelling,
  ;; BP < 90/60, dizziness/collapse, abdominal pain, vomiting or exposure to possible allergen,
  ;; check for anaphylaxis 28". Sudden wheeze/tight chest is the gate; page 28's check task asks
  ;; the features, and a No to all of them makes anaphylaxis improbable.
  (or (clinical_finding (snomed_concept "Wheezing" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Tight chest" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value"))))
)

(system_priority_evaluation
  "Emergency: life-threatening wheeze/tight chest: pulse, function < 50 bpm"
  adult
  Emergency
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (< (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 50)
  )
)

(system_priority_evaluation
  "Emergency: life-threatening wheeze/tight chest: unable to speak"
  adult
  Emergency
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (clinical_finding (snomed_concept "Unable to speak" "finding"))
  )
)

(system_priority_evaluation
  "Emergency: life-threatening wheeze/tight chest: tight chest and no wheezing"
  adult
  Emergency
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (clinical_finding (snomed_concept "Tight chest" "finding"))
    (no (clinical_finding (snomed_concept "Wheezing" "finding")))
  )
)

(system_priority_evaluation
  "Emergency: life-threatening wheeze/tight chest: recorded/predicted peak expiratory flow rate ratio < 33 %"
  adult
  Emergency
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (< (measurement (snomed_concept "Recorded/predicted peak expiratory flow rate ratio" "observable entity") %) 33)
  )
)

(system_priority_evaluation
  "Emergency: life-threatening wheeze/tight chest: drowsy"
  adult
  Emergency
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (clinical_finding (snomed_concept "Drowsy" "finding"))
  )
)

(system_priority_evaluation
  "Emergency: life-threatening wheeze/tight chest: acute confusion"
  adult
  Emergency
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: severe wheeze/tight chest: hemoglobin saturation with oxygen < 90 %"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (< (measurement (snomed_concept "Hemoglobin saturation with oxygen" "observable entity") %) 90)
  )
)

(system_priority_evaluation
  "Urgent: severe wheeze/tight chest: respiratory rate > 30 bpm"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (> (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
  )
)

(system_priority_evaluation
  "Urgent: severe wheeze/tight chest: pulse, function > 120 bpm"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (> (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 120)
  )
)

(system_priority_evaluation
  "Urgent: severe wheeze/tight chest: unable to complete a sentence in one breath"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (clinical_finding (snomed_concept "Unable to complete a sentence in one breath" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: severe wheeze/tight chest: recorded/predicted peak expiratory flow rate ratio < 60 %"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (< (measurement (snomed_concept "Recorded/predicted peak expiratory flow rate ratio" "observable entity") %) 60)
  )
)

(system_priority_evaluation
  "Urgent: severe wheeze/tight chest: feeling agitated"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Tight chest" "finding")))
    (clinical_finding (snomed_concept "Feeling agitated" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: wheeze/tight chest"
  adult
  Urgent
  ;; "Give urgent attention to the patient with wheeze/tight chest" (the header applies to every
  ;; patient with the complaint, including mild or moderate episodes)
  (or (clinical_finding (snomed_concept "Wheezing" "finding"))
      (clinical_finding (snomed_concept "Tight chest" "finding")))
)
