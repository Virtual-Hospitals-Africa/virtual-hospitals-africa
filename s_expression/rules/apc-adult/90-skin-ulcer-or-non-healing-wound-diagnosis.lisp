;; Page 90 - SKIN ULCER OR NON-HEALING WOUND: DIAGNOSIS
;; See 90-skin-ulcer-or-non-healing-wound-diagnosis-flowchart.md
;; Gate, then follow up: the first task asks only the red box's key findings (infection, exercise
;; muscle pain) and the flowchart's first question's gate (bedridden / wheelchair). Infection opens
;; its systemic and severe signs. Exercise muscle pain (claudication) makes critical limb ischaemia
;; possible: page 80's gated follow-up asks pain at rest and gangrene, and page 80 makes it probable.
;; The flowchart is a chain: each question is its own task, opened by the previous question's No.
(task
  "Check for urgent skin ulcer or non-healing wound conditions"
  adult
  (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
      (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
  (check_for
    ;; Infection (surrounding skin red/warm/swollen): opens its signs below
    (clinical_finding (snomed_concept "Infected ulcer of skin" "disorder"))
    (clinical_finding (snomed_concept "Local infection of wound" "disorder"))

    ;; Muscle pain in legs or buttocks on exercise: critical limb ischaemia possible (page 80
    ;; follows up); also the arterial-ulcer question (Q3)
    (clinical_finding (snomed_concept "Intermittent claudication" "finding"))

    ;; Q1, first half: bedridden or in wheelchair (opens the pressure ulcer sites)
    (clinical_finding (snomed_concept "Bed-ridden" "finding"))
    (clinical_finding (snomed_concept "Dependence on wheelchair" "finding"))
  )
)
;; Red box bullet 1: "Infection with any of: systolic BP < 80, pulse > 100, temperature >= 38°C (vitals),
;; confused, blisters, crepitus or severe pain"
(task
  "Check for severe infection of a skin ulcer or non-healing wound"
  adult
  (and (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
           (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
       (or (clinical_finding (snomed_concept "Infected ulcer of skin" "disorder"))
           (clinical_finding (snomed_concept "Local infection of wound" "disorder"))))
  (check_for
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
    (clinical_finding (snomed_concept "Blister of skin" "disorder"))
    (clinical_finding (snomed_concept "Subcutaneous crepitus" "finding"))
    (clinical_finding (snomed_concept "Severe pain" "finding"))
  )
)
;; Q1, second half: "is ulcer in common pressure ulcer site (see below)?" (sites from the page's figure)
(task
  "Check for an ulcer at a pressure ulcer site"
  adult
  (and (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
           (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
       (or (clinical_finding (snomed_concept "Bed-ridden" "finding"))
           (clinical_finding (snomed_concept "Dependence on wheelchair" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Occipital region structure" "body structure")))
    (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of vertebral column" "body structure")))
    (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of scapular region of back" "body structure")))
    (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Elbow region structure" "body structure")))
    (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Sacral region back structure" "body structure")))
    (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Hip region structure" "body structure")))
    (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Ankle region structure" "body structure")))
    (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Heel structure" "body structure")))
  )
)
;; Q2, asked on Q1 = No: "Is ulcer on the lower leg or foot?"
(task
  "Check whether the ulcer is on the lower leg or foot"
  adult
  (and (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
           (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
       ;; Q1 = No
       (or (and (no (clinical_finding (snomed_concept "Bed-ridden" "finding")))
                (no (clinical_finding (snomed_concept "Dependence on wheelchair" "finding"))))
           (and
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Occipital region structure" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of vertebral column" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of scapular region of back" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Elbow region structure" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Sacral region back structure" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Hip region structure" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Ankle region structure" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Heel structure" "body structure")))))))
  (check_for
    (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of lower limb from knee to ankle" "body structure")))
    (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Foot structure" "body structure")))
  )
)
;; Q3, asked on Q1 = No and Q2 = Yes: "Does patient have muscle pain in legs/buttocks on exercise
;; (first task) or reduced/absent foot pulses?". Q4 and Q5 need Q3's Nos, so they follow Q1 = No too.
(task
  "Check foot pulses in a lower leg or foot ulcer"
  adult
  (and (or (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of lower limb from knee to ankle" "body structure")))
           (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Foot structure" "body structure"))))
       ;; Q1 = No
       (or (and (no (clinical_finding (snomed_concept "Bed-ridden" "finding")))
                (no (clinical_finding (snomed_concept "Dependence on wheelchair" "finding"))))
           (and
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Occipital region structure" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of vertebral column" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of scapular region of back" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Elbow region structure" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Sacral region back structure" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Hip region structure" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Ankle region structure" "body structure"))))
             (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Heel structure" "body structure")))))))
  (check_for
    (clinical_finding (snomed_concept "Weak arterial pulse" "finding") (finding_site (snomed_concept "Foot structure" "body structure")))
    (clinical_finding (snomed_concept "Foot pulse absent" "finding"))
  )
)
;; Q4, asked on Q3 = No: "Is there darkening of skin around ulcer, varicose veins or chronic swelling of the leg?"
(task
  "Check for venous ulcer features in a lower leg or foot ulcer"
  adult
  (and (or (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of lower limb from knee to ankle" "body structure")))
           (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Foot structure" "body structure"))))
       ;; Q3 = No
       (no (clinical_finding (snomed_concept "Intermittent claudication" "finding")))
       (no (clinical_finding (snomed_concept "Weak arterial pulse" "finding") (finding_site (snomed_concept "Foot structure" "body structure"))))
       (no (clinical_finding (snomed_concept "Foot pulse absent" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder"))
    (clinical_finding (snomed_concept "Varicose veins of lower extremity" "disorder"))
    (clinical_finding (snomed_concept "Swelling of lower limb" "finding") (qualifier (snomed_concept "Chronic" "qualifier value")))
  )
)
;; Q5, asked on Q4 = No: "Is patient known with diabetes?"
(task
  "Check for known diabetes in a lower leg or foot ulcer"
  adult
  (and (or (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of lower limb from knee to ankle" "body structure")))
           (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Foot structure" "body structure"))))
       ;; Q3 = No
       (no (clinical_finding (snomed_concept "Intermittent claudication" "finding")))
       (no (clinical_finding (snomed_concept "Weak arterial pulse" "finding") (finding_site (snomed_concept "Foot structure" "body structure"))))
       (no (clinical_finding (snomed_concept "Foot pulse absent" "finding")))
       ;; Q4 = No
       (no (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder")))
       (no (clinical_finding (snomed_concept "Varicose veins of lower extremity" "disorder")))
       (no (clinical_finding (snomed_concept "Swelling of lower limb" "finding") (qualifier (snomed_concept "Chronic" "qualifier value")))))
  (check_for
    (clinical_finding (snomed_concept "Diabetes mellitus" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose probable pressure ulcer (APC 2026 page 90)"
  (diagnosis
    (snomed_concept "Pressure injury" "disorder")
    probable
  )
  adult
  ;; Q1 = Yes
  (and
    (or (clinical_finding (snomed_concept "Bed-ridden" "finding"))
        (clinical_finding (snomed_concept "Dependence on wheelchair" "finding")))
    (or
      (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Occipital region structure" "body structure")))
      (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of vertebral column" "body structure")))
      (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of scapular region of back" "body structure")))
      (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Elbow region structure" "body structure")))
      (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Sacral region back structure" "body structure")))
      (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Hip region structure" "body structure")))
      (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Ankle region structure" "body structure")))
      (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Heel structure" "body structure")))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable arterial (ischaemic) ulcer (APC 2026 page 90)"
  (diagnosis
    (snomed_concept "Ischemic ulcer of lower limb" "disorder")
    probable
  )
  adult
  ;; Q1 = No, Q2 = Yes, Q3 = Yes
  (and
    (or (and (no (clinical_finding (snomed_concept "Bed-ridden" "finding")))
             (no (clinical_finding (snomed_concept "Dependence on wheelchair" "finding"))))
        (and
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Occipital region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of vertebral column" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of scapular region of back" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Elbow region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Sacral region back structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Hip region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Ankle region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Heel structure" "body structure"))))
        ))
    (or (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of lower limb from knee to ankle" "body structure")))
        (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Foot structure" "body structure"))))
    (or (clinical_finding (snomed_concept "Intermittent claudication" "finding"))
        (clinical_finding (snomed_concept "Weak arterial pulse" "finding") (finding_site (snomed_concept "Foot structure" "body structure")))
        (clinical_finding (snomed_concept "Foot pulse absent" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable venous ulcer (APC 2026 page 90)"
  (diagnosis
    (snomed_concept "Venous ulcer of lower limb" "disorder")
    probable
  )
  adult
  ;; Q1 = No, Q2 = Yes, Q3 = No, Q4 = Yes
  (and
    (or (and (no (clinical_finding (snomed_concept "Bed-ridden" "finding")))
             (no (clinical_finding (snomed_concept "Dependence on wheelchair" "finding"))))
        (and
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Occipital region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of vertebral column" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of scapular region of back" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Elbow region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Sacral region back structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Hip region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Ankle region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Heel structure" "body structure"))))
        ))
    (or (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of lower limb from knee to ankle" "body structure")))
        (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Foot structure" "body structure"))))
    (no (clinical_finding (snomed_concept "Intermittent claudication" "finding")))
    (no (clinical_finding (snomed_concept "Weak arterial pulse" "finding") (finding_site (snomed_concept "Foot structure" "body structure"))))
    (no (clinical_finding (snomed_concept "Foot pulse absent" "finding")))
    (or (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder"))
        (clinical_finding (snomed_concept "Varicose veins of lower extremity" "disorder"))
        (clinical_finding (snomed_concept "Swelling of lower limb" "finding") (qualifier (snomed_concept "Chronic" "qualifier value"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable diabetic ulcer (APC 2026 page 90)"
  (diagnosis
    (snomed_concept "Skin ulcer due to diabetes mellitus" "disorder")
    probable
  )
  adult
  ;; Q1 = No, Q2 = Yes, Q3 = No, Q4 = No, Q5 = Yes
  (and
    (or (and (no (clinical_finding (snomed_concept "Bed-ridden" "finding")))
             (no (clinical_finding (snomed_concept "Dependence on wheelchair" "finding"))))
        (and
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Occipital region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of vertebral column" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of scapular region of back" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Elbow region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Sacral region back structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Hip region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Ankle region structure" "body structure"))))
          (no (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Heel structure" "body structure"))))
        ))
    (or (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Structure of lower limb from knee to ankle" "body structure")))
        (clinical_finding (snomed_concept "Skin ulcer" "disorder") (finding_site (snomed_concept "Foot structure" "body structure"))))
    (no (clinical_finding (snomed_concept "Intermittent claudication" "finding")))
    (no (clinical_finding (snomed_concept "Weak arterial pulse" "finding") (finding_site (snomed_concept "Foot structure" "body structure"))))
    (no (clinical_finding (snomed_concept "Foot pulse absent" "finding")))
    (no (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder")))
    (no (clinical_finding (snomed_concept "Varicose veins of lower extremity" "disorder")))
    (no (clinical_finding (snomed_concept "Swelling of lower limb" "finding") (qualifier (snomed_concept "Chronic" "qualifier value"))))
    (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: skin ulcer or non-healing wound with infection and systemic or severe signs: systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
      (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
    (or (clinical_finding (snomed_concept "Infected ulcer of skin" "disorder"))
        (clinical_finding (snomed_concept "Local infection of wound" "disorder")))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: skin ulcer or non-healing wound with infection and systemic or severe signs: pulse, function > 100 bpm"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
      (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
    (or (clinical_finding (snomed_concept "Infected ulcer of skin" "disorder"))
        (clinical_finding (snomed_concept "Local infection of wound" "disorder")))
    (> (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
  )
)

(system_priority_evaluation
  "Urgent: skin ulcer or non-healing wound with infection and systemic or severe signs: body temperature ≥ 38 °C"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
      (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
    (or (clinical_finding (snomed_concept "Infected ulcer of skin" "disorder"))
        (clinical_finding (snomed_concept "Local infection of wound" "disorder")))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
  )
)

(system_priority_evaluation
  "Urgent: skin ulcer or non-healing wound with infection and systemic or severe signs: acute confusion"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
      (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
    (or (clinical_finding (snomed_concept "Infected ulcer of skin" "disorder"))
        (clinical_finding (snomed_concept "Local infection of wound" "disorder")))
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: skin ulcer or non-healing wound with infection and systemic or severe signs: blister of skin"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
      (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
    (or (clinical_finding (snomed_concept "Infected ulcer of skin" "disorder"))
        (clinical_finding (snomed_concept "Local infection of wound" "disorder")))
    (clinical_finding (snomed_concept "Blister of skin" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: skin ulcer or non-healing wound with infection and systemic or severe signs: subcutaneous crepitus"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
      (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
    (or (clinical_finding (snomed_concept "Infected ulcer of skin" "disorder"))
        (clinical_finding (snomed_concept "Local infection of wound" "disorder")))
    (clinical_finding (snomed_concept "Subcutaneous crepitus" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: skin ulcer or non-healing wound with infection and systemic or severe signs: severe pain"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
      (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
    (or (clinical_finding (snomed_concept "Infected ulcer of skin" "disorder"))
        (clinical_finding (snomed_concept "Local infection of wound" "disorder")))
    (clinical_finding (snomed_concept "Severe pain" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: skin ulcer or non-healing wound with critical limb ischaemia"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Skin ulcer" "disorder"))
      (clinical_finding (snomed_concept "Wound, non-healed" "morphologic abnormality")))
    (active (condition (snomed_concept "Critical lower limb ischemia" "disorder")))
  )
)
