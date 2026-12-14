;; Page 33 - Traumatised/abused patient
;; The presenting complaint is recorded as "Victim of abuse" (descendants include victims of
;; sexual abuse, physical assault, physical/emotional/psychological/verbal abuse) or
;; "Victim of psychological trauma". Neither is yet a recorded common symptom or warning sign.
;; "Suspect abuse if ... patient's behaviour seems strange" is a possible-diagnosis pre-screen
;; that also triggers the check_for tasks (as does page 31's cigarette burn).
;; The red-box signs and the abuse-type questions are two short lists; the patient's sex is asked
;; only once forced sexual activity is recorded, since only the sexual assault window uses it.
(task
  "Check for urgent signs in the traumatised/abused patient"
  adult
  (or (clinical_finding (snomed_concept "Victim of abuse" "finding"))
      (clinical_finding (snomed_concept "Victim of psychological trauma" "finding"))
      (diagnosis (snomed_concept "Victim of abuse" "finding") possible))
  (check_for
    ;; Red box: sexual assault/rape (a Yes asks the patient's sex for the 5/3-day window)
    (clinical_finding (snomed_concept "Victim of forced sexual activity" "finding"))

    ;; Red box: injuries needing attention
    (clinical_finding (snomed_concept "Traumatic injury" "disorder"))

    ;; Red box: suicidal thoughts/plans, overdose or self harm
    (clinical_finding (snomed_concept "Suicidal thoughts" "finding"))
    (clinical_finding (snomed_concept "Planning suicide" "finding"))
    (clinical_finding (snomed_concept "Overdose" "disorder"))
    (clinical_finding (snomed_concept "Self-injurious behavior" "finding"))
  )
)
(task
  "Check patient sex for the sexual assault time window"
  adult
  (clinical_finding (snomed_concept "Victim of forced sexual activity" "finding"))
  (check_for
    ;; "within last 5 days if woman or last 3 days if man"
    (clinical_finding (snomed_concept "Female" "finding"))
    (clinical_finding (snomed_concept "Male" "finding"))
  )
)
(task
  "Check for type of abuse"
  adult
  (or (clinical_finding (snomed_concept "Victim of abuse" "finding"))
      (clinical_finding (snomed_concept "Victim of psychological trauma" "finding"))
      (diagnosis (snomed_concept "Victim of abuse" "finding") possible))
  (check_for
    ;; Physical abuse
    (clinical_finding (snomed_concept "Victim of physical assault" "finding"))
    (clinical_finding (snomed_concept "Scar" "disorder"))
    (clinical_finding (snomed_concept "Multiple bruising" "finding"))

    ;; Emotional/verbal/psychological abuse
    (clinical_finding (snomed_concept "Intimidation" "finding"))
    (clinical_finding (snomed_concept "Victim of threats" "finding"))
    (clinical_finding (snomed_concept "Withdrawn behavior" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Fearful mood" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Anxiety" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose possible abuse (traumatised/abused patient page)"
  (diagnosis
    (snomed_concept "Victim of abuse" "finding")
    possible
  )
  adult
  ;; "Suspect abuse if ... patient's behaviour seems strange". Disclosure is the trigger finding
  ;; itself; "examination contradicts history" and "abuse clear on examination" have no concept.
  (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
)
(system_diagnosis_rule
  "Diagnose probable sexual assault/rape (traumatised/abused patient page)"
  (diagnosis
    (snomed_concept "Victim of sexual aggression" "finding")
    probable
  )
  adult
  ;; "If forced to do any form of sexual act without consent, sexual assault/rape likely"
  (clinical_finding (snomed_concept "Victim of forced sexual activity" "finding"))
)
(system_diagnosis_rule
  "Diagnose probable physical abuse (traumatised/abused patient page)"
  (diagnosis
    (snomed_concept "Victim of physical abuse" "finding")
    probable
  )
  adult
  ;; Context: the page applies to the traumatised/abused patient (scars or bruises alone are not enough)
  (and
    (or (clinical_finding (snomed_concept "Victim of abuse" "finding"))
        (clinical_finding (snomed_concept "Victim of psychological trauma" "finding")))
    (or (clinical_finding (snomed_concept "Victim of physical assault" "finding"))
        (clinical_finding (snomed_concept "Scar" "disorder"))
        (clinical_finding (snomed_concept "Multiple bruising" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable emotional/verbal/psychological abuse (traumatised/abused patient page)"
  (diagnosis
    (snomed_concept "Victim of emotional abuse" "finding")
    probable
  )
  adult
  ;; "excessively withdrawn/fearful/anxious" is written as the Severe (severity modifier) qualifier
  (and
    (or (clinical_finding (snomed_concept "Victim of abuse" "finding"))
        (clinical_finding (snomed_concept "Victim of psychological trauma" "finding")))
    (or (clinical_finding (snomed_concept "Intimidation" "finding"))
        (clinical_finding (snomed_concept "Victim of threats" "finding"))
        (clinical_finding (snomed_concept "Withdrawn behavior" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
        (clinical_finding (snomed_concept "Fearful mood" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
        (clinical_finding (snomed_concept "Anxiety" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value"))))
  )
)
;; Sexual assault/rape within last 5 days if woman or last 3 days if man
(system_priority_evaluation
  "Urgent: traumatised/abused patient with recent sexual assault, injuries or suicide risk: female and onset of victim of forced sexual activity ≤ 5 days ago"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Victim of abuse" "finding"))
        (clinical_finding (snomed_concept "Victim of psychological trauma" "finding")))
    (clinical_finding (snomed_concept "Female" "finding"))
    (<= (onset (clinical_finding (snomed_concept "Victim of forced sexual activity" "finding"))) (time_ago 5 days))
  )
)

(system_priority_evaluation
  "Urgent: traumatised/abused patient with recent sexual assault, injuries or suicide risk: male and onset of victim of forced sexual activity ≤ 3 days ago"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Victim of abuse" "finding"))
        (clinical_finding (snomed_concept "Victim of psychological trauma" "finding")))
    (clinical_finding (snomed_concept "Male" "finding"))
    (<= (onset (clinical_finding (snomed_concept "Victim of forced sexual activity" "finding"))) (time_ago 3 days))
  )
)
;; Injuries needing attention
(system_priority_evaluation
  "Urgent: traumatised/abused patient with recent sexual assault, injuries or suicide risk: traumatic injury"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Victim of abuse" "finding"))
        (clinical_finding (snomed_concept "Victim of psychological trauma" "finding")))
    (clinical_finding (snomed_concept "Traumatic injury" "disorder"))
  )
)
;; Suicidal thoughts/plans, overdose or self harm
(system_priority_evaluation
  "Urgent: traumatised/abused patient with recent sexual assault, injuries or suicide risk: suicidal thoughts"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Victim of abuse" "finding"))
        (clinical_finding (snomed_concept "Victim of psychological trauma" "finding")))
    (clinical_finding (snomed_concept "Suicidal thoughts" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: traumatised/abused patient with recent sexual assault, injuries or suicide risk: planning suicide"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Victim of abuse" "finding"))
        (clinical_finding (snomed_concept "Victim of psychological trauma" "finding")))
    (clinical_finding (snomed_concept "Planning suicide" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: traumatised/abused patient with recent sexual assault, injuries or suicide risk: overdose"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Victim of abuse" "finding"))
        (clinical_finding (snomed_concept "Victim of psychological trauma" "finding")))
    (clinical_finding (snomed_concept "Overdose" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: traumatised/abused patient with recent sexual assault, injuries or suicide risk: self-injurious behavior"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Victim of abuse" "finding"))
        (clinical_finding (snomed_concept "Victim of psychological trauma" "finding")))
    (clinical_finding (snomed_concept "Self-injurious behavior" "finding"))
  )
)
