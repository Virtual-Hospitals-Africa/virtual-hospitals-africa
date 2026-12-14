;; Page 80 - Leg symptoms
;; See 80-leg-symptoms-flowchart.md for the decision nodes behind each rule.
;; Gate, then follow up: the first task asks only the red box's key findings. Sudden severe leg pain
;; at rest makes acute limb ischaemia possible and exercise muscle pain (claudication) makes critical
;; limb ischaemia possible; each brings its own follow-up below. Page 81 (foot symptoms) hands its
;; identical limb-ischaemia red box to these follow-ups: every foot finding is also a lower-limb
;; finding, so a foot complaint opens this page's tasks too.
;; The approach's "Is there leg swelling?" opens the both-legs and leg-pain questions.
(task
  "Check for urgent leg symptom conditions"
  adult
  (or (clinical_finding (snomed_concept "Finding of lower limb" "finding"))
      (clinical_finding (snomed_concept "Muscle pain" "finding"))
      (clinical_finding (finding_site (snomed_concept "Lower limb structure" "body structure"))))
  (check_for
    ;; Fracture: unable to bear weight following injury
    (clinical_finding (snomed_concept "Unable to weight-bear" "finding"))
    (clinical_finding (snomed_concept "Injury of lower limb" "disorder"))

    ;; DVT: swelling and pain in one calf
    (clinical_finding (snomed_concept "Swollen calf" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Pain in calf" "finding"))

    ;; Sudden severe leg pain at rest: acute limb ischaemia possible
    (clinical_finding (snomed_concept "Pain in lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "At rest" "qualifier value")))

    ;; Muscle pain in legs or buttocks on exercise: critical limb ischaemia possible (and, with no
    ;; leg swelling, peripheral vascular disease likely)
    (clinical_finding (snomed_concept "Intermittent claudication" "finding"))
  )
)
;; Red box bullet 3: "Sudden severe leg pain at rest with any of the following in the leg: numbness,
;; weakness, pallor, no pulse: acute limb ischaemia likely". Also page 81's foot version.
(task
  "Check for acute limb ischaemia"
  adult
  (diagnosis (snomed_concept "Acute lower limb ischemia" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Numbness of lower limb" "finding"))
    (clinical_finding (snomed_concept "Weakness of muscle of lower limb" "finding"))
    (clinical_finding (snomed_concept "White discoloration of skin" "finding") (finding_site (snomed_concept "Lower limb structure" "body structure")))
    (clinical_finding (snomed_concept "Absent pulse" "finding") (finding_site (snomed_concept "Lower limb structure" "body structure")))
  )
  ;; None of these: acute limb ischaemia improbable
  rules_out_diagnosis
)
;; Red box bullet 4: "Muscle pain in legs or buttocks on exercise associated with pain at rest, ulcer
;; or gangrene: critical limb ischaemia likely". Also page 81's foot version (foot pain at rest, ulcer
;; or gangrene on foot are descendants of these).
(task
  "Check for critical limb ischaemia"
  adult
  (diagnosis (snomed_concept "Critical lower limb ischemia" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Pain in lower limb" "finding") (qualifier (snomed_concept "At rest" "qualifier value")))
    (clinical_finding (snomed_concept "Ulcer of lower extremity" "disorder"))
    (clinical_finding (snomed_concept "Gangrenous disorder" "disorder") (finding_site (snomed_concept "Lower limb structure" "body structure")))
  )
  ;; None of these: critical limb ischaemia improbable (peripheral vascular disease may still be likely)
  rules_out_diagnosis
)
(task
  "Check leg symptoms not needing urgent attention"
  adult
  (or (clinical_finding (snomed_concept "Finding of lower limb" "finding"))
      (clinical_finding (snomed_concept "Muscle pain" "finding"))
      (clinical_finding (finding_site (snomed_concept "Lower limb structure" "body structure"))))
  (check_for
    ;; Screen for joint problem
    (clinical_finding (snomed_concept "Joint warm" "finding"))
    (clinical_finding (snomed_concept "Tenderness of joint" "finding"))
    (clinical_finding (snomed_concept "Joint swelling" "finding"))
    (clinical_finding (snomed_concept "Difficulty walking" "finding"))
    (clinical_finding (snomed_concept "Difficulty sitting down" "finding"))
    (clinical_finding (snomed_concept "Difficulty standing up" "finding"))

    ;; Is there leg swelling?
    (clinical_finding (snomed_concept "Swelling of lower limb" "finding"))
  )
)
;; Leg swelling = Yes: both legs swollen?
(task
  "Check whether both legs are swollen"
  adult
  (clinical_finding (snomed_concept "Swelling of lower limb" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Swelling of bilateral lower limbs" "finding"))
  )
)
;; Both legs swollen: "Is there difficulty breathing worse on lying flat?"
(task
  "Check for heart failure in both legs swollen"
  adult
  (clinical_finding (snomed_concept "Swelling of bilateral lower limbs" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Orthopnea" "finding"))
  )
)
;; Leg swelling = No: "Ask about leg pain/discomfort" (exercise muscle pain is asked in the first task)
(task
  "Check for sciatic nerve irritation in leg symptoms"
  adult
  (and (or (clinical_finding (snomed_concept "Finding of lower limb" "finding"))
           (clinical_finding (snomed_concept "Muscle pain" "finding"))
           (clinical_finding (finding_site (snomed_concept "Lower limb structure" "body structure"))))
       (no (clinical_finding (snomed_concept "Swelling of lower limb" "finding"))))
  (check_for
    ;; Pain in buttock radiating down back of lower leg
    (clinical_finding (snomed_concept "Pain in buttock" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to left leg" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to right leg" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose possible acute limb ischaemia from sudden severe leg pain at rest"
  (diagnosis
    (snomed_concept "Acute lower limb ischemia" "disorder")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Pain in lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "At rest" "qualifier value")))
)
(system_diagnosis_rule
  "Diagnose possible critical limb ischaemia from muscle pain on exercise"
  (diagnosis
    (snomed_concept "Critical lower limb ischemia" "disorder")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Intermittent claudication" "finding"))
)
(system_diagnosis_rule
  "Diagnose probable fracture of leg (leg symptoms)"
  (diagnosis
    (snomed_concept "Fracture of lower limb" "disorder")
    probable
  )
  adult
  ;; Red box: unable to bear weight following injury
  (and (clinical_finding (snomed_concept "Unable to weight-bear" "finding"))
       (clinical_finding (snomed_concept "Injury of lower limb" "disorder")))
)
(system_diagnosis_rule
  "Diagnose probable DVT (leg symptoms)"
  (diagnosis
    (snomed_concept "Deep venous thrombosis" "disorder")
    probable
  )
  adult
  ;; Red box: swelling and pain in one calf. The "especially if" risk factors are not required.
  (and (clinical_finding (snomed_concept "Swollen calf" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
       (clinical_finding (snomed_concept "Pain in calf" "finding")))
)
(system_diagnosis_rule
  "Diagnose probable acute limb ischaemia (leg symptoms)"
  (diagnosis
    (snomed_concept "Acute lower limb ischemia" "disorder")
    probable
  )
  adult
  ;; Red box: sudden severe leg pain at rest with any of numbness, weakness, pallor, no pulse in the leg
  (and (clinical_finding (snomed_concept "Pain in lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "At rest" "qualifier value")))
       (or (clinical_finding (snomed_concept "Numbness of lower limb" "finding"))
           (clinical_finding (snomed_concept "Weakness of muscle of lower limb" "finding"))
           (clinical_finding (snomed_concept "White discoloration of skin" "finding") (finding_site (snomed_concept "Lower limb structure" "body structure")))
           (clinical_finding (snomed_concept "Absent pulse" "finding") (finding_site (snomed_concept "Lower limb structure" "body structure")))))
)
(system_diagnosis_rule
  "Diagnose probable critical limb ischaemia (leg symptoms)"
  (diagnosis
    (snomed_concept "Critical lower limb ischemia" "disorder")
    probable
  )
  adult
  ;; Red box: muscle pain in legs or buttocks on exercise associated with pain at rest, ulcer or gangrene
  (and (clinical_finding (snomed_concept "Intermittent claudication" "finding"))
       (or (clinical_finding (snomed_concept "Pain in lower limb" "finding") (qualifier (snomed_concept "At rest" "qualifier value")))
           (clinical_finding (snomed_concept "Ulcer of lower extremity" "disorder"))
           (clinical_finding (snomed_concept "Gangrenous disorder" "disorder") (finding_site (snomed_concept "Lower limb structure" "body structure")))))
)
(system_diagnosis_rule
  "Diagnose probable joint problem (leg symptoms)"
  (diagnosis
    (snomed_concept "Arthropathy" "disorder")
    probable
  )
  adult
  ;; Screen: joint warm/tender/swollen or unable to walk, sit and stand up comfortably
  (or (clinical_finding (snomed_concept "Joint warm" "finding"))
      (clinical_finding (snomed_concept "Tenderness of joint" "finding"))
      (clinical_finding (snomed_concept "Joint swelling" "finding"))
      (clinical_finding (snomed_concept "Difficulty walking" "finding"))
      (clinical_finding (snomed_concept "Difficulty sitting down" "finding"))
      (clinical_finding (snomed_concept "Difficulty standing up" "finding")))
)
(system_diagnosis_rule
  "Diagnose probable sciatic nerve irritation (leg symptoms)"
  (diagnosis
    (snomed_concept "Sciatica" "disorder")
    probable
  )
  adult
  ;; Q1 = No (no leg swelling) → pain in buttock radiating down back of lower leg
  (and (no (clinical_finding (snomed_concept "Swelling of lower limb" "finding")))
       (clinical_finding (snomed_concept "Pain in buttock" "finding"))
       (or (clinical_finding (snomed_concept "Pain radiating to left leg" "finding"))
           (clinical_finding (snomed_concept "Pain radiating to right leg" "finding"))))
)
(system_diagnosis_rule
  "Diagnose probable peripheral vascular disease (leg symptoms)"
  (diagnosis
    (snomed_concept "Peripheral vascular disease" "disorder")
    probable
  )
  adult
  ;; Q1 = No (no leg swelling) → muscle pain in legs or buttocks on exercise that is relieved by rest
  (and (no (clinical_finding (snomed_concept "Swelling of lower limb" "finding")))
       (clinical_finding (snomed_concept "Intermittent claudication" "finding")))
)
(system_diagnosis_rule
  "Diagnose probable heart failure (leg symptoms)"
  (diagnosis
    (snomed_concept "Heart failure" "disorder")
    probable
  )
  adult
  ;; Q1 = Yes → both legs swollen → Q2 = Yes: difficulty breathing worse on lying flat
  (and (clinical_finding (snomed_concept "Swelling of bilateral lower limbs" "finding"))
       (clinical_finding (snomed_concept "Orthopnea" "finding")))
)
(system_diagnosis_rule
  "Diagnose probable sprain (leg symptoms)"
  (diagnosis
    (snomed_concept "Sprain of ligament of lower limb" "disorder")
    probable
  )
  adult
  ;; Q1 = Yes → swelling over one joint → Q3 = Yes: recent injury
  (and (clinical_finding (snomed_concept "Joint swelling" "finding"))
       (clinical_finding (snomed_concept "Injury of lower limb" "disorder")))
)
(system_diagnosis_rule
  "Diagnose probable strain (leg symptoms)"
  (diagnosis
    (snomed_concept "Strain of muscle of lower limb" "disorder")
    probable
  )
  adult
  ;; Q1 = Yes → swelling over one joint → Q3 = Yes: recent injury ("Sprain/strain likely")
  (and (clinical_finding (snomed_concept "Joint swelling" "finding"))
       (clinical_finding (snomed_concept "Injury of lower limb" "disorder")))
)

(system_priority_evaluation
  "Urgent: leg symptoms with fracture, DVT or limb ischaemia: fracture of lower limb"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Finding of lower limb" "finding"))
        (clinical_finding (snomed_concept "Muscle pain" "finding"))
        (clinical_finding (finding_site (snomed_concept "Lower limb structure" "body structure"))))
    (active (condition (snomed_concept "Fracture of lower limb" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: leg symptoms with fracture, DVT or limb ischaemia: deep venous thrombosis"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Finding of lower limb" "finding"))
        (clinical_finding (snomed_concept "Muscle pain" "finding"))
        (clinical_finding (finding_site (snomed_concept "Lower limb structure" "body structure"))))
    (active (condition (snomed_concept "Deep venous thrombosis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: leg symptoms with fracture, DVT or limb ischaemia: acute lower limb ischemia"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Finding of lower limb" "finding"))
        (clinical_finding (snomed_concept "Muscle pain" "finding"))
        (clinical_finding (finding_site (snomed_concept "Lower limb structure" "body structure"))))
    (active (condition (snomed_concept "Acute lower limb ischemia" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: leg symptoms with fracture, DVT or limb ischaemia: critical lower limb ischemia"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Finding of lower limb" "finding"))
        (clinical_finding (snomed_concept "Muscle pain" "finding"))
        (clinical_finding (finding_site (snomed_concept "Lower limb structure" "body structure"))))
    (active (condition (snomed_concept "Critical lower limb ischemia" "disorder")))
  )
)
