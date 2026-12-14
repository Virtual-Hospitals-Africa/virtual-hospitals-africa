;; Page 148 - Hypertension: diagnosis
;; Red box: give urgent attention to the patient with systolic BP >= 180 and/or diastolic BP >= 110 and symptoms
;; Already recorded, so not asked: seizure, chest pain (warning signs; unstable angina,
;; Preinfarction syndrome, is a kind of Chest pain), shortness of breath (Dyspnea, common symptom).
;; Questions that refine a symptom the patient has (headache, dizziness, breathlessness, known
;; kidney impairment) are asked only when that symptom is recorded, in the small tasks below.
(task
  "Check for urgent symptoms with BP ≥ 180/110"
  adult
  (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
  (check_for
    ;; Sudden onset of: weakness on 1 or both sides, visual disturbances, difficulty speaking or swallowing (stroke likely)
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty swallowing" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))

    ;; Hypertensive emergency: severe heart failure
    (clinical_finding (snomed_concept "Heart failure" "disorder") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))

    ;; Hypertensive urgency: known kidney impairment, leg swelling (heart failure likely)
    (clinical_finding (snomed_concept "Renal impairment" "disorder"))
    (clinical_finding (snomed_concept "Leg swelling symptom" "finding"))
  )
)
;; Severe headache (emergency, urgency) and sudden severe headache (stroke), asked of a patient with headache
(task
  "Check for severe headache with BP ≥ 180/110"
  adult
  (and (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
       (clinical_finding (snomed_concept "Headache" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; Sudden dizziness (stroke), asked of a patient with dizziness
(task
  "Check for sudden dizziness with BP ≥ 180/110"
  adult
  (and (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
       (clinical_finding (snomed_concept "Dizziness" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; Difficulty breathing worse on lying flat (urgency, heart failure likely), asked of a breathless
;; patient (Orthopnea is a kind of Dyspnea)
(task
  "Check for orthopnoea with BP ≥ 180/110"
  adult
  (and (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
       (clinical_finding (snomed_concept "Dyspnea" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Orthopnea" "finding"))
  )
)
;; Known kidney failure, eGFR < 15 (emergency), asked of a patient with known kidney impairment
;; (Chronic kidney disease stage 5 is a kind of Renal impairment)
(task
  "Check for known kidney failure with BP ≥ 180/110"
  adult
  (and (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
       (active (condition (snomed_concept "Renal impairment" "disorder"))))
  (check_for
    (clinical_finding (snomed_concept "Chronic kidney disease stage 5" "disorder"))
  )
)
;; "Sudden onset of: ... stroke likely 152"
(system_diagnosis_rule
  "Diagnose probable stroke with BP ≥ 180/110 (hypertension diagnosis)"
  (diagnosis
    (snomed_concept "Cerebrovascular accident" "disorder")
    probable
  )
  adult
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (or (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        ;; a seizure is sudden by nature; Seizure is the recorded warning sign
        (clinical_finding (snomed_concept "Seizure" "finding"))
        (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty swallowing" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    )
  )
)
;; "Hypertensive emergency likely if SBP >= 180 and/or DBP >= 130 and any of"
(system_diagnosis_rule
  "Diagnose probable hypertensive emergency"
  (diagnosis
    (snomed_concept "Hypertensive emergency" "disorder")
    probable
  )
  adult
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 130))
    (or (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
        (active (condition (snomed_concept "Chronic kidney disease stage 5" "disorder")))
        ;; chest pain/unstable angina: Preinfarction syndrome (unstable angina) is a kind of Chest pain
        (clinical_finding (snomed_concept "Chest pain" "finding"))
        (clinical_finding (snomed_concept "Dyspnea" "finding"))
        (clinical_finding (snomed_concept "Heart failure" "disorder") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    )
  )
)
;; "Hypertensive urgency likely if SBP >= 180 and/or DBP >= 110 and any of"
(system_diagnosis_rule
  "Diagnose probable hypertensive urgency"
  (diagnosis
    (snomed_concept "Hypertensive urgency" "disorder")
    probable
  )
  adult
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (or (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
        (active (condition (snomed_concept "Renal impairment" "disorder")))
        (clinical_finding (snomed_concept "Orthopnea" "finding"))
        (clinical_finding (snomed_concept "Leg swelling symptom" "finding"))
    )
  )
)
;; "Difficulty breathing worse on lying flat or leg swelling, heart failure likely"
(system_diagnosis_rule
  "Diagnose probable heart failure with BP ≥ 180/110 (hypertension diagnosis)"
  (diagnosis
    (snomed_concept "Heart failure" "disorder")
    probable
  )
  adult
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (or (clinical_finding (snomed_concept "Orthopnea" "finding"))
        (clinical_finding (snomed_concept "Leg swelling symptom" "finding"))
    )
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): headache (severe, sudden onset)"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): muscle weakness (sudden onset)"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): seizure"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Seizure" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): visual disturbance (sudden onset)"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): dizziness (sudden onset)"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): difficulty talking (sudden onset)"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): difficulty swallowing (sudden onset)"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Difficulty swallowing" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): headache (severe)"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): chronic kidney disease stage 5 (known present)"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (active (condition (snomed_concept "Chronic kidney disease stage 5" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): chest pain"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Chest pain" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): dyspnea"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Dyspnea" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): heart failure (severe)"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Heart failure" "disorder") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): renal impairment (known present)"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (active (condition (snomed_concept "Renal impairment" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): orthopnea"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Orthopnea" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: symptomatic BP ≥ 180/110 (hypertension diagnosis): leg swelling symptom"
  adult
  Urgent
  (and
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180) (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (clinical_finding (snomed_concept "Leg swelling symptom" "finding"))
  )
)
