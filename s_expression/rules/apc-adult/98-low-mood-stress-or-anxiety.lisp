;; Page 98 - Low mood, stress or anxiety
(task
  "Check for urgent low mood, stress or anxiety conditions"
  adult
  (or (clinical_finding (snomed_concept "Depressed mood" "finding"))
      (clinical_finding (snomed_concept "Stress" "finding"))
      (clinical_finding (snomed_concept "Anxiety" "finding")))
  (check_for
    ;; Red box: suicidal thoughts or behaviour
    (clinical_finding (snomed_concept "Suicidal thoughts" "finding"))
    (clinical_finding (snomed_concept "Suicidal behavior" "finding"))
  )
)
;; Assess table, anxiety row: only the key finding of each "likely" box is asked here. Each makes
;; its disorder possible, which opens that disorder's own follow-up questions below.
(task
  "Check for excessive worry or a bad experience"
  adult
  (or (clinical_finding (snomed_concept "Depressed mood" "finding"))
      (clinical_finding (snomed_concept "Stress" "finding"))
      (clinical_finding (snomed_concept "Anxiety" "finding")))
  (check_for
    ;; Generalised anxiety disorder: excessive worry (for at least 6 months: its onset)
    (clinical_finding (snomed_concept "Worried" "finding") (qualifier (snomed_concept "Excessive" "qualifier value")))

    ;; PTSD: anxiety > 1 month linked to a bad experience
    (clinical_finding (snomed_concept "Victim of psychological trauma" "finding"))
  )
)
;; "If excessive worry causes impaired function/distress for at least 6 months with >= 3 of: ..."
(task
  "Check for generalised anxiety disorder"
  adult
  (diagnosis (snomed_concept "Generalized anxiety disorder" "disorder") possible)
  (check_for
    ;; causing impaired function/distress (only distress is representable)
    (clinical_finding (snomed_concept "Distress" "finding"))

    ;; >= 3 of these (tiredness is the common symptom Fatigue)
    (clinical_finding (snomed_concept "Muscle tension" "finding"))
    (clinical_finding (snomed_concept "Restlessness" "finding"))
    (clinical_finding (snomed_concept "Feeling irritable" "finding"))
    (clinical_finding (snomed_concept "Difficulty sleeping" "finding"))
    (clinical_finding (snomed_concept "Poor concentration" "finding"))
  )
  ;; None of these (and no fatigue) means generalised anxiety disorder is improbable
  rules_out_diagnosis
)
;; "If anxiety > 1 month linked to a bad experience, with >= 3 of: ..."
(task
  "Check for post-traumatic stress disorder"
  adult
  (diagnosis (snomed_concept "Post-traumatic stress disorder" "disorder") possible)
  (check_for
    ;; >= 3 of these four groups
    (clinical_finding (snomed_concept "Nightmares" "finding"))
    (clinical_finding (snomed_concept "Flashback due to and following trauma" "finding"))
    (clinical_finding (snomed_concept "Avoidance behavior" "finding"))
    (clinical_finding (snomed_concept "Hypervigilant behavior" "finding"))
    (clinical_finding (snomed_concept "Predisposed to startle" "finding"))
    (clinical_finding (snomed_concept "Emotionally detached" "finding"))
    (clinical_finding (snomed_concept "Derealization" "finding"))
  )
  ;; None of these means PTSD is improbable
  rules_out_diagnosis
)
(system_diagnosis_rule
  "Diagnose possible generalised anxiety disorder from excessive worry"
  (diagnosis
    (snomed_concept "Generalized anxiety disorder" "disorder")
    possible
  )
  adult
  ;; excessive worry for at least 6 months
  (and
    (clinical_finding (snomed_concept "Worried" "finding") (qualifier (snomed_concept "Excessive" "qualifier value")))
    (>= (onset (clinical_finding (snomed_concept "Worried" "finding") (qualifier (snomed_concept "Excessive" "qualifier value")))) (time_ago 6 months))
  )
)
(system_diagnosis_rule
  "Diagnose possible post-traumatic stress disorder from anxiety after a bad experience"
  (diagnosis
    (snomed_concept "Post-traumatic stress disorder" "disorder")
    possible
  )
  adult
  ;; anxiety > 1 month (written as >= 1 month) linked to a bad experience
  (and
    (>= (onset (clinical_finding (snomed_concept "Anxiety" "finding"))) (time_ago 1 months))
    (clinical_finding (snomed_concept "Victim of psychological trauma" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable generalised anxiety disorder (low mood, stress or anxiety page)"
  (diagnosis
    (snomed_concept "Generalized anxiety disorder" "disorder")
    probable
  )
  adult
  (and
    ;; excessive worry for at least 6 months
    (clinical_finding (snomed_concept "Worried" "finding") (qualifier (snomed_concept "Excessive" "qualifier value")))
    (>= (onset (clinical_finding (snomed_concept "Worried" "finding") (qualifier (snomed_concept "Excessive" "qualifier value")))) (time_ago 6 months))
    ;; causing impaired function/distress (only distress is representable)
    (clinical_finding (snomed_concept "Distress" "finding"))
    ;; >= 3 of six symptoms, written as: first present item plus at least 2 of the items after it
    (or
      (and (clinical_finding (snomed_concept "Muscle tension" "finding"))
           (any2 (clinical_finding (snomed_concept "Restlessness" "finding"))
                 (clinical_finding (snomed_concept "Feeling irritable" "finding"))
                 (clinical_finding (snomed_concept "Difficulty sleeping" "finding"))
                 (clinical_finding (snomed_concept "Poor concentration" "finding"))
                 (clinical_finding (snomed_concept "Fatigue" "finding"))))
      (and (clinical_finding (snomed_concept "Restlessness" "finding"))
           (any2 (clinical_finding (snomed_concept "Feeling irritable" "finding"))
                 (clinical_finding (snomed_concept "Difficulty sleeping" "finding"))
                 (clinical_finding (snomed_concept "Poor concentration" "finding"))
                 (clinical_finding (snomed_concept "Fatigue" "finding"))))
      (and (clinical_finding (snomed_concept "Feeling irritable" "finding"))
           (any2 (clinical_finding (snomed_concept "Difficulty sleeping" "finding"))
                 (clinical_finding (snomed_concept "Poor concentration" "finding"))
                 (clinical_finding (snomed_concept "Fatigue" "finding"))))
      (and (clinical_finding (snomed_concept "Difficulty sleeping" "finding"))
           (clinical_finding (snomed_concept "Poor concentration" "finding"))
           (clinical_finding (snomed_concept "Fatigue" "finding")))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable post-traumatic stress disorder (low mood, stress or anxiety page)"
  (diagnosis
    (snomed_concept "Post-traumatic stress disorder" "disorder")
    probable
  )
  adult
  (and
    ;; anxiety > 1 month (written as >= 1 month; the database rejects >)
    (>= (onset (clinical_finding (snomed_concept "Anxiety" "finding"))) (time_ago 1 months))
    ;; linked to a bad experience
    (clinical_finding (snomed_concept "Victim of psychological trauma" "finding"))
    ;; >= 3 of four groups, written as: first group plus 2 of the rest, or the last three groups
    (or
      (and (or (clinical_finding (snomed_concept "Nightmares" "finding"))
               (clinical_finding (snomed_concept "Flashback due to and following trauma" "finding")))
           (any2 (clinical_finding (snomed_concept "Avoidance behavior" "finding"))
                 (or (clinical_finding (snomed_concept "Hypervigilant behavior" "finding"))
                     (clinical_finding (snomed_concept "Predisposed to startle" "finding")))
                 (or (clinical_finding (snomed_concept "Emotionally detached" "finding"))
                     (clinical_finding (snomed_concept "Derealization" "finding")))))
      (and (clinical_finding (snomed_concept "Avoidance behavior" "finding"))
           (or (clinical_finding (snomed_concept "Hypervigilant behavior" "finding"))
               (clinical_finding (snomed_concept "Predisposed to startle" "finding")))
           (or (clinical_finding (snomed_concept "Emotionally detached" "finding"))
               (clinical_finding (snomed_concept "Derealization" "finding"))))
    )
  )
)

(system_priority_evaluation
  "Urgent: low mood, stress or anxiety with suicidal thoughts or behaviour: suicidal thoughts"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Depressed mood" "finding"))
        (clinical_finding (snomed_concept "Stress" "finding"))
        (clinical_finding (snomed_concept "Anxiety" "finding")))
    (clinical_finding (snomed_concept "Suicidal thoughts" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: low mood, stress or anxiety with suicidal thoughts or behaviour: suicidal behavior"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Depressed mood" "finding"))
        (clinical_finding (snomed_concept "Stress" "finding"))
        (clinical_finding (snomed_concept "Anxiety" "finding")))
    (clinical_finding (snomed_concept "Suicidal behavior" "finding"))
  )
)
