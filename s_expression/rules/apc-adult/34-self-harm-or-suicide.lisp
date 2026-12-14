;; Page 34 - Self-harm or suicide
;; See 34-self-harm-or-suicide-flowchart.md for the red-box algorithm.
;; The red box is a Yes/No chain: each question is asked only on the previous one's No (Q3 on a Yes),
;; so each question is its own task, opened by the presenting complaint plus the earlier answers
;; (as on page 86). A Yes to Q1 or Q2 ends the chain.
;; Presenting complaint "considered self-harm or suicide": Thoughts of self harm (descendants include
;; Suicidal thoughts, Planning suicide, Thoughts of deliberate self harm). An attempt is Q1 = Yes.

;; Q1: Has patient attempted self-harm or suicide?
(task
  "Check for a self-harm or suicide attempt"
  adult
  (or (clinical_finding (snomed_concept "Suicidal thoughts" "finding"))
      (clinical_finding (snomed_concept "Thoughts of self harm" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Suicide attempt" "event"))
    (clinical_finding (snomed_concept "Intentionally harming self" "event"))
  )
)
;; Q1 = No -> Q2: Does patient have current thoughts or plans to attempt suicide?
(task
  "Check for current suicidal thoughts or plans"
  adult
  (and
    (or (clinical_finding (snomed_concept "Suicidal thoughts" "finding"))
        (clinical_finding (snomed_concept "Thoughts of self harm" "finding")))
    (no (clinical_finding (snomed_concept "Suicide attempt" "event")))
    (no (clinical_finding (snomed_concept "Intentionally harming self" "event")))
  )
  (check_for
    (clinical_finding (snomed_concept "Suicidal thoughts" "finding") (qualifier (snomed_concept "Current" "qualifier value")))
    (clinical_finding (snomed_concept "Planning suicide" "finding") (qualifier (snomed_concept "Current" "qualifier value")))
  )
)
;; Q2 = No -> Q3: thoughts/plans of self-harm or suicide in past month (the onset of the recorded
;; thoughts) or act of self-harm or suicide in past year (asked here)?
(task
  "Check for a self-harm or suicide act in the past year"
  adult
  (and
    (or (clinical_finding (snomed_concept "Suicidal thoughts" "finding"))
        (clinical_finding (snomed_concept "Thoughts of self harm" "finding")))
    (no (clinical_finding (snomed_concept "Suicide attempt" "event")))
    (no (clinical_finding (snomed_concept "Intentionally harming self" "event")))
    (no (clinical_finding (snomed_concept "Suicidal thoughts" "finding") (qualifier (snomed_concept "Current" "qualifier value"))))
    (no (clinical_finding (snomed_concept "Planning suicide" "finding") (qualifier (snomed_concept "Current" "qualifier value"))))
  )
  (check_for
    (clinical_finding (snomed_concept "History of attempted suicide" "situation"))
    (clinical_finding (snomed_concept "History of deliberate self harm" "situation"))
  )
)
;; Q3 = Yes -> Q4: Is patient agitated, violent, distressed or uncommunicative?
;; A past act opens Q4 whenever it happened; the high-risk rule applies the 1-year window.
(task
  "Check for agitation, violence, distress or withdrawal"
  adult
  (and
    (or (clinical_finding (snomed_concept "Suicidal thoughts" "finding"))
        (clinical_finding (snomed_concept "Thoughts of self harm" "finding")))
    (no (clinical_finding (snomed_concept "Suicide attempt" "event")))
    (no (clinical_finding (snomed_concept "Intentionally harming self" "event")))
    (no (clinical_finding (snomed_concept "Suicidal thoughts" "finding") (qualifier (snomed_concept "Current" "qualifier value"))))
    (no (clinical_finding (snomed_concept "Planning suicide" "finding") (qualifier (snomed_concept "Current" "qualifier value"))))
    (or (<= (onset (clinical_finding (snomed_concept "Thoughts of self harm" "finding"))) (time_ago 1 months))
        (<= (onset (clinical_finding (snomed_concept "Suicidal thoughts" "finding"))) (time_ago 1 months))
        (<= (onset (clinical_finding (snomed_concept "Planning suicide" "finding"))) (time_ago 1 months))
        (clinical_finding (snomed_concept "History of attempted suicide" "situation"))
        (clinical_finding (snomed_concept "History of deliberate self harm" "situation")))
  )
  (check_for
    (clinical_finding (snomed_concept "Feeling agitated" "finding"))
    (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
    (clinical_finding (snomed_concept "Distress" "finding"))
    (clinical_finding (snomed_concept "Does not communicate" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable high risk of self-harm or suicide"
  (diagnosis
    (snomed_concept "High suicide risk" "finding")
    probable
  )
  adult
  (or
    ;; Q1 = No -> Q2 = Yes: current thoughts or plans to attempt suicide
    (clinical_finding (snomed_concept "Suicidal thoughts" "finding") (qualifier (snomed_concept "Current" "qualifier value")))
    (clinical_finding (snomed_concept "Planning suicide" "finding") (qualifier (snomed_concept "Current" "qualifier value")))
    ;; Q2 = No -> Q3 = Yes -> Q4 = Yes
    (and
      (or (<= (onset (clinical_finding (snomed_concept "Thoughts of self harm" "finding"))) (time_ago 1 months))
          (<= (onset (clinical_finding (snomed_concept "Suicidal thoughts" "finding"))) (time_ago 1 months))
          (<= (onset (clinical_finding (snomed_concept "Planning suicide" "finding"))) (time_ago 1 months))
          (<= (onset (clinical_finding (snomed_concept "History of attempted suicide" "situation"))) (time_ago 1 years))
          (<= (onset (clinical_finding (snomed_concept "History of deliberate self harm" "situation"))) (time_ago 1 years))
      )
      (or (clinical_finding (snomed_concept "Feeling agitated" "finding"))
          (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
          (clinical_finding (snomed_concept "Distress" "finding"))
          (clinical_finding (snomed_concept "Does not communicate" "finding"))
      )
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable low risk of self-harm or suicide"
  (diagnosis
    (snomed_concept "At low risk for suicide" "finding")
    probable
  )
  adult
  ;; Q1 = No, Q2 = No, Q4 = No (the Q3 = No path is not modelled; see remaining questions)
  (and
    (no (clinical_finding (snomed_concept "Suicide attempt" "event")))
    (no (clinical_finding (snomed_concept "Intentionally harming self" "event")))
    (no (clinical_finding (snomed_concept "Suicidal thoughts" "finding") (qualifier (snomed_concept "Current" "qualifier value"))))
    (no (clinical_finding (snomed_concept "Planning suicide" "finding") (qualifier (snomed_concept "Current" "qualifier value"))))
    (no (clinical_finding (snomed_concept "Feeling agitated" "finding")))
    (no (clinical_finding (snomed_concept "Aggressive behavior" "finding")))
    (no (clinical_finding (snomed_concept "Distress" "finding")))
    (no (clinical_finding (snomed_concept "Does not communicate" "finding")))
  )
)

(system_priority_evaluation
  "Urgent: attempted/considered self-harm or suicide: suicide attempt"
  adult
  Urgent
  (clinical_finding (snomed_concept "Suicide attempt" "event"))
)

(system_priority_evaluation
  "Urgent: attempted/considered self-harm or suicide: intentionally harming self"
  adult
  Urgent
  (clinical_finding (snomed_concept "Intentionally harming self" "event"))
)

(system_priority_evaluation
  "Urgent: attempted/considered self-harm or suicide: thoughts of self harm"
  adult
  Urgent
  (clinical_finding (snomed_concept "Thoughts of self harm" "finding"))
)

(system_priority_evaluation
  "Urgent: attempted/considered self-harm or suicide: high suicide risk"
  adult
  Urgent
  (active (condition (snomed_concept "High suicide risk" "finding")))
)
