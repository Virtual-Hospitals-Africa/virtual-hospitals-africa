;; Page 59 - Cholera
;; Flowchart and decision nodes: 59-cholera-flowchart.md
;; "If patient has watery diarrhoea ... and has been in cholera outbreak area in past 5 days, cholera
;; likely": page 58 asks both for every diarrhoea complaint and diagnoses probable cholera (the same
;; bullet is in its red box). This page takes the level of dehydration from there, one question at
;; a time, following the arrows.
;; Drowsy/decreased consciousness/confused come from the consciousness assessment in the vitals.
(task
  "Check for severe dehydration in cholera"
  adult
  (active (condition (snomed_concept "Cholera" "disorder")))
  (check_for
    ;; Any of
    (clinical_finding (snomed_concept "Difficulty breathing" "finding"))
    (clinical_finding (snomed_concept "Weak arterial pulse" "finding"))

    ;; Or >= 2 of
    (clinical_finding (snomed_concept "Unable to drink" "finding"))
    (clinical_finding (snomed_concept "Difficulty drinking" "finding"))
    (clinical_finding (snomed_concept "Decreased skin turgor" "finding"))
    (clinical_finding (snomed_concept "Sunken eyes" "finding"))
  )
)
;; Q1 = No: "Does patient have >= 2 of: restless, thirsty, dry mouth, pulse >= 100?" (pulse from vitals)
(task
  "Check for some dehydration in cholera"
  adult
  (and
    (active (condition (snomed_concept "Cholera" "disorder")))
    ;; Q1 = No: alert on the consciousness assessment, none of the other "any of" signs,
    ;; and at most one of the ">= 2 of" signs (so at least two of the three are "No")
    (clinical_finding (snomed_concept "Mentally alert" "finding"))
    (no (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (no (clinical_finding (snomed_concept "Weak arterial pulse" "finding")))
    (any2
      (and (no (clinical_finding (snomed_concept "Unable to drink" "finding")))
           (no (clinical_finding (snomed_concept "Difficulty drinking" "finding")))
      )
      (no (clinical_finding (snomed_concept "Decreased skin turgor" "finding")))
      (no (clinical_finding (snomed_concept "Sunken eyes" "finding")))
    )
  )
  (check_for
    (clinical_finding (snomed_concept "Restlessness" "finding"))
    (clinical_finding (snomed_concept "Increased thirst" "finding"))
    (clinical_finding (snomed_concept "Xerostomia" "finding"))
  )
)
;; Q1 = Yes: "Manage as severe dehydration and refer urgently"
(system_diagnosis_rule
  "Diagnose probable severe dehydration in cholera"
  (diagnosis
    (snomed_concept "Severe dehydration" "disorder")
    probable
  )
  adult
  (and
    (active (condition (snomed_concept "Cholera" "disorder")))
    (or
      ;; Drowsy/decreased consciousness/confused: the consciousness assessment
      (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
      (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
      (clinical_finding (snomed_concept "Responds to pain" "finding"))
      (clinical_finding (snomed_concept "Unresponsive" "finding"))
      (clinical_finding (snomed_concept "Difficulty breathing" "finding"))
      (clinical_finding (snomed_concept "Weak arterial pulse" "finding"))
      (any2
        (or (clinical_finding (snomed_concept "Unable to drink" "finding"))
            (clinical_finding (snomed_concept "Difficulty drinking" "finding"))
        )
        (clinical_finding (snomed_concept "Decreased skin turgor" "finding"))
        (clinical_finding (snomed_concept "Sunken eyes" "finding"))
      )
    )
  )
)
;; Q1 = No, then Q2 = Yes: some dehydration likely
(system_diagnosis_rule
  "Diagnose probable some dehydration in cholera"
  (diagnosis
    (snomed_concept "Moderate dehydration" "disorder")
    probable
  )
  adult
  (and
    (active (condition (snomed_concept "Cholera" "disorder")))
    (clinical_finding (snomed_concept "Mentally alert" "finding"))
    (no (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (no (clinical_finding (snomed_concept "Weak arterial pulse" "finding")))
    (any2
      (and (no (clinical_finding (snomed_concept "Unable to drink" "finding")))
           (no (clinical_finding (snomed_concept "Difficulty drinking" "finding")))
      )
      (no (clinical_finding (snomed_concept "Decreased skin turgor" "finding")))
      (no (clinical_finding (snomed_concept "Sunken eyes" "finding")))
    )
    (any2
      (clinical_finding (snomed_concept "Restlessness" "finding"))
      (clinical_finding (snomed_concept "Increased thirst" "finding"))
      (clinical_finding (snomed_concept "Xerostomia" "finding"))
      (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
    )
  )
)

;; Red box: "Manage as severe dehydration and refer urgently"
(system_priority_evaluation
  "Urgent: cholera with severe dehydration"
  adult
  Urgent
  (and
    (active (condition (snomed_concept "Cholera" "disorder")))
    (active (condition (snomed_concept "Severe dehydration" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: cholera with some dehydration"
  adult
  Urgent
  ;; Red box 1: Some dehydration likely
  (active (condition (snomed_concept "Moderate dehydration" "disorder")))
)
