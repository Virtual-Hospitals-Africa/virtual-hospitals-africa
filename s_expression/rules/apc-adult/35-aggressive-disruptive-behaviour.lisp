;; Page 35 - Aggressive/disruptive behaviour
;; Red box: every bullet is a stand-alone urgent sign and the page names no diagnosis, so nothing is
;; gated; the six bullets are asked as two short lists, what the patient says and how they act.
(task
  "Check for verbal signs of escalating aggression"
  adult
  (or (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
      (clinical_finding (snomed_concept "Disruptive behavior" "finding")))
  (check_for
    ;; Angry behaviour
    (clinical_finding (snomed_concept "Anger reaction" "finding"))

    ;; Challenging, insulting or provocative behaviour
    (clinical_finding (snomed_concept "Challenging behavior" "finding"))
    (clinical_finding (snomed_concept "Verbally abusive behavior" "finding"))
    (clinical_finding (snomed_concept "Provocative behavior" "finding"))

    ;; Loud, aggressive speech
    (clinical_finding (snomed_concept "Verbal aggression" "finding"))
  )
)
(task
  "Check for physical signs of escalating aggression"
  adult
  (or (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
      (clinical_finding (snomed_concept "Disruptive behavior" "finding")))
  (check_for
    ;; Tense posturing like gripping arm rails tightly, clenching fists
    (clinical_finding (snomed_concept "Feeling physically tense" "finding"))

    ;; Frequently changing body position, pacing (Pacing up and down is a descendant of Restlessness)
    (clinical_finding (snomed_concept "Restlessness" "finding"))

    ;; Aggressive acts like pounding walls, throwing objects, hitting
    (clinical_finding (snomed_concept "Physical aggression" "finding"))
    (clinical_finding (snomed_concept "Destructive behavior" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: aggressive/disruptive patient with signs of escalating aggression: anger reaction"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
        (clinical_finding (snomed_concept "Disruptive behavior" "finding")))
    (clinical_finding (snomed_concept "Anger reaction" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: aggressive/disruptive patient with signs of escalating aggression: challenging behavior"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
        (clinical_finding (snomed_concept "Disruptive behavior" "finding")))
    (clinical_finding (snomed_concept "Challenging behavior" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: aggressive/disruptive patient with signs of escalating aggression: verbally abusive behavior"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
        (clinical_finding (snomed_concept "Disruptive behavior" "finding")))
    (clinical_finding (snomed_concept "Verbally abusive behavior" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: aggressive/disruptive patient with signs of escalating aggression: provocative behavior"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
        (clinical_finding (snomed_concept "Disruptive behavior" "finding")))
    (clinical_finding (snomed_concept "Provocative behavior" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: aggressive/disruptive patient with signs of escalating aggression: feeling physically tense"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
        (clinical_finding (snomed_concept "Disruptive behavior" "finding")))
    (clinical_finding (snomed_concept "Feeling physically tense" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: aggressive/disruptive patient with signs of escalating aggression: verbal aggression"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
        (clinical_finding (snomed_concept "Disruptive behavior" "finding")))
    (clinical_finding (snomed_concept "Verbal aggression" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: aggressive/disruptive patient with signs of escalating aggression: restlessness"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
        (clinical_finding (snomed_concept "Disruptive behavior" "finding")))
    (clinical_finding (snomed_concept "Restlessness" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: aggressive/disruptive patient with signs of escalating aggression: physical aggression"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
        (clinical_finding (snomed_concept "Disruptive behavior" "finding")))
    (clinical_finding (snomed_concept "Physical aggression" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: aggressive/disruptive patient with signs of escalating aggression: destructive behavior"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Aggressive behavior" "finding"))
        (clinical_finding (snomed_concept "Disruptive behavior" "finding")))
    (clinical_finding (snomed_concept "Destructive behavior" "finding"))
  )
)
