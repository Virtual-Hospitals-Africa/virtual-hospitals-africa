;; Page 154 - Peripheral vascular disease (PVD)
;; Red box: "Give urgent attention to the patient with peripheral vascular disease and any of: ..."
;; Gate: the PVD task asks only the key finding of each bullet. Leg pain at rest opens "sudden and
;; severe?"; a sudden severe leg pain at rest makes acute limb ischaemia possible, which opens its
;; features. Abdominal pain (warning sign), back pain (common symptom) and BP (vitals) are already
;; recorded, so the ruptured-AAA rule needs only the pulsatile mass to be asked.
(task
  "Check for urgent peripheral vascular disease conditions"
  adult
  (clinical_finding (snomed_concept "Peripheral vascular disease" "disorder"))
  (check_for
    ;; Critical limb ischaemia: leg pain at rest, ulcer or gangrene on leg
    (clinical_finding (snomed_concept "Pain in lower limb" "finding") (qualifier (snomed_concept "At rest" "qualifier value")))
    (clinical_finding (snomed_concept "Ulcer of lower extremity" "disorder"))
    (clinical_finding (snomed_concept "Gangrenous disorder" "disorder") (finding_site (snomed_concept "Lower limb structure" "body structure")))

    ;; Ruptured abdominal aortic aneurysm: pulsatile abdominal mass
    (clinical_finding (snomed_concept "Pulsatile mass of abdomen" "finding"))
  )
)
;; Acute limb ischaemia, key finding: was the leg pain at rest sudden and severe?
(task
  "Check for sudden severe leg pain at rest in peripheral vascular disease"
  adult
  (and (clinical_finding (snomed_concept "Peripheral vascular disease" "disorder"))
       (clinical_finding (snomed_concept "Pain in lower limb" "finding") (qualifier (snomed_concept "At rest" "qualifier value"))))
  (check_for
    (clinical_finding (snomed_concept "Pain in lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "At rest" "qualifier value")))
  )
)
;; Acute limb ischaemia's features ("numbness, weakness, pallor, no pulse") are asked by page 80's
;; "Check for acute limb ischaemia", opened by the possible diagnosis below; page 80's probable rule
;; and the Urgent rule on the active condition follow.
(system_diagnosis_rule
  "Diagnose possible acute limb ischaemia in peripheral vascular disease"
  (diagnosis
    (snomed_concept "Acute lower limb ischemia" "disorder")
    possible
  )
  adult
  (and
    (clinical_finding (snomed_concept "Peripheral vascular disease" "disorder"))
    (clinical_finding (snomed_concept "Pain in lower limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")) (qualifier (snomed_concept "At rest" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable critical limb ischaemia in peripheral vascular disease"
  (diagnosis
    (snomed_concept "Critical lower limb ischemia" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Peripheral vascular disease" "disorder"))
    (or
      (clinical_finding (snomed_concept "Pain in lower limb" "finding") (qualifier (snomed_concept "At rest" "qualifier value")))
      (clinical_finding (snomed_concept "Ulcer of lower extremity" "disorder"))
      (clinical_finding (snomed_concept "Gangrenous disorder" "disorder") (finding_site (snomed_concept "Lower limb structure" "body structure")))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable ruptured abdominal aortic aneurysm in peripheral vascular disease"
  (diagnosis
    (snomed_concept "Ruptured abdominal aortic aneurysm" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Peripheral vascular disease" "disorder"))
    (clinical_finding (snomed_concept "Pulsatile mass of abdomen" "finding"))
    (or
      (clinical_finding (snomed_concept "Abdominal pain" "finding"))
      (clinical_finding (snomed_concept "Backache" "finding"))
      (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
      (< (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60)
    )
  )
)
(system_diagnosis_rule
  "Diagnose possible abdominal aortic aneurysm in peripheral vascular disease"
  (diagnosis
    (snomed_concept "Abdominal aortic aneurysm" "disorder")
    possible
  )
  adult
  (and
    (clinical_finding (snomed_concept "Peripheral vascular disease" "disorder"))
    (clinical_finding (snomed_concept "Pulsatile mass of abdomen" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: peripheral vascular disease with acute/critical limb ischaemia or ruptured AAA: acute lower limb ischemia"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Peripheral vascular disease" "disorder"))
    (active (condition (snomed_concept "Acute lower limb ischemia" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: peripheral vascular disease with acute/critical limb ischaemia or ruptured AAA: critical lower limb ischemia"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Peripheral vascular disease" "disorder"))
    (active (condition (snomed_concept "Critical lower limb ischemia" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: peripheral vascular disease with acute/critical limb ischaemia or ruptured AAA: ruptured abdominal aortic aneurysm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Peripheral vascular disease" "disorder"))
    (active (condition (snomed_concept "Ruptured abdominal aortic aneurysm" "disorder")))
  )
)
