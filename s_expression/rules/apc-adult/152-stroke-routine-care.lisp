;; Page 152 - Stroke: routine care
;; "Sudden onset of one or more of the following suggests a stroke (or a TIA if symptoms lasted
;; < 24 hours and resolved completely)" and the red box "Give urgent attention to the patient with
;; a new stroke/TIA". Every red-box bullet is management and is not encoded.
;; Gate: one task per bullet of the symptom list, opened only by a symptom from that bullet, asks
;; whether that bullet's symptoms started suddenly. A sudden-onset symptom makes stroke possible,
;; which opens the TIA question.

;; Bullet 1: weakness or numbness of face/arm/leg
(task
  "Check for sudden weakness or numbness (stroke)"
  adult
  (or
    (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
    (clinical_finding (snomed_concept "Muscle weakness of upper limb" "finding"))
    (clinical_finding (snomed_concept "Weakness of muscle of lower limb" "finding"))
    (clinical_finding (snomed_concept "Numbness of face" "finding"))
    (clinical_finding (snomed_concept "Numbness of upper limb" "finding"))
    (clinical_finding (snomed_concept "Numbness of lower limb" "finding"))
  )
  (check_for
    (clinical_finding (snomed_concept "Weakness of face muscles" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Muscle weakness of upper limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Weakness of muscle of lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness of face" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness of upper limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness of lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; Bullet 2: blurred or decreased vision in one/both eyes or double vision
(task
  "Check for sudden vision change (stroke)"
  adult
  (or
    (clinical_finding (snomed_concept "Blurring of visual image" "finding"))
    (clinical_finding (snomed_concept "Reduced visual acuity" "finding"))
    (clinical_finding (snomed_concept "Diplopia" "disorder"))
  )
  (check_for
    (clinical_finding (snomed_concept "Blurring of visual image" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Reduced visual acuity" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Diplopia" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; Bullet 3: difficulty speaking or understanding
(task
  "Check for sudden difficulty speaking or understanding (stroke)"
  adult
  (or
    (clinical_finding (snomed_concept "Difficulty talking" "finding"))
    (clinical_finding (snomed_concept "Difficulty understanding verbal language" "finding"))
  )
  (check_for
    (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty understanding verbal language" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; Bullet 4: difficulty walking, dizziness, loss of balance or co-ordination
(task
  "Check for sudden difficulty walking, dizziness or loss of balance (stroke)"
  adult
  (or
    (clinical_finding (snomed_concept "Difficulty walking" "finding"))
    (clinical_finding (snomed_concept "Dizziness" "finding"))
    (clinical_finding (snomed_concept "Impairment of balance" "finding"))
    (clinical_finding (snomed_concept "Decreased coordination" "finding"))
  )
  (check_for
    (clinical_finding (snomed_concept "Difficulty walking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Impairment of balance" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Decreased coordination" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; "... suggests a stroke (or a TIA if symptoms lasted < 24 hours and resolved completely)"
(task
  "Check for new TIA in suspected stroke"
  adult
  (diagnosis (snomed_concept "Cerebrovascular accident" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Transient ischemic attack" "disorder") (qualifier (snomed_concept "New" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose possible stroke from sudden-onset neurological symptoms"
  (diagnosis
    (snomed_concept "Cerebrovascular accident" "disorder")
    possible
  )
  adult
  (or
    (clinical_finding (snomed_concept "Weakness of face muscles" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Muscle weakness of upper limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Weakness of muscle of lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness of face" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness of upper limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness of lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Blurring of visual image" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Reduced visual acuity" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Diplopia" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty understanding verbal language" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty walking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Impairment of balance" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Decreased coordination" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: weakness of face muscles (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Weakness of face muscles" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: muscle weakness of upper limb (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Muscle weakness of upper limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: weakness of muscle of lower limb (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Weakness of muscle of lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: numbness of face (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Numbness of face" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: numbness of upper limb (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Numbness of upper limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: numbness of lower limb (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Numbness of lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: blurring of visual image (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Blurring of visual image" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: reduced visual acuity (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Reduced visual acuity" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: diplopia (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Diplopia" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: difficulty talking (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: difficulty understanding verbal language (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Difficulty understanding verbal language" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: difficulty walking (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Difficulty walking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: dizziness (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: impairment of balance (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Impairment of balance" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: decreased coordination (sudden onset)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Decreased coordination" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)

;; Recorded stroke: the Focal neurology warning sign
(system_priority_evaluation
  "Urgent: new stroke/TIA: cerebrovascular accident"
  adult
  Urgent
  (clinical_finding (snomed_concept "Cerebrovascular accident" "disorder"))
)

(system_priority_evaluation
  "Urgent: new stroke/TIA: transient ischemic attack (new)"
  adult
  Urgent
  (clinical_finding (snomed_concept "Transient ischemic attack" "disorder") (qualifier (snomed_concept "New" "qualifier value")))
)
