;; Page 26 - Palpitations
;; Red box: "Give urgent attention to the patient with palpitations and any of:"
;; Already recorded, so not asked here: dizziness, shortness of breath (common symptoms), chest pain
;; and focal neurology (warning signs; "new sudden asymmetric weakness or numbness, difficulty
;; speaking or visual disturbance" is the Focal neurology warning sign, recorded as Cerebrovascular
;; accident and already Very urgent), known diabetes (from the record), BP, pulse, RR, SpO2 and
;; glucose (vitals).
(task
  "Check for urgent palpitations conditions"
  adult
  (clinical_finding (snomed_concept "Palpitations" "finding"))
  (check_for
    ;; Faint or loss of consciousness (Syncope is a kind of loss of consciousness)
    (clinical_finding (snomed_concept "Loss of consciousness" "finding"))
    ;; Confusion
    (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
    ;; Pulse irregular
    (clinical_finding (snomed_concept "Pulse irregular" "finding"))
    ;; Calf or thigh pain and/or swelling: leg pain or swelling opens the calf/thigh questions
    (clinical_finding (snomed_concept "Pain in lower limb" "finding"))
    (clinical_finding (snomed_concept "Swelling of lower limb" "finding"))
    ;; Difficulty breathing worse on lying flat: heart failure possible. Page 23's
    ;; "Check for heart failure" asks about leg swelling and decides "heart failure likely"
    (clinical_finding (snomed_concept "Orthopnea" "finding"))
  )
)
(task
  "Check calf and thigh in palpitations with leg pain or swelling"
  adult
  (and (clinical_finding (snomed_concept "Palpitations" "finding"))
       (or (clinical_finding (snomed_concept "Pain in lower limb" "finding"))
           (clinical_finding (snomed_concept "Swelling of lower limb" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Pain in calf" "finding"))
    (clinical_finding (snomed_concept "Thigh pain" "finding"))
    (clinical_finding (snomed_concept "Swollen calf" "finding"))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Thigh structure" "body structure")))
  )
)
;; Approach to the patient not needing urgent attention: "Check for fever, dehydration, anaemia,
;; pregnancy and medication side effects". Only the dehydration signs are representable
;; (fever uses the routine temperature; anaemia needs Hb; pregnancy needs a urine test).
(task
  "Check for causes of palpitations"
  adult
  (clinical_finding (snomed_concept "Palpitations" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Thirst due to water deprivation" "finding"))
    (clinical_finding (snomed_concept "Xerostomia" "finding"))
    (clinical_finding (snomed_concept "Decreased skin turgor" "finding"))
    (clinical_finding (snomed_concept "Decreased urine output" "finding"))
  )
)
;; Red box: "Difficulty breathing worse on lying flat and leg swelling, heart failure likely":
;; Orthopnea (asked above) makes heart failure possible through page 23's rule, and page 23's
;; follow-up and probable rule decide. "Urgent: palpitations with heart failure" below gives priority.
;; Red box: "New sudden asymmetric weakness or numbness, difficulty speaking or visual disturbance,
;; consider stroke/TIA": the Focal neurology warning sign (Cerebrovascular accident, Very urgent).
;; "If thirst, dry mouth, poor skin turgor or decreased urine output, dehydration likely"
(system_diagnosis_rule
  "Diagnose probable dehydration from palpitations"
  (diagnosis
    (snomed_concept "Dehydration" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (or
      (clinical_finding (snomed_concept "Thirst due to water deprivation" "finding"))
      (clinical_finding (snomed_concept "Xerostomia" "finding"))
      (clinical_finding (snomed_concept "Decreased skin turgor" "finding"))
      (clinical_finding (snomed_concept "Decreased urine output" "finding"))
    )
  )
)
;; "If none of the above, consider thyroid or electrolyte abnormalities."
;; Only the representable parts of "none of the above" are excluded: temperature >= 38 °C and the
;; dehydration signs. ECG, Hb, pregnancy test and medication review cannot be expressed.
(system_diagnosis_rule
  "Diagnose possible thyroid disorder from palpitations"
  (diagnosis
    (snomed_concept "Disorder of thyroid gland" "disorder")
    possible
  )
  adult
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (< (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
    (no (clinical_finding (snomed_concept "Thirst due to water deprivation" "finding")))
    (no (clinical_finding (snomed_concept "Xerostomia" "finding")))
    (no (clinical_finding (snomed_concept "Decreased skin turgor" "finding")))
    (no (clinical_finding (snomed_concept "Decreased urine output" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose possible electrolyte imbalance from palpitations"
  (diagnosis
    (snomed_concept "Electrolyte imbalance" "disorder")
    possible
  )
  adult
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (< (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
    (no (clinical_finding (snomed_concept "Thirst due to water deprivation" "finding")))
    (no (clinical_finding (snomed_concept "Xerostomia" "finding")))
    (no (clinical_finding (snomed_concept "Decreased skin turgor" "finding")))
    (no (clinical_finding (snomed_concept "Decreased urine output" "finding")))
  )
)
;; Red box. Hb < 8 is not representable (no Hb observable or unit).
;; Faint or loss of consciousness (a recorded Syncope is a kind of loss of consciousness, so it matches)
(system_priority_evaluation
  "Urgent: palpitations with loss of consciousness"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (clinical_finding (snomed_concept "Loss of consciousness" "finding"))
  )
)
;; Dizziness or light-headedness (Dizziness is a common symptom, already recorded; light-headedness
;; is taken to be reported as dizziness)
(system_priority_evaluation
  "Urgent: palpitations with dizziness"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (clinical_finding (snomed_concept "Dizziness" "finding"))
  )
)
;; Confusion
(system_priority_evaluation
  "Urgent: palpitations with clouded consciousness"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
  )
)
;; Chest pain
(system_priority_evaluation
  "Urgent: palpitations with chest pain"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (clinical_finding (snomed_concept "Chest pain" "finding"))
  )
)
;; BP >= 180/110 or < 90/60
(system_priority_evaluation
  "Urgent: palpitations with systolic blood pressure ≥ 180 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180)
  )
)

(system_priority_evaluation
  "Urgent: palpitations with diastolic blood pressure ≥ 110 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110)
  )
)

(system_priority_evaluation
  "Urgent: palpitations with systolic blood pressure < 90 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
  )
)

(system_priority_evaluation
  "Urgent: palpitations with diastolic blood pressure < 60 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (< (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60)
  )
)
;; Pulse irregular, > 150 or < 50
(system_priority_evaluation
  "Urgent: palpitations with pulse irregular"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (clinical_finding (snomed_concept "Pulse irregular" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: palpitations with pulse, function > 150 bpm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (> (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 150)
  )
)

(system_priority_evaluation
  "Urgent: palpitations with pulse, function < 50 bpm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (< (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 50)
  )
)
;; Fingerprick glucose < 3 (< 4 if diabetes)

(system_priority_evaluation
  "Urgent: palpitations with blood glucose status < 3 mmol/L"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (< (measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L) 3)
  )
)

(system_priority_evaluation
  "Urgent: palpitations with diabetes mellitus (known present) and blood glucose status < 4 mmol/L"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
    (< (measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L) 4)
  )
)
;; Calf or thigh pain and/or swelling
(system_priority_evaluation
  "Urgent: palpitations with pain in calf"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (clinical_finding (snomed_concept "Pain in calf" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: palpitations with thigh pain"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (clinical_finding (snomed_concept "Thigh pain" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: palpitations with swollen calf"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (clinical_finding (snomed_concept "Swollen calf" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: palpitations with swelling (site: thigh structure)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Thigh structure" "body structure")))
  )
)
;; Difficulty breathing, respiratory rate >= 30 or oxygen saturation < 94%. Difficulty breathing is
;; the recorded common symptom Dyspnea
(system_priority_evaluation
  "Urgent: palpitations with dyspnea"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (clinical_finding (snomed_concept "Dyspnea" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: palpitations with respiratory rate ≥ 30 bpm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (>= (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
  )
)

(system_priority_evaluation
  "Urgent: palpitations with hemoglobin saturation with oxygen < 94 %"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (< (measurement (snomed_concept "Hemoglobin saturation with oxygen" "observable entity") %) 94)
  )
)
;; Difficulty breathing worse on lying flat and leg swelling, heart failure likely
(system_priority_evaluation
  "Urgent: palpitations with heart failure"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (active (condition (snomed_concept "Heart failure" "disorder")))
  )
)
;; New sudden asymmetric weakness or numbness, difficulty speaking or visual disturbance (stroke/TIA):
;; the Focal neurology warning sign (Cerebrovascular accident) already makes the patient Very urgent
