;; Page 39 - Malaria
;; See 39-malaria-flowchart.md and 39-malaria-remaining-questions.md
;; Gate: being in a malaria area is the key finding. It is asked of anyone with fever (page 38's
;; "consider malaria 39" hands off here) or one of the page's symptoms that the app records.
(task
  "Check for exposure to a malaria area"
  adult
  (or (active (condition (snomed_concept "Fever" "finding")))
      (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
      (clinical_finding (snomed_concept "Headache" "finding"))
      (clinical_finding (snomed_concept "Fatigue" "finding"))
      (clinical_finding (snomed_concept "Muscle pain" "finding"))
      (clinical_finding (snomed_concept "Cough" "finding"))
      (clinical_finding (snomed_concept "Nausea" "finding"))
      (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
      (clinical_finding (snomed_concept "Diarrhea" "finding"))
  )
  (check_for
    (clinical_finding (snomed_concept "History of travel with high risk of exposure to communicable disease" "situation"))
  )
)
;; Malaria area = Yes: ask for the page's symptoms that are not already recorded as common symptoms
(task
  "Check for malaria symptoms after being in a malaria area"
  adult
  (and (clinical_finding (snomed_concept "History of travel with high risk of exposure to communicable disease" "situation"))
       (<= (onset (clinical_finding (snomed_concept "History of travel with high risk of exposure to communicable disease" "situation"))) (time_ago 3 months)))
  (check_for
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Shivering or rigors" "finding"))
    (clinical_finding (snomed_concept "Pain of joint" "finding"))
    (clinical_finding (snomed_concept "Influenza-like illness" "finding"))
    (clinical_finding (snomed_concept "Dry cough" "finding"))
  )
)
;; Red box. Already recorded, so not asked: decreased consciousness and drowsy/confused (ACVPU),
;; seizure and just had a seizure (warning signs), persistent vomiting (warning sign), RR, glucose
;; and SBP (vitals), known diabetes (patient history).
(task
  "Check for urgent signs in suspected malaria"
  adult
  (diagnosis (snomed_concept "Malaria" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Difficulty breathing" "finding"))
    (clinical_finding (snomed_concept "Shock" "disorder"))
    (clinical_finding (snomed_concept "Asthenia" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))

    (clinical_finding (snomed_concept "Jaundice" "finding"))
    (clinical_finding (snomed_concept "Bleeds easily" "finding"))
    (clinical_finding (snomed_concept "Easy bruising" "finding"))

    (clinical_finding (snomed_concept "Black urine" "finding"))
    ;; No urine passed in past 12 hours
    (clinical_finding (snomed_concept "Anuria" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose possible malaria"
  (diagnosis
    (snomed_concept "Malaria" "disorder")
    possible
  )
  adult
  (and
    ;; "in a malaria area in the past 3 months"
    (<= (onset (clinical_finding (snomed_concept "History of travel with high risk of exposure to communicable disease" "situation"))) (time_ago 3 months))
    (or (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
        ;; page 38: "If patient has been in a malaria area in past 3 months, consider malaria"
        (active (condition (snomed_concept "Fever" "finding")))
        (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
        (clinical_finding (snomed_concept "Fatigue" "finding"))
        (clinical_finding (snomed_concept "Shivering or rigors" "finding"))
        (clinical_finding (snomed_concept "Pain of joint" "finding"))
        (clinical_finding (snomed_concept "Muscle pain" "finding"))
        (clinical_finding (snomed_concept "Influenza-like illness" "finding"))
        (clinical_finding (snomed_concept "Dry cough" "finding"))
        (and (clinical_finding (snomed_concept "Nausea" "finding"))
             (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
        (clinical_finding (snomed_concept "Diarrhea" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose possible complicated (severe) malaria"
  (diagnosis
    (snomed_concept "Complicated malaria" "disorder")
    possible
  )
  adult
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (or (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
        (clinical_finding (snomed_concept "Responds to pain" "finding"))
        (clinical_finding (snomed_concept "Unresponsive" "finding"))
        (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
        (> (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
        (clinical_finding (snomed_concept "Difficulty breathing" "finding"))
        (clinical_finding (snomed_concept "Seizure" "finding"))
        (clinical_finding (snomed_concept "Post-ictal state" "finding"))
        (clinical_finding (snomed_concept "Asthenia" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
        (< (measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L) 3)
        (and (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
             (< (measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L) 4))
        (clinical_finding (snomed_concept "Shock" "disorder"))
        (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
        (clinical_finding (snomed_concept "Jaundice" "finding"))
        (clinical_finding (snomed_concept "Bleeds easily" "finding"))
        (clinical_finding (snomed_concept "Easy bruising" "finding"))
        (clinical_finding (snomed_concept "Black urine" "finding"))
        (and (clinical_finding (snomed_concept "Anuria" "finding"))
             (>= (onset (clinical_finding (snomed_concept "Anuria" "finding"))) (time_ago 12 hours)))
        (clinical_finding (snomed_concept "Persistent vomiting" "disorder"))
    )
  )
)

;; Decreased consciousness 18, drowsy/confused: an ACVPU level below Alert
(system_priority_evaluation
  "Urgent: suspected malaria with decreased consciousness, drowsy or confused"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (or (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
        (clinical_finding (snomed_concept "Responds to pain" "finding"))
        (clinical_finding (snomed_concept "Unresponsive" "finding"))
        (clinical_finding (snomed_concept "Clouded consciousness" "finding")))
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with respiratory rate > 30 bpm"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (> (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with difficulty breathing"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (clinical_finding (snomed_concept "Difficulty breathing" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with seizure"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (clinical_finding (snomed_concept "Seizure" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with post-ictal state"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (clinical_finding (snomed_concept "Post-ictal state" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with asthenia (severe)"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (clinical_finding (snomed_concept "Asthenia" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with blood glucose status < 3 mmol/L"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (< (measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L) 3)
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with diabetes mellitus (known present) and blood glucose status < 4 mmol/L"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
    (< (measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L) 4)
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with shock"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (clinical_finding (snomed_concept "Shock" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with jaundice"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (clinical_finding (snomed_concept "Jaundice" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with bleeds easily"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (clinical_finding (snomed_concept "Bleeds easily" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with easy bruising"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (clinical_finding (snomed_concept "Easy bruising" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with black urine"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (clinical_finding (snomed_concept "Black urine" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with onset of anuria ≥ 12 hours ago"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (clinical_finding (snomed_concept "Anuria" "finding"))
    (>= (onset (clinical_finding (snomed_concept "Anuria" "finding"))) (time_ago 12 hours))
  )
)

(system_priority_evaluation
  "Urgent: suspected malaria with persistent vomiting"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Malaria" "disorder") possible)
    (clinical_finding (snomed_concept "Persistent vomiting" "disorder"))
  )
)
