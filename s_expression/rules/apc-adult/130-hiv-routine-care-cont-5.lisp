;; Page 130 - HIV: Routine care (cont. 5)
;; STEP 4. Check if there is a reason to delay ART (see 130-hiv-routine-care-cont-5-flowchart.md)

;; Red box: danger signs that delay ART. Already recorded, so not asked here: respiratory rate and
;; pulse (vitals), confusion (the consciousness assessment's "Confused" = Clouded consciousness),
;; unable to walk (the mobility assessment), seizures, coughing blood and aggression (warning signs).
(task
  "Check for HIV: danger signs before starting ART"
  adult
  (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
  (check_for
    (clinical_finding (snomed_concept "Dependent for walking" "finding"))
    (clinical_finding (snomed_concept "Drowsy" "finding"))
    (clinical_finding (snomed_concept "Feeling agitated" "finding"))
    (clinical_finding (snomed_concept "Stiff neck" "finding"))
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; Red box: "breathlessness at rest or while talking", asked only when the patient is breathless
;; (both concepts are kinds of Dyspnea)
(task
  "Check for HIV: breathlessness danger signs before starting ART"
  adult
  (and (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
       (clinical_finding (snomed_concept "Dyspnea" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Dyspnea at rest" "finding"))
    (clinical_finding (snomed_concept "Unable to complete a sentence in one breath" "finding"))
  )
)

;; Flowchart Q1: "Is patient known with TB?"
(task
  "Check for HIV: known TB before starting ART"
  adult
  (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
  (check_for
    (clinical_finding (snomed_concept "Tuberculosis" "disorder"))
  )
)
;; Q1 = No -> Q2: "Does patient have cough, weight loss, night sweats, fever, chest pain or
;; blood-stained sputum?" Cough (common symptom), chest pain (warning sign) and fever (vitals,
;; common symptom) are already recorded, so only the other three are asked.
(task
  "Check for HIV: TB symptoms before starting ART"
  adult
  (and (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
       (no (active (condition (snomed_concept "Tuberculosis" "disorder")))))
  (check_for
    (clinical_finding (snomed_concept "Weight decreased" "finding"))
    (clinical_finding (snomed_concept "Night sweats" "finding"))
    (clinical_finding (snomed_concept "Bloodstained sputum" "finding"))
  )
)
;; Q6: "signs of meningitis (severe headache with neck stiffness/vomiting)", the severity asked only
;; of a patient with headache (common symptom). Neck stiffness is asked in the red-box task;
;; vomiting is a common symptom.
(task
  "Check for HIV: severe headache before starting ART"
  adult
  (and (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
       (clinical_finding (snomed_concept "Headache" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

;; Q1 = No, Q2 = Yes: "Exclude TB 102". Page 102's gated tasks and Urgent rules take it from here.
(system_diagnosis_rule
  "Diagnose possible TB in HIV patient before starting ART"
  (diagnosis
    (snomed_concept "Tuberculosis" "disorder")
    possible
  )
  adult
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (no (active (condition (snomed_concept "Tuberculosis" "disorder"))))
    (or
      (clinical_finding (snomed_concept "Cough" "finding"))
      (clinical_finding (snomed_concept "Weight decreased" "finding"))
      (clinical_finding (snomed_concept "Night sweats" "finding"))
      (active (condition (snomed_concept "Fever" "finding")))
      (clinical_finding (snomed_concept "Chest pain" "finding"))
      (clinical_finding (snomed_concept "Bloodstained sputum" "finding"))
    )
  )
)

;; Red box: "delay starting ART and refer same day"
(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: respiratory rate ≥ 30 bpm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (>= (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: pulse, function ≥ 120 bpm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 120)
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: dyspnea at rest"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Dyspnea at rest" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: unable to complete a sentence in one breath"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Unable to complete a sentence in one breath" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: unable to walk"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Unable to walk" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: dependent for walking"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Dependent for walking" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: drowsy"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Drowsy" "finding"))
  )
)

;; Confused: Clouded consciousness also matches a recorded Acute confusion (a descendant)
(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: clouded consciousness"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: seizure"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Seizure" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: hemoptysis"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Hemoptysis" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: aggressive behavior"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: feeling agitated"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Feeling agitated" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: stiff neck"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Stiff neck" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: muscle weakness (sudden onset)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: numbness (sudden onset)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: HIV danger signs before starting ART: visual disturbance (sudden onset)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

;; Q6: "signs of meningitis (severe headache with neck stiffness/vomiting)" -> "If signs of meningitis, refer urgently"
(system_priority_evaluation
  "Urgent: HIV with signs of meningitis before starting ART"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (or
      (clinical_finding (snomed_concept "Stiff neck" "finding"))
      (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
    )
  )
)
