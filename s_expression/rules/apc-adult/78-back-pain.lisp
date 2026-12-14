;; Page 78 - Back pain
;; Gate, then follow up: the first task asks only the red box's stand-alone signs and key findings.
;; Flank pain opens the urine dipstick; leucocytes/nitrites open the complicated-pyelonephritis
;; factors and blood opens the kidney-stone features. Nausea, vomiting, cough and fever are common
;; symptoms and are not asked. The approach flowchart is a chain: Q2 is asked only on Q1 = No, Q3
;; only on Q2 = No. Mpox ("unexplained rash or lesion/s") is page 82's rule (backache is one of its
;; systemic features); page 40 takes it from there.
(task
  "Check for urgent back pain conditions"
  adult
  (clinical_finding (snomed_concept "Backache" "finding"))
  (check_for
    ;; Bladder or bowel disturbance (retention or incontinence)
    (clinical_finding (snomed_concept "Retention of urine" "disorder"))
    (clinical_finding (snomed_concept "Urinary incontinence" "finding"))
    (clinical_finding (snomed_concept "Incontinence of feces" "finding"))

    ;; Numbness of buttocks, perineum or legs
    (clinical_finding (snomed_concept "Numbness of saddle area" "finding"))
    (clinical_finding (snomed_concept "Numbness of lower limb" "finding"))

    ;; Leg weakness or difficulty walking
    (clinical_finding (snomed_concept "Weakness of muscle of lower limb" "finding"))
    (clinical_finding (snomed_concept "Difficulty walking" "finding"))

    ;; Recent injury
    (clinical_finding (snomed_concept "Traumatic injury" "disorder"))

    ;; Sudden onset severe upper abdominal pain (with nausea/vomiting, common symptoms): pancreatitis likely
    (clinical_finding (snomed_concept "Upper abdominal pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))

    ;; Flank pain: opens the urine dipstick
    (clinical_finding (snomed_concept "Flank pain" "finding"))

    ;; Pulsatile abdominal mass: abdominal aortic aneurysm likely
    (clinical_finding (snomed_concept "Pulsatile mass of abdomen" "finding"))

    ;; Known cancer patient
    (clinical_finding (snomed_concept "Malignant neoplastic disease" "disorder"))
  )
)
;; Red box: "If flank pain, check urine dipstick"
(task
  "Check urine dipstick in back pain with flank pain"
  adult
  (and (clinical_finding (snomed_concept "Backache" "finding"))
       (clinical_finding (snomed_concept "Flank pain" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
    (clinical_finding (snomed_concept "Nitrite detected in urine" "finding"))
    (clinical_finding (snomed_concept "Blood in urine" "finding"))
  )
)
;; Red box: "If leucocytes/nitrites and any of: vomiting, sepsis, diabetes, male, pregnant or post
;; menopause: complicated pyelonephritis likely". Vomiting is a common symptom; sepsis (footnote 1)
;; is SBP < 80, pulse >= 100, RR > 30 (vitals) or confusion.
(task
  "Check for complicated pyelonephritis in back pain"
  adult
  (and (clinical_finding (snomed_concept "Backache" "finding"))
       (clinical_finding (snomed_concept "Flank pain" "finding"))
       (or (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
           (clinical_finding (snomed_concept "Nitrite detected in urine" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
    (clinical_finding (snomed_concept "Diabetes mellitus" "disorder"))
    (clinical_finding (snomed_concept "Male" "finding"))
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
    (clinical_finding (snomed_concept "Postmenopausal state" "finding"))
  )
)
;; Red box: "If blood with sudden, severe, one-sided pain radiating to groin: kidney stone likely"
(task
  "Check for kidney stone in back pain"
  adult
  (and (clinical_finding (snomed_concept "Backache" "finding"))
       (clinical_finding (snomed_concept "Flank pain" "finding"))
       (clinical_finding (snomed_concept "Blood in urine" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Flank pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Radiating pain" "finding") (finding_site (snomed_concept "Inguinal region structure" "body structure")))
  )
)
;; Approach Q1: "Does patient have any of: cough, weight loss, night sweats or fever?"
;; Cough and fever are common symptoms (recorded Yes or No at triage).
(task
  "Check for TB symptoms in back pain"
  adult
  (clinical_finding (snomed_concept "Backache" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Weight decreased" "finding"))
    (clinical_finding (snomed_concept "Night sweats" "finding"))
  )
)
;; Approach Q2, asked on Q1 = No. Yes leads to a doctor's back x-ray (no diagnosis named).
;; "> 50 years" cannot be expressed; "pain for > 6 weeks" is the onset of backache.
(task
  "Check for back pain needing an x-ray"
  adult
  (and (clinical_finding (snomed_concept "Backache" "finding"))
       ;; Q1 = No
       (no (clinical_finding (snomed_concept "Cough" "finding")))
       (no (clinical_finding (snomed_concept "Weight decreased" "finding")))
       (no (clinical_finding (snomed_concept "Night sweats" "finding")))
       (no (clinical_finding (snomed_concept "Fever" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Backache" "finding") (qualifier (snomed_concept "Progressive" "qualifier value")))
    (clinical_finding (snomed_concept "History of malignant neoplasm" "situation"))
    (clinical_finding (snomed_concept "History of spinal surgery" "situation"))
    (clinical_finding (snomed_concept "Osteoporosis" "disorder"))
    (clinical_finding (snomed_concept "Use of steroids" "finding"))
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Intravenous drug user" "finding"))
    (clinical_finding (snomed_concept "Deformity of spine" "finding"))
  )
)
;; Approach Q3, asked on Q2 = No. "< 40 years" cannot be expressed; "does not get better with rest"
;; has no concept.
(task
  "Check for inflammatory back pain"
  adult
  (and (clinical_finding (snomed_concept "Backache" "finding"))
       ;; Q1 = No
       (no (clinical_finding (snomed_concept "Cough" "finding")))
       (no (clinical_finding (snomed_concept "Weight decreased" "finding")))
       (no (clinical_finding (snomed_concept "Night sweats" "finding")))
       (no (clinical_finding (snomed_concept "Fever" "finding")))
       ;; Q2 = No
       (no (clinical_finding (snomed_concept "Backache" "finding") (qualifier (snomed_concept "Progressive" "qualifier value"))))
       (<= (onset (clinical_finding (snomed_concept "Backache" "finding"))) (time_ago 6 weeks))
       (no (clinical_finding (snomed_concept "History of malignant neoplasm" "situation")))
       (no (clinical_finding (snomed_concept "History of spinal surgery" "situation")))
       (no (clinical_finding (snomed_concept "Osteoporosis" "disorder")))
       (no (clinical_finding (snomed_concept "Use of steroids" "finding")))
       (no (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder")))
       (no (clinical_finding (snomed_concept "Intravenous drug user" "finding")))
       (no (clinical_finding (snomed_concept "Deformity of spine" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Sleep pattern disturbance" "finding"))
    (clinical_finding (snomed_concept "Exercise relieves symptom" "finding"))
    (clinical_finding (snomed_concept "Stiff back" "finding") (qualifier (snomed_concept "Morning" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable pancreatitis in back pain"
  (diagnosis
    (snomed_concept "Acute pancreatitis" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (clinical_finding (snomed_concept "Upper abdominal pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable complicated pyelonephritis in back pain"
  (diagnosis
    (snomed_concept "Acute pyelonephritis" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Flank pain" "finding"))
    (or (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
        (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
    (or (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
        ;; sepsis (footnote 1): SBP < 80, pulse >= 100, respiratory rate > 30, confusion
        (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
        (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
        (> (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
        (clinical_finding (snomed_concept "Acute confusion" "finding"))
        (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
        (clinical_finding (snomed_concept "Male" "finding"))
        (clinical_finding (snomed_concept "Pregnancy" "finding"))
        (clinical_finding (snomed_concept "Postmenopausal state" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable kidney stone in back pain"
  (diagnosis
    (snomed_concept "Kidney stone" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Blood in urine" "finding"))
    (clinical_finding (snomed_concept "Flank pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Radiating pain" "finding") (finding_site (snomed_concept "Inguinal region structure" "body structure")))
  )
)
(system_diagnosis_rule
  "Diagnose probable abdominal aortic aneurysm in back pain"
  (diagnosis
    (snomed_concept "Abdominal aortic aneurysm" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (clinical_finding (snomed_concept "Pulsatile mass of abdomen" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable uncomplicated pyelonephritis in back pain"
  (diagnosis
    (snomed_concept "Acute pyelonephritis" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Flank pain" "finding"))
    (or (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
        (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
  )
)
;; Q1 = Yes: "Check for TB 102". Page 102's gated tasks take it from here.
(system_diagnosis_rule
  "Diagnose possible TB in back pain"
  (diagnosis
    (snomed_concept "Tuberculosis" "disorder")
    possible
  )
  adult
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Weight decreased" "finding"))
        (clinical_finding (snomed_concept "Night sweats" "finding"))
        (active (condition (snomed_concept "Fever" "finding"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable mechanical back pain"
  (diagnosis
    (snomed_concept "Mechanical low back pain" "finding")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    ;; Q1 = No
    (no (clinical_finding (snomed_concept "Cough" "finding")))
    (no (clinical_finding (snomed_concept "Weight decreased" "finding")))
    (no (clinical_finding (snomed_concept "Night sweats" "finding")))
    (no (clinical_finding (snomed_concept "Fever" "finding")))
    ;; Q2 = No (age > 50 years cannot be expressed)
    (no (clinical_finding (snomed_concept "Backache" "finding") (qualifier (snomed_concept "Progressive" "qualifier value"))))
    (<= (onset (clinical_finding (snomed_concept "Backache" "finding"))) (time_ago 6 weeks))
    (no (clinical_finding (snomed_concept "History of malignant neoplasm" "situation")))
    (no (clinical_finding (snomed_concept "History of spinal surgery" "situation")))
    (no (clinical_finding (snomed_concept "Osteoporosis" "disorder")))
    (no (clinical_finding (snomed_concept "Use of steroids" "finding")))
    (no (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder")))
    (no (clinical_finding (snomed_concept "Intravenous drug user" "finding")))
    (no (clinical_finding (snomed_concept "Deformity of spine" "finding")))
    ;; Q3 = No (age < 40 years and "does not get better with rest" cannot be expressed)
    (no (clinical_finding (snomed_concept "Sleep pattern disturbance" "finding")))
    (no (clinical_finding (snomed_concept "Exercise relieves symptom" "finding")))
    (no (clinical_finding (snomed_concept "Stiff back" "finding") (qualifier (snomed_concept "Morning" "qualifier value"))))
  )
)

(system_priority_evaluation
  "Urgent: back pain with retention of urine"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (clinical_finding (snomed_concept "Retention of urine" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: back pain with urinary incontinence"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (clinical_finding (snomed_concept "Urinary incontinence" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: back pain with incontinence of feces"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (clinical_finding (snomed_concept "Incontinence of feces" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: back pain with numbness of saddle area"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (clinical_finding (snomed_concept "Numbness of saddle area" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: back pain with numbness of lower limb"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (clinical_finding (snomed_concept "Numbness of lower limb" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: back pain with weakness of muscle of lower limb"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (clinical_finding (snomed_concept "Weakness of muscle of lower limb" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: back pain with difficulty walking"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (clinical_finding (snomed_concept "Difficulty walking" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: back pain with traumatic injury"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (clinical_finding (snomed_concept "Traumatic injury" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: back pain with acute pancreatitis"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (active (condition (snomed_concept "Acute pancreatitis" "disorder")))
  )
)
;; complicated pyelonephritis likely (written out: the diagnosis concept is shared with uncomplicated pyelonephritis)

(system_priority_evaluation
  "Urgent: back pain with flank pain and leukocytes in urine or nitrite detected in urine and finding of vomiting …"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (clinical_finding (snomed_concept "Flank pain" "finding"))
    (or (clinical_finding (snomed_concept "Leukocytes in urine" "finding"))
        (clinical_finding (snomed_concept "Nitrite detected in urine" "finding")))
    (or (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
        (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
        (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
        (> (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
        (clinical_finding (snomed_concept "Acute confusion" "finding"))
        (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
        (clinical_finding (snomed_concept "Male" "finding"))
        (clinical_finding (snomed_concept "Pregnancy" "finding"))
        (clinical_finding (snomed_concept "Postmenopausal state" "finding")))
  )
)

(system_priority_evaluation
  "Urgent: back pain with kidney stone"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (active (condition (snomed_concept "Kidney stone" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: back pain with abdominal aortic aneurysm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (active (condition (snomed_concept "Abdominal aortic aneurysm" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: back pain with malignant neoplastic disease (known present)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Backache" "finding"))
    (active (condition (snomed_concept "Malignant neoplastic disease" "disorder")))
  )
)
