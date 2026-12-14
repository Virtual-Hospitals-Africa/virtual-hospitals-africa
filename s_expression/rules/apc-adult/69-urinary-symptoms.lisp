;; Page 69 - Urinary symptoms
;; Presenting complaint "urinary symptoms" is not a recorded common symptom or warning sign;
;; the trigger is the most natural clinical finding (see remaining questions).
;; The first two lists ask only the key findings (symptoms, sex, dipstick). Every other question is
;; asked only once the finding the page draws it from is present:
;;   unable to pass urine -> lower abdominal discomfort/distension
;;   blood/protein in urine -> kidney disease features; blood in urine -> kidney stone pain
;;   pyelonephritis likely -> complicating factors (complicated pyelonephritis: Urgent)
;;   woman with leucocytes/nitrites -> catheter, diabetes, pregnancy, urinary tract problem
;;   man with burning/frequency/urgency or leucocytes/nitrites -> discharge, perineal/body pain, prostate
(task
  "Check for urgent urinary symptom conditions"
  adult
  (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
  (check_for
    ;; Red box: unable to pass urine; flank pain (pyelonephritis)
    (clinical_finding (snomed_concept "Unable to void urine" "finding"))
    (clinical_finding (snomed_concept "Flank pain" "finding"))

    ;; Approach: burning/frequency/urgency
    (clinical_finding (snomed_concept "Dysuria" "finding"))
    (clinical_finding (snomed_concept "Increased frequency of urination" "finding"))
    (clinical_finding (snomed_concept "Urgent desire to urinate" "finding"))

    ;; Approach: woman or man
    (clinical_finding (snomed_concept "Female" "finding"))
    (clinical_finding (snomed_concept "Male" "finding"))
  )
)
(task
  "Check urine dipstick in urinary symptoms"
  adult
  (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
    (clinical_finding (snomed_concept "Nitrite detected in urine" "finding"))
    (clinical_finding (snomed_concept "Blood in urine" "finding"))
    (clinical_finding (snomed_concept "Proteinuria" "finding"))
    (clinical_finding (snomed_concept "Glycosuria" "finding"))
  )
)
;; Red box bullet 1: "Unable to pass urine with lower abdominal discomfort/distension"
(task
  "Check for urinary retention"
  adult
  (and (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
       (clinical_finding (snomed_concept "Unable to void urine" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Abdominal discomfort" "finding") (finding_site (snomed_concept "Lower abdomen structure" "body structure")))
    (clinical_finding (snomed_concept "Distension of abdomen" "finding") (finding_site (snomed_concept "Lower abdomen structure" "body structure")))
  )
)
;; Red box bullet 2: "Blood/protein in urine with new swelling of face/feet, BP >= 140/90 or passing
;; little urine: kidney disease likely" (BP from vitals)
(task
  "Check for kidney disease in urinary symptoms"
  adult
  (and (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
       (or (clinical_finding (snomed_concept "Blood in urine" "finding"))
           (clinical_finding (snomed_concept "Proteinuria" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "New" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Foot structure" "body structure")) (qualifier (snomed_concept "New" "qualifier value")))
    (clinical_finding (snomed_concept "Oliguria" "finding"))
  )
)
;; Red box bullet 3: "Blood in urine and sudden, severe, one-sided pain in flank or groin: kidney
;; stone likely"
(task
  "Check for kidney stone in urinary symptoms"
  adult
  (and (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
       (clinical_finding (snomed_concept "Blood in urine" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Flank pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Inguinal pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
  )
)
;; Red box bullet 4: "Flank pain with leucocytes/nitrites on dipstick and any of: vomiting, BP < 90/60,
;; pulse >= 100, diabetes, male, pregnant or post menopause: complicated pyelonephritis likely".
;; Flank pain with leucocytes/nitrites is pyelonephritis (probable, below); these questions decide
;; whether it is complicated. Vomiting is a common symptom, BP and pulse are vitals, male is asked above.
(task
  "Check for complicated pyelonephritis"
  adult
  (and (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
       (active (condition (snomed_concept "Acute pyelonephritis" "disorder"))))
  (check_for
    (clinical_finding (snomed_concept "Diabetes mellitus" "disorder"))
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
    (clinical_finding (snomed_concept "Postmenopausal state" "finding"))
  )
)
;; Approach, woman with leucocytes/nitrites: "is there a catheter, diabetes, pregnancy or urinary
;; tract problem?"
(task
  "Check for complicated UTI in a woman"
  adult
  (and (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
       (clinical_finding (snomed_concept "Female" "finding"))
       (or (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
           (clinical_finding (snomed_concept "Nitrite detected in urine" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Urinary catheter in situ" "finding"))
    (clinical_finding (snomed_concept "Diabetes mellitus" "disorder"))
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
    (clinical_finding (snomed_concept "Disorder of urinary system" "disorder"))
  )
)
;; Approach, man (under "burning/frequency/urgency or leucocytes/nitrites"): "Check for urethral
;; discharge. If present, MUS likely -> 63. Any of perineal/body pain or prostate tender on rectal exam?"
(task
  "Check for urethritis or prostatitis in a man"
  adult
  (and (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
       (clinical_finding (snomed_concept "Male" "finding"))
       (or (clinical_finding (snomed_concept "Dysuria" "finding"))
           (clinical_finding (snomed_concept "Increased frequency of urination" "finding"))
           (clinical_finding (snomed_concept "Urgent desire to urinate" "finding"))
           (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
           (clinical_finding (snomed_concept "Nitrite detected in urine" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Urethral discharge" "finding"))
    (clinical_finding (snomed_concept "Perineal pain" "finding"))
    (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
    (clinical_finding (snomed_concept "Tenderness of prostate" "finding"))
  )
)
;; Complicated and uncomplicated pyelonephritis are one diagnosis: diagnoses can't carry a qualifier
;; yet, so "complicated" lives only in the Urgent rule below (see remaining questions).
(system_diagnosis_rule
  "Diagnose probable pyelonephritis (urinary symptoms)"
  (diagnosis
    (snomed_concept "Acute pyelonephritis" "disorder")
    probable
  )
  adult
  ;; "If flank pain with leucocytes/nitrites, uncomplicated pyelonephritis likely"; the red box's
  ;; complicated pyelonephritis is the same finding plus a complicating factor
  (and (clinical_finding (snomed_concept "Flank pain" "finding"))
       (or (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
           (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable kidney disease (urinary symptoms)"
  (diagnosis
    (snomed_concept "Kidney disease" "disorder")
    probable
  )
  adult
  (and (or (clinical_finding (snomed_concept "Blood in urine" "finding"))
           (clinical_finding (snomed_concept "Proteinuria" "finding")))
       (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "New" "qualifier value")))
           (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Foot structure" "body structure")) (qualifier (snomed_concept "New" "qualifier value")))
           (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 140)
           (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 90)
           (clinical_finding (snomed_concept "Oliguria" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable kidney stone (urinary symptoms)"
  (diagnosis
    (snomed_concept "Kidney stone" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Blood in urine" "finding"))
       (or (clinical_finding (snomed_concept "Flank pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
           (clinical_finding (snomed_concept "Inguinal pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable simple UTI in a woman (urinary symptoms)"
  (diagnosis
    (snomed_concept "Lower urinary tract infectious disease" "disorder")
    probable
  )
  adult
  ;; Woman, leucocytes/nitrites, and no catheter, diabetes, pregnancy or urinary tract problem
  (and (clinical_finding (snomed_concept "Female" "finding"))
       (or (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
           (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
       (no (clinical_finding (snomed_concept "Urinary catheter in situ" "finding")))
       (no (active (condition (snomed_concept "Diabetes mellitus" "disorder"))))
       (no (clinical_finding (snomed_concept "Pregnancy" "finding")))
       (no (active (condition (snomed_concept "Disorder of urinary system" "disorder"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable complicated UTI (urinary symptoms)"
  (diagnosis
    (snomed_concept "Urinary tract infectious disease" "disorder")
    probable
  )
  adult
  (or
    ;; Woman: leucocytes/nitrites and a catheter, diabetes, pregnancy or urinary tract problem
    (and (clinical_finding (snomed_concept "Female" "finding"))
         (or (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
             (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
         (or (clinical_finding (snomed_concept "Urinary catheter in situ" "finding"))
             (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
             (clinical_finding (snomed_concept "Pregnancy" "finding"))
             (active (condition (snomed_concept "Disorder of urinary system" "disorder")))))
    ;; Man: no perineal/body pain, prostate not tender, leucocytes/nitrites, with frequency/urgency
    (and (clinical_finding (snomed_concept "Male" "finding"))
         (no (clinical_finding (snomed_concept "Perineal pain" "finding")))
         (no (clinical_finding (snomed_concept "Generalized aches and pains" "finding")))
         (no (clinical_finding (snomed_concept "Tenderness of prostate" "finding")))
         (or (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
             (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
         (or (clinical_finding (snomed_concept "Increased frequency of urination" "finding"))
             (clinical_finding (snomed_concept "Urgent desire to urinate" "finding"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable male urethritis syndrome (urinary symptoms)"
  (diagnosis
    (snomed_concept "Urethritis" "disorder")
    probable
  )
  adult
  (or
    ;; Man with burning/frequency/urgency or leucocytes/nitrites: urethral discharge present
    (and (clinical_finding (snomed_concept "Male" "finding"))
         (or (clinical_finding (snomed_concept "Dysuria" "finding"))
             (clinical_finding (snomed_concept "Increased frequency of urination" "finding"))
             (clinical_finding (snomed_concept "Urgent desire to urinate" "finding"))
             (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
             (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
         (clinical_finding (snomed_concept "Urethral discharge" "finding")))
    ;; Man: no perineal/body pain, prostate not tender, leucocytes/nitrites, no frequency/urgency
    (and (clinical_finding (snomed_concept "Male" "finding"))
         (no (clinical_finding (snomed_concept "Perineal pain" "finding")))
         (no (clinical_finding (snomed_concept "Generalized aches and pains" "finding")))
         (no (clinical_finding (snomed_concept "Tenderness of prostate" "finding")))
         (or (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
             (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
         (no (clinical_finding (snomed_concept "Increased frequency of urination" "finding")))
         (no (clinical_finding (snomed_concept "Urgent desire to urinate" "finding"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable acute prostatitis (urinary symptoms)"
  (diagnosis
    (snomed_concept "Acute prostatitis" "disorder")
    probable
  )
  adult
  ;; Man with burning/frequency/urgency or leucocytes/nitrites, and perineal/body pain or prostate tender
  (and (clinical_finding (snomed_concept "Male" "finding"))
       (or (clinical_finding (snomed_concept "Dysuria" "finding"))
           (clinical_finding (snomed_concept "Increased frequency of urination" "finding"))
           (clinical_finding (snomed_concept "Urgent desire to urinate" "finding"))
           (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
           (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
       (or (clinical_finding (snomed_concept "Perineal pain" "finding"))
           (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
           (clinical_finding (snomed_concept "Tenderness of prostate" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose possible diabetes (urinary symptoms with glycosuria)"
  (diagnosis
    (snomed_concept "Diabetes mellitus" "disorder")
    possible
  )
  adult
  ;; "If glucose (on dipstick), exclude diabetes": burning/frequency/urgency without leucocytes/nitrites
  (and (or (clinical_finding (snomed_concept "Dysuria" "finding"))
           (clinical_finding (snomed_concept "Increased frequency of urination" "finding"))
           (clinical_finding (snomed_concept "Urgent desire to urinate" "finding")))
       (no (clinical_finding (snomed_concept "Leukocytes in urine" "finding")))
       (no (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
       (clinical_finding (snomed_concept "Glycosuria" "finding"))
       (or (clinical_finding (snomed_concept "Female" "finding"))
           (and (clinical_finding (snomed_concept "Male" "finding"))
                (no (clinical_finding (snomed_concept "Perineal pain" "finding")))
                (no (clinical_finding (snomed_concept "Generalized aches and pains" "finding")))
                (no (clinical_finding (snomed_concept "Tenderness of prostate" "finding"))))))
)
(system_diagnosis_rule
  "Diagnose possible pregnancy (urinary frequency)"
  (diagnosis
    (snomed_concept "Pregnancy" "finding")
    possible
  )
  adult
  ;; Woman without leucocytes/nitrites: "If frequency, exclude pregnancy"
  (and (clinical_finding (snomed_concept "Female" "finding"))
       (no (clinical_finding (snomed_concept "Leukocytes in urine" "finding")))
       (no (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
       (clinical_finding (snomed_concept "Increased frequency of urination" "finding")))
)
;; Unable to pass urine with lower abdominal discomfort/distension
(system_priority_evaluation
  "Urgent: urinary symptoms with unable to pass urine and lower abdominal discomfort or distension"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
    (clinical_finding (snomed_concept "Unable to void urine" "finding"))
    (or (clinical_finding (snomed_concept "Abdominal discomfort" "finding") (finding_site (snomed_concept "Lower abdomen structure" "body structure")))
        (clinical_finding (snomed_concept "Distension of abdomen" "finding") (finding_site (snomed_concept "Lower abdomen structure" "body structure"))))
  )
)
;; Complicated pyelonephritis likely: pyelonephritis with any complicating factor
(system_priority_evaluation
  "Urgent: urinary symptoms with complicated pyelonephritis likely"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
    (active (condition (snomed_concept "Acute pyelonephritis" "disorder")))
    (or (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
        (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
        (< (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60)
        (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
        (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
        (clinical_finding (snomed_concept "Male" "finding"))
        (clinical_finding (snomed_concept "Pregnancy" "finding"))
        (clinical_finding (snomed_concept "Postmenopausal state" "finding")))
  )
)
;; Kidney disease likely
(system_priority_evaluation
  "Urgent: urinary symptoms with kidney disease"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
    (active (condition (snomed_concept "Kidney disease" "disorder")))
  )
)
;; Kidney stone likely
(system_priority_evaluation
  "Urgent: urinary symptoms with kidney stone"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Urinary symptoms" "finding"))
    (active (condition (snomed_concept "Kidney stone" "disorder")))
  )
)
