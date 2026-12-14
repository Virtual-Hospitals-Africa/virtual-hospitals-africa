;; Page 24 - Chest pain
;; Chest pain is itself a Very urgent warning sign, so every rule below that gives Urgent records the
;; red box without changing the patient's priority.
;; Red box: already recorded, so not asked here: difficulty breathing and nausea/vomiting (common
;; symptoms Dyspnea, Nausea, Finding of vomiting), known diabetes (from the record), RR, BP and
;; pulse rate (vitals).
(task
  "Check for urgent chest pain signs"
  adult
  (clinical_finding (snomed_concept "Chest pain" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Pulse irregular" "finding"))

    ;; Severe pain; new pain or discomfort in centre or left side of chest
    (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Central chest pain" "finding") (qualifier (snomed_concept "New" "qualifier value")))
    (clinical_finding (snomed_concept "Left sided chest pain" "finding") (qualifier (snomed_concept "New" "qualifier value")))
    (clinical_finding (snomed_concept "Chest discomfort" "finding") (qualifier (snomed_concept "New" "qualifier value")))

    ;; Pain radiates to neck, jaw, shoulder/s or arm/s: where, is asked once radiation is confirmed
    (clinical_finding (snomed_concept "Radiating chest pain" "finding"))

    ;; Pallor or sweating
    (clinical_finding (snomed_concept "Pallor of skin of face" "finding"))
    (clinical_finding (snomed_concept "Sweating" "finding"))
  )
)
(task
  "Check where chest pain radiates"
  adult
  (and (clinical_finding (snomed_concept "Chest pain" "finding"))
       (clinical_finding (snomed_concept "Radiating chest pain" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Pain radiating to neck" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to jaw" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to left shoulder" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to right shoulder" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to left arm" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to right arm" "finding"))
  )
)
;; Red box: "Known with ischaemic heart disease" and "At risk of heart attack (diabetes, smoker,
;; hypertension, high cholesterol, known CVD risk > 20%, family history)". Diabetes comes from the
;; record; CVD risk has its own measure task.
(task
  "Check for heart attack risk in chest pain"
  adult
  (clinical_finding (snomed_concept "Chest pain" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Ischemic heart disease" "disorder"))
    (clinical_finding (snomed_concept "Smoker" "finding"))
    (clinical_finding (snomed_concept "Hypertensive disorder, systemic arterial" "disorder"))
    (clinical_finding (snomed_concept "Hypercholesterolemia" "disorder"))
    (clinical_finding (snomed_concept "Family history of ischemic heart disease" "situation"))
  )
)
(task
  "Record known cardiovascular disease risk for chest pain"
  adult
  (clinical_finding (snomed_concept "Chest pain" "finding"))
  (measure (measurement (snomed_concept "Risk of cardiovascular disease" "observable entity") %))
)
(task
  "Do an ECG for chest pain (doctor to review)"
  adult
  (clinical_finding (snomed_concept "Chest pain" "finding"))
  (check_for
    (clinical_finding (snomed_concept "ST segment elevation" "finding"))
    (clinical_finding (snomed_concept "ST segment depression" "finding"))
    (clinical_finding (snomed_concept "Electrocardiographic left bundle branch block" "finding"))
  )
)
;; The flowchart below the ECG, one question per task, each opened by the answer before it
(task
  "Check if chest pain is worse on lying down, palpation or breathing deeply"
  adult
  (clinical_finding (snomed_concept "Chest pain" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Pain aggravated by position" "finding"))
    (clinical_finding (snomed_concept "Tenderness of chest wall" "finding"))
    (clinical_finding (snomed_concept "Chest pain on breathing" "finding"))
  )
)
;; "Is chest pain/discomfort any of: ...": reached from "ECG abnormal" or from a No to "worse on
;; lying down, palpation or breathing deeply" (the same entry as the ACS rule)
(task
  "Check chest pain features for acute coronary syndrome"
  adult
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (or
      (clinical_finding (snomed_concept "ST segment elevation" "finding"))
      (clinical_finding (snomed_concept "ST segment depression" "finding"))
      (clinical_finding (snomed_concept "Electrocardiographic left bundle branch block" "finding"))
      (and
        (no (clinical_finding (snomed_concept "Pain aggravated by position" "finding")))
        (no (clinical_finding (snomed_concept "Tenderness of chest wall" "finding")))
        (no (clinical_finding (snomed_concept "Chest pain on breathing" "finding")))
      )
    )
  )
  (check_for
    ;; "Lasts >= 10 minutes" comes from the onset recorded with the chest pain
    (clinical_finding (snomed_concept "Chest pain at rest" "finding"))
    (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Worsening" "qualifier value")))
    (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Prolonged" "qualifier value")))
  )
)
;; "No" to every feature: "Is patient known with stable angina?"
(task
  "Check for known stable angina in chest pain"
  adult
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (no (clinical_finding (snomed_concept "Chest pain at rest" "finding")))
    (no (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Worsening" "qualifier value"))))
    (no (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Prolonged" "qualifier value")))))
  (check_for
    (clinical_finding (snomed_concept "Stable angina" "disorder"))
  )
)
;; "Yes" to "worse on lying down, palpation or breathing deeply": the manage-and-refer box.
;; Sudden breathlessness makes tension pneumothorax possible (page 23's rule); page 23's
;; "Check for tension pneumothorax" asks the one-sided signs and deviated trachea, and its probable
;; and Urgent rules decide. Coughing sputum (with T >= 38) makes pneumonia likely here.
(task
  "Check for tension pneumothorax or pneumonia in chest pain"
  adult
  (or (clinical_finding (snomed_concept "Pain aggravated by position" "finding"))
      (clinical_finding (snomed_concept "Tenderness of chest wall" "finding"))
      (clinical_finding (snomed_concept "Chest pain on breathing" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Dyspnea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Productive cough" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable acute coronary syndrome in chest pain"
  (diagnosis
    (snomed_concept "Acute coronary syndrome" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    ;; Entry to "Is chest pain/discomfort any of": the image draws both "ECG abnormal (ST elevation,
    ;; ST depression or left bundle branch block)" and the "No" of "worse on lying down, palpation or
    ;; breathing deeply?" into that box.
    (or
      (clinical_finding (snomed_concept "ST segment elevation" "finding"))
      (clinical_finding (snomed_concept "ST segment depression" "finding"))
      (clinical_finding (snomed_concept "Electrocardiographic left bundle branch block" "finding"))
      (and
        (no (clinical_finding (snomed_concept "Pain aggravated by position" "finding")))
        (no (clinical_finding (snomed_concept "Tenderness of chest wall" "finding")))
        (no (clinical_finding (snomed_concept "Chest pain on breathing" "finding")))
      )
    )
    ;; Any listed feature (Yes -> ACS likely), or none and not known with stable angina (No -> No -> ACS likely)
    (or
      (clinical_finding (snomed_concept "Chest pain at rest" "finding"))
      (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Worsening" "qualifier value")))
      (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Prolonged" "qualifier value")))
      (>= (onset (clinical_finding (snomed_concept "Chest pain" "finding"))) (time_ago 10 minutes))
      (no (active (condition (snomed_concept "Stable angina" "disorder"))))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable stable angina in chest pain"
  (diagnosis
    (snomed_concept "Stable angina" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    ;; Same entry to "Is chest pain/discomfort any of" as the ACS rule: ECG abnormal, or not
    ;; worse on lying down, palpation or breathing deeply (ECG normal/unavailable/uncertain branch)
    (or
      (clinical_finding (snomed_concept "ST segment elevation" "finding"))
      (clinical_finding (snomed_concept "ST segment depression" "finding"))
      (clinical_finding (snomed_concept "Electrocardiographic left bundle branch block" "finding"))
      (and
        (no (clinical_finding (snomed_concept "Pain aggravated by position" "finding")))
        (no (clinical_finding (snomed_concept "Tenderness of chest wall" "finding")))
        (no (clinical_finding (snomed_concept "Chest pain on breathing" "finding")))
      )
    )
    ;; None of the listed features
    (no (clinical_finding (snomed_concept "Chest pain at rest" "finding")))
    (no (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Worsening" "qualifier value"))))
    (no (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Prolonged" "qualifier value"))))
    ;; Not "lasts >= 10 minutes": onset within the last 10 minutes (VHA accepts only >= and <= here)
    (<= (onset (clinical_finding (snomed_concept "Chest pain" "finding"))) (time_ago 10 minutes))
    ;; Is patient known with stable angina? Yes
    (active (condition (snomed_concept "Stable angina" "disorder")))
  )
)
;; "If sudden breathlessness, more resonant/decreased breath sounds/pain on one side, deviated
;; trachea, tension pneumothorax likely": page 23's "Diagnose probable tension pneumothorax" (which
;; accepts chest pain in place of page 23's BP < 90/60) and "Urgent: tension pneumothorax".
(system_diagnosis_rule
  "Diagnose probable pneumonia in chest pain"
  (diagnosis
    (snomed_concept "Pneumonia" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Chest pain on breathing" "finding"))
    (clinical_finding (snomed_concept "Productive cough" "finding"))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
  )
)

(system_priority_evaluation
  "Urgent: chest pain with respiratory rate ≥ 30 bpm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (>= (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
  )
)

;; Difficulty breathing is the recorded common symptom Dyspnea
(system_priority_evaluation
  "Urgent: chest pain with dyspnea"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Dyspnea" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with systolic blood pressure ≥ 180 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180)
  )
)

(system_priority_evaluation
  "Urgent: chest pain with diastolic blood pressure ≥ 110 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110)
  )
)

(system_priority_evaluation
  "Urgent: chest pain with systolic blood pressure < 90 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
  )
)

(system_priority_evaluation
  "Urgent: chest pain with diastolic blood pressure < 60 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (< (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60)
  )
)

(system_priority_evaluation
  "Urgent: chest pain with pulse irregular"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Pulse irregular" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with pulse, function > 100 bpm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (> (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
  )
)

(system_priority_evaluation
  "Urgent: chest pain with pulse, function < 50 bpm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (< (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 50)
  )
)

(system_priority_evaluation
  "Urgent: chest pain with chest pain (severe)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with central chest pain (new)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Central chest pain" "finding") (qualifier (snomed_concept "New" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with left sided chest pain (new)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Left sided chest pain" "finding") (qualifier (snomed_concept "New" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with chest discomfort (new)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Chest discomfort" "finding") (qualifier (snomed_concept "New" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with pain radiating to neck"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to neck" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with pain radiating to jaw"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to jaw" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with pain radiating to left shoulder"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to left shoulder" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with pain radiating to right shoulder"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to right shoulder" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with pain radiating to left arm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to left arm" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with pain radiating to right arm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to right arm" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with nausea"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Nausea" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with finding of vomiting"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with pallor of skin of face"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Pallor of skin of face" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with sweating"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Sweating" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with ischemic heart disease (known present)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (active (condition (snomed_concept "Ischemic heart disease" "disorder")))
  )
)
;; At risk of heart attack
(system_priority_evaluation
  "Urgent: chest pain with diabetes mellitus (known present)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with smoker"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Smoker" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with hypertensive disorder, systemic arterial (known present)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (active (condition (snomed_concept "Hypertensive disorder, systemic arterial" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with hypercholesterolemia (known present)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (active (condition (snomed_concept "Hypercholesterolemia" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: chest pain with risk of cardiovascular disease > 20 %"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (> (measurement (snomed_concept "Risk of cardiovascular disease" "observable entity") %) 20)
  )
)

(system_priority_evaluation
  "Urgent: chest pain with family history of ischemic heart disease"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Family history of ischemic heart disease" "situation"))
  )
)

(system_priority_evaluation
  "Urgent: probable acute coronary syndrome in chest pain"
  adult
  Urgent
  (active (condition (snomed_concept "Acute coronary syndrome" "disorder")))
)

(system_priority_evaluation
  "Urgent: chest pain worse on lying down, palpation or breathing deeply: pain aggravated by position"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Pain aggravated by position" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain worse on lying down, palpation or breathing deeply: tenderness of chest wall"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Tenderness of chest wall" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: chest pain worse on lying down, palpation or breathing deeply: chest pain on breathing"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Chest pain" "finding"))
    (clinical_finding (snomed_concept "Chest pain on breathing" "finding"))
  )
)
