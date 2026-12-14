;; Page 46 - Dizziness
;; See 46-dizziness-flowchart.md for the decision nodes behind each rule.
;; Red-box items that are already recorded are not asked again: difficulty breathing (Dyspnea, a
;; common symptom), chest pain (warning sign), pulse, glucose and SBP (vitals), known diabetes
;; (patient history). Nausea and vomiting are common symptoms.
(task
  "Check for urgent dizziness conditions"
  adult
  (clinical_finding (snomed_concept "Dizziness" "finding"))
  (check_for
    ;; New sudden asymmetric weakness or numbness of face, arm or leg (the general concepts cover all
    ;; three sites); difficulty speaking or visual disturbance: consider stroke or TIA 152
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))

    ;; New sudden severe dizziness (eye movements and walk are asked on a Yes)
    (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))

    (clinical_finding (snomed_concept "Unable to stand alone" "finding"))
    (clinical_finding (snomed_concept "Shock" "disorder"))
    (clinical_finding (snomed_concept "Pulse irregular" "finding"))
  )
)
;; Red box: "New sudden severe dizziness with nausea/vomiting, abnormal eye movements/walk"
(task
  "Check for abnormal eye movements or walk in sudden severe dizziness"
  adult
  (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  (check_for
    (clinical_finding (snomed_concept "Disorder of eye movements" "disorder"))
    (clinical_finding (snomed_concept "Abnormal gait" "finding"))
  )
)
;; Red box: "Recent head injury", asked once an injury is recorded (trauma assessment with the vitals)
(task
  "Check for recent head injury in dizziness"
  adult
  (and (clinical_finding (snomed_concept "Dizziness" "finding"))
       (clinical_finding (snomed_concept "Traumatic injury" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Injury of head" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)
;; Approach: "Ask about fainting/collapse attacks"
(task
  "Check for collapse attacks in dizziness"
  adult
  (clinical_finding (snomed_concept "Dizziness" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Collapse" "finding"))
  )
)
;; Approach: "Measure BP after lying for 5 minutes and again after standing for 3 minutes"
(task
  "Measure lying and standing BP for dizziness"
  adult
  (clinical_finding (snomed_concept "Dizziness" "finding"))
  (measure
    (measurement (snomed_concept "Lying systolic blood pressure" "observable entity") mmHg)
    (measurement (snomed_concept "Lying diastolic blood pressure" "observable entity") mmHg)
    (measurement (snomed_concept "Standing systolic blood pressure" "observable entity") mmHg)
    (measurement (snomed_concept "Standing diastolic blood pressure" "observable entity") mmHg)
    (measurement (snomed_concept "Level of reduction in systolic blood pressure on standing" "observable entity") mmHg)
  )
)
;; Q2: Was patient breathing very quickly or deeply immediately before or during the collapse?
(task
  "Check for fast or deep breathing in dizziness with collapse"
  adult
  (and (clinical_finding (snomed_concept "Dizziness" "finding"))
       (clinical_finding (snomed_concept "Collapse" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Tachypnea" "finding"))
    (clinical_finding (snomed_concept "Excessively deep breathing" "finding"))
  )
)
;; Q2 = No (no collapse, or no fast/deep breathing): Is there hearing loss or tinnitus?
(task
  "Check for hearing loss or tinnitus in dizziness"
  adult
  (and (clinical_finding (snomed_concept "Dizziness" "finding"))
       (or (no (clinical_finding (snomed_concept "Collapse" "finding")))
           (and (no (clinical_finding (snomed_concept "Tachypnea" "finding")))
                (no (clinical_finding (snomed_concept "Excessively deep breathing" "finding"))))))
  (check_for
    (clinical_finding (snomed_concept "Hearing loss" "disorder"))
    (clinical_finding (snomed_concept "Tinnitus" "finding"))
  )
)
;; Q3 = No: ask about associated symptoms and length of dizziness
(task
  "Check for type of sudden dizziness"
  adult
  (and (clinical_finding (snomed_concept "Dizziness" "finding"))
       (no (clinical_finding (snomed_concept "Hearing loss" "disorder")))
       (no (clinical_finding (snomed_concept "Tinnitus" "finding"))))
  (check_for
    ;; Sudden dizziness lasting seconds, precipitated by head movements
    (clinical_finding (snomed_concept "Positional vertigo" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    ;; Sudden dizziness lasting hours/days with nausea/vomiting
    (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose possible stroke with dizziness"
  (diagnosis
    (snomed_concept "Cerebrovascular accident" "disorder")
    possible
  )
  adult
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (or
      (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
      (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
      (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    )
  )
)
(system_diagnosis_rule
  "Diagnose possible TIA with dizziness"
  (diagnosis
    (snomed_concept "Transient ischemic attack" "disorder")
    possible
  )
  adult
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (or
      (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
      (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
      (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable orthostatic hypotension with dizziness"
  (diagnosis
    (snomed_concept "Orthostatic hypotension" "disorder")
    probable
  )
  adult
  ;; Q1 = Yes: systolic BP drop >= 20 on standing (the diastolic drop >= 10 arm has no observable)
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (>= (measurement (snomed_concept "Level of reduction in systolic blood pressure on standing" "observable entity") mmHg) 20)
  )
)
(system_diagnosis_rule
  "Diagnose probable hyperventilation with dizziness"
  (diagnosis
    (snomed_concept "Hyperventilation" "finding")
    probable
  )
  adult
  ;; Q2 = Yes: breathing very quickly or deeply immediately before or during the collapse
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Collapse" "finding"))
    (or
      (clinical_finding (snomed_concept "Tachypnea" "finding"))
      (clinical_finding (snomed_concept "Excessively deep breathing" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable positional vertigo with dizziness"
  (diagnosis
    (snomed_concept "Positional vertigo" "finding")
    probable
  )
  adult
  ;; Q2 = No, Q3 = No: sudden dizziness lasting seconds, precipitated by head movements
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (or
      (no (clinical_finding (snomed_concept "Collapse" "finding")))
      (and
        (no (clinical_finding (snomed_concept "Tachypnea" "finding")))
        (no (clinical_finding (snomed_concept "Excessively deep breathing" "finding")))
      )
    )
    (no (clinical_finding (snomed_concept "Hearing loss" "disorder")))
    (no (clinical_finding (snomed_concept "Tinnitus" "finding")))
    (clinical_finding (snomed_concept "Positional vertigo" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable vestibular neuronitis with dizziness"
  (diagnosis
    (snomed_concept "Vestibular neuronitis of inner ear" "disorder")
    probable
  )
  adult
  ;; Q2 = No, Q3 = No: sudden dizziness lasting hours/days with nausea/vomiting
  (and
    (or
      (no (clinical_finding (snomed_concept "Collapse" "finding")))
      (and
        (no (clinical_finding (snomed_concept "Tachypnea" "finding")))
        (no (clinical_finding (snomed_concept "Excessively deep breathing" "finding")))
      )
    )
    (no (clinical_finding (snomed_concept "Hearing loss" "disorder")))
    (no (clinical_finding (snomed_concept "Tinnitus" "finding")))
    (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (>= (onset (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))) (time_ago 1 hours))
    (or
      (clinical_finding (snomed_concept "Nausea" "finding"))
      (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
    )
  )
)
;; New sudden asymmetric weakness or numbness of face, arm or leg; difficulty speaking or visual disturbance
(system_priority_evaluation
  "Urgent: dizziness with muscle weakness (sudden onset, asymmetry)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: dizziness with numbness (sudden onset, asymmetry)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: dizziness with difficulty talking (sudden onset)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: dizziness with visual disturbance (sudden onset)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; New sudden severe dizziness with nausea/vomiting, abnormal eye movements/walk
(system_priority_evaluation
  "Urgent: dizziness with dizziness (sudden onset, severe) and nausea or finding of vomiting …"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (or
      (clinical_finding (snomed_concept "Nausea" "finding"))
      (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
      (clinical_finding (snomed_concept "Disorder of eye movements" "disorder"))
      (clinical_finding (snomed_concept "Abnormal gait" "finding"))
    )
  )
)
;; Difficulty breathing, especially on lying flat with leg swelling = the recorded common symptom Dyspnea
(system_priority_evaluation
  "Urgent: dizziness with difficulty breathing"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Dyspnea" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: dizziness with chest pain"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Chest pain" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: dizziness with injury of head (recent)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Injury of head" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: dizziness with unable to stand alone"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Unable to stand alone" "finding"))
  )
)
;; Shock/SBP < 80
(system_priority_evaluation
  "Urgent: dizziness with shock"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Shock" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: dizziness with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)
;; Pulse < 50 or irregular
(system_priority_evaluation
  "Urgent: dizziness with pulse, function < 50 bpm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (< (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 50)
  )
)

(system_priority_evaluation
  "Urgent: dizziness with pulse irregular"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Pulse irregular" "finding"))
  )
)
;; Glucose < 3 (or < 4 if diabetes)
(system_priority_evaluation
  "Urgent: dizziness with blood glucose status < 3 mmol/L"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (< (measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L) 3)
  )
)

(system_priority_evaluation
  "Urgent: dizziness with diabetes mellitus (known present) and blood glucose status < 4 mmol/L"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
    (< (measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L) 4)
  )
)
