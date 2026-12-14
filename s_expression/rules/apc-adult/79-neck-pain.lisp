;; Page 79 - Neck pain
;; Gate, then follow up: each section's first task asks only the red box's key and stand-alone
;; findings. Neck stiffness makes meningitis possible, a recent neck injury opens the x-ray
;; question, a recent arm injury makes a fracture possible, and the arm's site (wrist/hand, elbow,
;; thumb) opens that column's question.
;; Top half of the page: NECK PAIN (red box 2 in the element list).
(task
  "Check for urgent neck pain conditions"
  adult
  (clinical_finding (snomed_concept "Neck pain" "finding"))
  (check_for
    ;; Neck stiffness: meningitis possible
    (clinical_finding (snomed_concept "Stiff neck" "finding"))

    ;; Neurological symptoms in arms/legs
    (clinical_finding (snomed_concept "Muscle weakness of limb" "finding"))
    (clinical_finding (snomed_concept "Numbness of limbs" "finding"))
    (clinical_finding (snomed_concept "Clumsiness" "finding"))
    (clinical_finding (snomed_concept "Stiff limbs" "finding"))
    (clinical_finding (snomed_concept "Abnormal gait" "finding"))
    (clinical_finding (snomed_concept "Decreased coordination" "finding"))

    ;; Recent injury (opens the x-ray question below)
    (clinical_finding (snomed_concept "Injury of neck" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)
;; Neck red box bullet 1: "Neck stiffness and any of: temperature >= 38°C, headache, drowsy/confused
;; or purple/red rash: meningitis likely". Temperature is a vital and headache a common symptom.
(task
  "Check for meningitis in neck pain"
  adult
  (diagnosis (snomed_concept "Meningitis" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Drowsy" "finding"))
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
    (clinical_finding (snomed_concept "Purpuric rash" "disorder"))
    (clinical_finding (snomed_concept "Erythematous rash" "disorder"))
  )
  ;; None of these (and no headache, temperature < 38) means meningitis is improbable
  rules_out_diagnosis
)
;; Neck red box bullet 3: "Recent injury and x-ray unavailable/abnormal or neurological symptoms"
;; (neurological symptoms are asked in the first task)
(task
  "Check cervical spine x-ray after recent neck injury"
  adult
  (and (clinical_finding (snomed_concept "Neck pain" "finding"))
       (clinical_finding (snomed_concept "Injury of neck" "disorder") (qualifier (snomed_concept "Recent" "qualifier value"))))
  (check_for
    (clinical_finding (snomed_concept "Plain X-ray of cervical spine abnormal" "finding"))
  )
)

;; Bottom half of the page: ARM OR HAND SYMPTOMS (red box 1 in the element list).
(task
  "Check for urgent arm or hand conditions"
  adult
  (or
    (clinical_finding (snomed_concept "Finding of upper limb" "finding"))
    (clinical_finding (finding_site (snomed_concept "Upper limb structure" "body structure")))
    (clinical_finding (finding_site (snomed_concept "Hand structure" "body structure")))
  )
  (check_for
    ;; Arm pain with chest pain (chest pain is a warning sign, already recorded)
    (clinical_finding (snomed_concept "Pain in upper limb" "finding"))

    ;; Recent injury: fracture possible
    (clinical_finding (snomed_concept "Injury of upper extremity" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))

    ;; New sudden onset of weakness of arm: consider stroke or TIA
    (clinical_finding (snomed_concept "Muscle weakness of upper limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; Arm red box bullet 2: "If recent injury and severe pain/swelling or deformity, fracture likely"
(task
  "Check for fracture after recent arm injury"
  adult
  (diagnosis (snomed_concept "Fracture of upper limb" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Pain in upper limb" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling of upper limb" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Deformity of upper limb" "finding"))
  )
  ;; None of these: fracture improbable
  rules_out_diagnosis
)
;; The approach's joint question and its site columns: each site opens its own column's question
(task
  "Check for causes of arm or hand symptoms"
  adult
  (or
    (clinical_finding (snomed_concept "Finding of upper limb" "finding"))
    (clinical_finding (finding_site (snomed_concept "Upper limb structure" "body structure")))
    (clinical_finding (finding_site (snomed_concept "Hand structure" "body structure")))
  )
  (check_for
    ;; Joint warm/tender/swollen or unable to do all actions comfortably: joint problem likely (-> 77)
    (clinical_finding (snomed_concept "Joint warm" "finding"))
    (clinical_finding (snomed_concept "Tenderness of joint" "finding"))
    (clinical_finding (snomed_concept "Joint swelling" "finding"))
    (clinical_finding (snomed_concept "Limitation of joint movement" "finding"))

    ;; Painful shoulder: referred pain likely
    (clinical_finding (snomed_concept "Pain of shoulder region" "finding"))

    ;; Wrist/hand pain (also opens the thumb column: the thumb is part of the hand)
    (clinical_finding (snomed_concept "Pain of wrist region" "finding"))
    (clinical_finding (snomed_concept "Hand pain" "finding"))

    ;; Elbow pain
    (clinical_finding (snomed_concept "Pain of elbow region" "finding"))
  )
)
;; Column 2: "Wrist/hand pain: intermittent, worse at night, relieved by shaking": carpal tunnel syndrome likely
(task
  "Check for carpal tunnel syndrome in wrist or hand pain"
  adult
  (or (clinical_finding (snomed_concept "Pain of wrist region" "finding"))
      (clinical_finding (snomed_concept "Hand pain" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Pain of wrist region" "finding") (qualifier (snomed_concept "Intermittent" "qualifier value")) (qualifier (snomed_concept "Night time" "qualifier value")))
    (clinical_finding (snomed_concept "Hand pain" "finding") (qualifier (snomed_concept "Intermittent" "qualifier value")) (qualifier (snomed_concept "Night time" "qualifier value")))
  )
)
;; Column 3: "Elbow pain with or after elbow flexion/extension": tennis or golfer's elbow likely
(task
  "Check for tennis or golfer's elbow in elbow pain"
  adult
  (clinical_finding (snomed_concept "Pain of elbow region" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Pain provoked by movement" "finding") (finding_site (snomed_concept "Elbow region structure" "body structure")))
  )
)
;; Column 4: "Thumb pain: worse with thumb/wrist movement or catching/locking of finger": tenosynovitis likely
(task
  "Check for tenosynovitis in hand or wrist pain"
  adult
  (or (clinical_finding (snomed_concept "Pain of wrist region" "finding"))
      (clinical_finding (snomed_concept "Hand pain" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Pain in thumb" "finding"))
    (clinical_finding (snomed_concept "Pain provoked by movement" "finding") (finding_site (snomed_concept "Thumb structure" "body structure")))
    (clinical_finding (snomed_concept "Pain provoked by movement" "finding") (finding_site (snomed_concept "Wrist region structure" "body structure")))
    (clinical_finding (snomed_concept "Joint catching" "finding") (finding_site (snomed_concept "Finger structure" "body structure")))
    (clinical_finding (snomed_concept "Locking of joint" "finding") (finding_site (snomed_concept "Finger structure" "body structure")))
  )
)

;; Neck pain: neck stiffness makes meningitis possible
(system_diagnosis_rule
  "Diagnose possible meningitis from neck pain with neck stiffness"
  (diagnosis
    (snomed_concept "Meningitis" "disorder")
    possible
  )
  adult
  (and (clinical_finding (snomed_concept "Neck pain" "finding"))
       (clinical_finding (snomed_concept "Stiff neck" "finding")))
)

;; Neck pain: meningitis likely
(system_diagnosis_rule
  "Diagnose probable meningitis from neck pain page"
  (diagnosis
    (snomed_concept "Meningitis" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Stiff neck" "finding"))
       (or (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
           (clinical_finding (snomed_concept "Headache" "finding"))
           (clinical_finding (snomed_concept "Drowsy" "finding"))
           (clinical_finding (snomed_concept "Acute confusion" "finding"))
           (clinical_finding (snomed_concept "Purpuric rash" "disorder"))
           (clinical_finding (snomed_concept "Erythematous rash" "disorder"))))
)

;; Arm or hand symptoms: a recent injury makes a fracture possible
(system_diagnosis_rule
  "Diagnose possible fracture of upper limb from recent arm injury"
  (diagnosis
    (snomed_concept "Fracture of upper limb" "disorder")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Injury of upper extremity" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
)

;; Arm or hand symptoms: fracture likely
(system_diagnosis_rule
  "Diagnose probable fracture of upper limb from arm or hand symptoms"
  (diagnosis
    (snomed_concept "Fracture of upper limb" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Injury of upper extremity" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
       (or (clinical_finding (snomed_concept "Pain in upper limb" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
           (clinical_finding (snomed_concept "Swelling of upper limb" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
           (clinical_finding (snomed_concept "Deformity of upper limb" "finding"))))
)

;; Arm or hand symptoms: consider stroke or TIA
(system_diagnosis_rule
  "Diagnose possible stroke from sudden arm weakness"
  (diagnosis
    (snomed_concept "Cerebrovascular accident" "disorder")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Muscle weakness of upper limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)
(system_diagnosis_rule
  "Diagnose possible TIA from sudden arm weakness"
  (diagnosis
    (snomed_concept "Transient ischemic attack" "disorder")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Muscle weakness of upper limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

;; Arm or hand symptoms: joint problem likely (-> page 77)
(system_diagnosis_rule
  "Diagnose probable joint problem from arm or hand symptoms"
  (diagnosis
    (snomed_concept "Arthropathy" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Finding of upper limb" "finding"))
       (or (clinical_finding (snomed_concept "Joint warm" "finding"))
           (clinical_finding (snomed_concept "Tenderness of joint" "finding"))
           (clinical_finding (snomed_concept "Joint swelling" "finding"))
           (clinical_finding (snomed_concept "Limitation of joint movement" "finding"))))
)

;; Arm or hand symptoms, not urgent: painful shoulder -> referred pain likely
(system_diagnosis_rule
  "Diagnose probable referred pain from painful shoulder"
  (diagnosis
    (snomed_concept "Referred pain" "finding")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Pain of shoulder region" "finding"))
)

;; Wrist/hand pain -> carpal tunnel syndrome likely
(system_diagnosis_rule
  "Diagnose probable carpal tunnel syndrome from wrist or hand pain"
  (diagnosis
    (snomed_concept "Carpal tunnel syndrome" "disorder")
    probable
  )
  adult
  (or (clinical_finding (snomed_concept "Pain of wrist region" "finding") (qualifier (snomed_concept "Intermittent" "qualifier value")) (qualifier (snomed_concept "Night time" "qualifier value")))
      (clinical_finding (snomed_concept "Hand pain" "finding") (qualifier (snomed_concept "Intermittent" "qualifier value")) (qualifier (snomed_concept "Night time" "qualifier value"))))
)

;; Elbow pain with/after flexion/extension -> tennis or golfer's elbow likely
(system_diagnosis_rule
  "Diagnose probable elbow tendinopathy from elbow pain on movement"
  (diagnosis
    (snomed_concept "Elbow tendinopathy" "disorder")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Pain provoked by movement" "finding") (finding_site (snomed_concept "Elbow region structure" "body structure")))
)

;; Thumb pain worse with thumb/wrist movement or catching/locking of finger -> tenosynovitis likely
(system_diagnosis_rule
  "Diagnose probable tenosynovitis from thumb pain or finger locking"
  (diagnosis
    (snomed_concept "Tenosynovitis" "disorder")
    probable
  )
  adult
  (or (and (clinical_finding (snomed_concept "Pain in thumb" "finding"))
           (or (clinical_finding (snomed_concept "Pain provoked by movement" "finding") (finding_site (snomed_concept "Thumb structure" "body structure")))
               (clinical_finding (snomed_concept "Pain provoked by movement" "finding") (finding_site (snomed_concept "Wrist region structure" "body structure")))))
      (clinical_finding (snomed_concept "Joint catching" "finding") (finding_site (snomed_concept "Finger structure" "body structure")))
      (clinical_finding (snomed_concept "Locking of joint" "finding") (finding_site (snomed_concept "Finger structure" "body structure"))))
)

(system_priority_evaluation
  "Urgent: neck pain with meningitis, neurological symptoms or recent injury: meningitis"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Neck pain" "finding"))
    (active (condition (snomed_concept "Meningitis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: neck pain with meningitis, neurological symptoms or recent injury: muscle weakness of limb"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Neck pain" "finding"))
    (clinical_finding (snomed_concept "Muscle weakness of limb" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: neck pain with meningitis, neurological symptoms or recent injury: numbness of limbs"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Neck pain" "finding"))
    (clinical_finding (snomed_concept "Numbness of limbs" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: neck pain with meningitis, neurological symptoms or recent injury: clumsiness"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Neck pain" "finding"))
    (clinical_finding (snomed_concept "Clumsiness" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: neck pain with meningitis, neurological symptoms or recent injury: stiff limbs"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Neck pain" "finding"))
    (clinical_finding (snomed_concept "Stiff limbs" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: neck pain with meningitis, neurological symptoms or recent injury: abnormal gait"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Neck pain" "finding"))
    (clinical_finding (snomed_concept "Abnormal gait" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: neck pain with meningitis, neurological symptoms or recent injury: decreased coordination"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Neck pain" "finding"))
    (clinical_finding (snomed_concept "Decreased coordination" "finding"))
  )
)
;; Recent injury and (x-ray abnormal [unavailable not representable] or neurological symptoms)

(system_priority_evaluation
  "Urgent: neck pain with meningitis, neurological symptoms or recent injury: injury of neck (recent) and plain X-ray of cervical spine abnormal …"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Neck pain" "finding"))
    (clinical_finding (snomed_concept "Injury of neck" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
    (or (clinical_finding (snomed_concept "Plain X-ray of cervical spine abnormal" "finding"))
        (clinical_finding (snomed_concept "Muscle weakness of limb" "finding"))
        (clinical_finding (snomed_concept "Numbness of limbs" "finding"))
        (clinical_finding (snomed_concept "Clumsiness" "finding"))
        (clinical_finding (snomed_concept "Stiff limbs" "finding"))
        (clinical_finding (snomed_concept "Abnormal gait" "finding"))
        (clinical_finding (snomed_concept "Decreased coordination" "finding")))
  )
)

(system_priority_evaluation
  "Urgent: arm or hand symptoms with chest pain, fracture or sudden weakness: pain in upper limb and chest pain"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Finding of upper limb" "finding"))
      (clinical_finding (finding_site (snomed_concept "Upper limb structure" "body structure")))
      (clinical_finding (finding_site (snomed_concept "Hand structure" "body structure")))
    )
    (clinical_finding (snomed_concept "Pain in upper limb" "finding"))
    (clinical_finding (snomed_concept "Chest pain" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: arm or hand symptoms with chest pain, fracture or sudden weakness: fracture of upper limb"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Finding of upper limb" "finding"))
      (clinical_finding (finding_site (snomed_concept "Upper limb structure" "body structure")))
      (clinical_finding (finding_site (snomed_concept "Hand structure" "body structure")))
    )
    (active (condition (snomed_concept "Fracture of upper limb" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: arm or hand symptoms with chest pain, fracture or sudden weakness: muscle weakness of upper limb (sudden onset)"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Finding of upper limb" "finding"))
      (clinical_finding (finding_site (snomed_concept "Upper limb structure" "body structure")))
      (clinical_finding (finding_site (snomed_concept "Hand structure" "body structure")))
    )
    (clinical_finding (snomed_concept "Muscle weakness of upper limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
