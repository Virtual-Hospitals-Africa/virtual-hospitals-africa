;; Page 77 - Joint symptoms
;; See 77-joint-symptoms-flowchart.md for the page's algorithm and how each node maps to a rule.
;; Gate, then follow up: the first task asks only the flowchart's Q1 signs, recent injury and the
;; red box's stand-alone and key findings. Recent injury makes a fracture possible and known gout
;; makes acute gout possible; each brings its own follow-up below. The flowchart's later questions
;; (Q4, Q5) are asked only on the earlier answers that lead to them.
(task
  "Check for urgent joint symptom conditions"
  adult
  (or
    (clinical_finding (snomed_concept "Pain of joint" "finding"))
    (clinical_finding (finding_site (snomed_concept "Joint structure" "body structure")))
  )
  (check_for
    ;; Flowchart Q1 (joint warm/tender/swollen or unable to do all actions); with extremely painful,
    ;; also the red box's septic arthritis
    (clinical_finding (snomed_concept "Joint warm" "finding"))
    (clinical_finding (snomed_concept "Tenderness of joint" "finding"))
    (clinical_finding (snomed_concept "Joint swelling" "finding"))
    (clinical_finding (snomed_concept "Limitation of joint movement" "finding"))
    (clinical_finding (snomed_concept "Pain of joint" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))

    ;; Flowchart Q2 (recent injury); within 48 hours, a fracture is possible (red box)
    (clinical_finding (snomed_concept "Traumatic injury" "disorder"))

    ;; Red box: unable to weight-bear (stand-alone)
    (clinical_finding (snomed_concept "Unable to weight-bear" "finding"))

    ;; Red box: known gout makes acute gout possible
    (clinical_finding (snomed_concept "Gout" "disorder"))
  )
)
;; Red box bullet 2: "Injury in past 48 hours and severe pain/swelling or deformity, fracture likely"
(task
  "Check for fracture after joint injury"
  adult
  (diagnosis (snomed_concept "Fracture of bone" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Pain of joint" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Joint swelling" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Deformity" "finding"))
  )
  ;; None of these: fracture improbable
  rules_out_diagnosis
)
;; Red box bullet 3: "If known gout and affected joint involves big toe, midfoot or ankle and no fever,
;; wound, surgery or injection into joint, acute gout likely". No fever is temperature < 38 (vitals).
(task
  "Check for acute gout in known gout"
  adult
  (diagnosis (snomed_concept "Acute gout" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Pain of joint" "finding") (finding_site (snomed_concept "Structure of joint of hallux" "body structure")))
    (clinical_finding (snomed_concept "Pain of joint" "finding") (finding_site (snomed_concept "Structure of midfoot region of foot" "body structure")))
    (clinical_finding (snomed_concept "Pain of joint" "finding") (finding_site (snomed_concept "Ankle joint structure" "body structure")))
    (clinical_finding (snomed_concept "Wound" "disorder"))
  )
)
;; Flowchart Q4, asked on Q1 = Yes, Q2 = No (no recent injury) and Q3 = No (joint pain < 6 weeks,
;; written <= because onset comparisons allow only >= and <=)
(task
  "Check for gonococcal arthritis in joint symptoms"
  adult
  (and (or (clinical_finding (snomed_concept "Joint warm" "finding"))
           (clinical_finding (snomed_concept "Tenderness of joint" "finding"))
           (clinical_finding (snomed_concept "Joint swelling" "finding"))
           (clinical_finding (snomed_concept "Limitation of joint movement" "finding"))
       )
       (no (clinical_finding (snomed_concept "Traumatic injury" "disorder")))
       (<= (onset (clinical_finding (snomed_concept "Pain of joint" "finding"))) (time_ago 6 weeks))
  )
  (check_for
    ;; Recent genital discharge or painless non-itchy skin rash?
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Urethral discharge" "finding"))
    (clinical_finding (snomed_concept "Eruption" "morphologic abnormality") (qualifier (snomed_concept "Painless" "qualifier value")))
    (clinical_finding (snomed_concept "Itching" "finding"))
  )
)
;; Flowchart Q5, asked on Q4 = No
(task
  "Check for acute gout in joint symptoms"
  adult
  (and (or (clinical_finding (snomed_concept "Joint warm" "finding"))
           (clinical_finding (snomed_concept "Tenderness of joint" "finding"))
           (clinical_finding (snomed_concept "Joint swelling" "finding"))
           (clinical_finding (snomed_concept "Limitation of joint movement" "finding"))
       )
       (no (clinical_finding (snomed_concept "Traumatic injury" "disorder")))
       (<= (onset (clinical_finding (snomed_concept "Pain of joint" "finding"))) (time_ago 6 weeks))
       (no (clinical_finding (snomed_concept "Vaginal discharge" "finding")))
       (no (clinical_finding (snomed_concept "Urethral discharge" "finding")))
       (no (clinical_finding (snomed_concept "Eruption" "morphologic abnormality") (qualifier (snomed_concept "Painless" "qualifier value"))))
  )
  (check_for
    ;; Any sudden onset of 1-3 warm, extremely painful, red, swollen joints? (warm and swollen asked above)
    (clinical_finding (snomed_concept "Pain of joint" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Erythema" "finding") (finding_site (snomed_concept "Joint structure" "body structure")))
  )
)
(system_diagnosis_rule
  "Diagnose probable septic arthritis (joint symptoms)"
  (diagnosis
    (snomed_concept "Infective arthritis" "disorder")
    probable
  )
  adult
  ;; Red box: short history of single warm, swollen, extremely painful joint with limited range of movement.
  ;; "Short history" and "single" joint cannot be expressed (see remaining questions).
  (and (clinical_finding (snomed_concept "Joint warm" "finding"))
       (clinical_finding (snomed_concept "Joint swelling" "finding"))
       (clinical_finding (snomed_concept "Pain of joint" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
       (clinical_finding (snomed_concept "Limitation of joint movement" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose possible fracture after injury in past 48 hours (joint symptoms)"
  (diagnosis
    (snomed_concept "Fracture of bone" "disorder")
    possible
  )
  adult
  (and
    (or
      (clinical_finding (snomed_concept "Pain of joint" "finding"))
      (clinical_finding (finding_site (snomed_concept "Joint structure" "body structure")))
    )
    (<= (onset (clinical_finding (snomed_concept "Traumatic injury" "disorder"))) (time_ago 48 hours))
  )
)
(system_diagnosis_rule
  "Diagnose probable fracture (joint symptoms)"
  (diagnosis
    (snomed_concept "Fracture of bone" "disorder")
    probable
  )
  adult
  ;; Red box: injury in past 48 hours and severe pain/swelling or deformity
  (and (<= (onset (clinical_finding (snomed_concept "Traumatic injury" "disorder"))) (time_ago 48 hours))
       (or (clinical_finding (snomed_concept "Pain of joint" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
           (clinical_finding (snomed_concept "Joint swelling" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
           (clinical_finding (snomed_concept "Deformity" "finding"))
       )
  )
)
(system_diagnosis_rule
  "Diagnose probable sprain/strain (joint symptoms)"
  (diagnosis
    (snomed_concept "Sprain of ligament of joint" "disorder")
    probable
  )
  adult
  ;; Q1 = Yes (joint warm/tender/swollen or unable to do all actions) and Q2 = Yes (recent injury)
  (and (or (clinical_finding (snomed_concept "Joint warm" "finding"))
           (clinical_finding (snomed_concept "Tenderness of joint" "finding"))
           (clinical_finding (snomed_concept "Joint swelling" "finding"))
           (clinical_finding (snomed_concept "Limitation of joint movement" "finding"))
       )
       (clinical_finding (snomed_concept "Traumatic injury" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose probable chronic arthritis (joint symptoms)"
  (diagnosis
    (snomed_concept "Chronic arthritis" "disorder")
    probable
  )
  adult
  ;; Q1 = Yes, Q2 = No (no recent injury), Q3 = Yes (joint pain lasted >= 6 weeks)
  (and (or (clinical_finding (snomed_concept "Joint warm" "finding"))
           (clinical_finding (snomed_concept "Tenderness of joint" "finding"))
           (clinical_finding (snomed_concept "Joint swelling" "finding"))
           (clinical_finding (snomed_concept "Limitation of joint movement" "finding"))
       )
       (no (clinical_finding (snomed_concept "Traumatic injury" "disorder")))
       (>= (onset (clinical_finding (snomed_concept "Pain of joint" "finding"))) (time_ago 6 weeks))
  )
)
(system_diagnosis_rule
  "Diagnose probable gonococcal arthritis (joint symptoms)"
  (diagnosis
    (snomed_concept "Gonococcal infection of joint" "disorder")
    probable
  )
  adult
  ;; Q1 = Yes, Q2 = No, Q3 = No (joint pain < 6 weeks, written <= because onset comparisons allow only >= and <=),
  ;; Q4 = Yes (recent genital discharge or painless non-itchy skin rash)
  (and (or (clinical_finding (snomed_concept "Joint warm" "finding"))
           (clinical_finding (snomed_concept "Tenderness of joint" "finding"))
           (clinical_finding (snomed_concept "Joint swelling" "finding"))
           (clinical_finding (snomed_concept "Limitation of joint movement" "finding"))
       )
       (no (clinical_finding (snomed_concept "Traumatic injury" "disorder")))
       (<= (onset (clinical_finding (snomed_concept "Pain of joint" "finding"))) (time_ago 6 weeks))
       (or (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
           (clinical_finding (snomed_concept "Urethral discharge" "finding"))
           (and (clinical_finding (snomed_concept "Eruption" "morphologic abnormality") (qualifier (snomed_concept "Painless" "qualifier value")))
                (no (clinical_finding (snomed_concept "Itching" "finding"))))
       )
  )
)
(system_diagnosis_rule
  "Diagnose possible acute gout in known gout (joint symptoms)"
  (diagnosis
    (snomed_concept "Acute gout" "disorder")
    possible
  )
  adult
  (and
    (or
      (clinical_finding (snomed_concept "Pain of joint" "finding"))
      (clinical_finding (finding_site (snomed_concept "Joint structure" "body structure")))
    )
    (or (clinical_finding (snomed_concept "Gout" "disorder"))
        (active (condition (snomed_concept "Gout" "disorder"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable acute gout (joint symptoms)"
  (diagnosis
    (snomed_concept "Acute gout" "disorder")
    probable
  )
  adult
  (or
    ;; Red box: known gout and affected joint involves big toe, midfoot or ankle and no fever (T < 38),
    ;; wound, surgery or injection into joint (surgery/injection not modelled)
    (and (active (condition (snomed_concept "Gout" "disorder")))
         (or (clinical_finding (snomed_concept "Pain of joint" "finding") (finding_site (snomed_concept "Structure of joint of hallux" "body structure")))
             (clinical_finding (snomed_concept "Pain of joint" "finding") (finding_site (snomed_concept "Structure of midfoot region of foot" "body structure")))
             (clinical_finding (snomed_concept "Pain of joint" "finding") (finding_site (snomed_concept "Ankle joint structure" "body structure")))
         )
         (< (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
         (no (clinical_finding (snomed_concept "Wound" "disorder")))
    )
    ;; Flowchart: Q2 = No, Q3 = No, Q5 = Yes (sudden onset of 1-3 warm, extremely painful, red, swollen joints).
    ;; Q4 = No: no genital discharge and no painless rash ("non-itchy" not part of the No branch). "1-3" joints not modelled.
    (and (no (clinical_finding (snomed_concept "Traumatic injury" "disorder")))
         (<= (onset (clinical_finding (snomed_concept "Pain of joint" "finding"))) (time_ago 6 weeks))
         (no (clinical_finding (snomed_concept "Vaginal discharge" "finding")))
         (no (clinical_finding (snomed_concept "Urethral discharge" "finding")))
         (no (clinical_finding (snomed_concept "Eruption" "morphologic abnormality") (qualifier (snomed_concept "Painless" "qualifier value"))))
         (clinical_finding (snomed_concept "Joint warm" "finding"))
         (clinical_finding (snomed_concept "Pain of joint" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
         (clinical_finding (snomed_concept "Erythema" "finding") (finding_site (snomed_concept "Joint structure" "body structure")))
         (clinical_finding (snomed_concept "Joint swelling" "finding"))
    )
  )
)

(system_priority_evaluation
  "Urgent: joint symptoms with infective arthritis"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Pain of joint" "finding"))
      (clinical_finding (finding_site (snomed_concept "Joint structure" "body structure")))
    )
    (active (condition (snomed_concept "Infective arthritis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: joint symptoms with body temperature ≥ 38 °C"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Pain of joint" "finding"))
      (clinical_finding (finding_site (snomed_concept "Joint structure" "body structure")))
    )
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
  )
)

(system_priority_evaluation
  "Urgent: joint symptoms with fracture of bone"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Pain of joint" "finding"))
      (clinical_finding (finding_site (snomed_concept "Joint structure" "body structure")))
    )
    (active (condition (snomed_concept "Fracture of bone" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: joint symptoms with unable to weight-bear"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Pain of joint" "finding"))
      (clinical_finding (finding_site (snomed_concept "Joint structure" "body structure")))
    )
    (clinical_finding (snomed_concept "Unable to weight-bear" "finding"))
  )
)
;; known gout acute attack (red box); not (active_condition Acute gout), which the non-urgent flowchart also diagnoses
(system_priority_evaluation
  "Urgent: joint symptoms with known gout at big toe, midfoot or ankle, no fever and no wound"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Pain of joint" "finding"))
      (clinical_finding (finding_site (snomed_concept "Joint structure" "body structure")))
    )
    (active (condition (snomed_concept "Gout" "disorder")))
    (or (clinical_finding (snomed_concept "Pain of joint" "finding") (finding_site (snomed_concept "Structure of joint of hallux" "body structure")))
        (clinical_finding (snomed_concept "Pain of joint" "finding") (finding_site (snomed_concept "Structure of midfoot region of foot" "body structure")))
        (clinical_finding (snomed_concept "Pain of joint" "finding") (finding_site (snomed_concept "Ankle joint structure" "body structure")))
    )
    (< (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
    (no (clinical_finding (snomed_concept "Wound" "disorder")))
  )
)
