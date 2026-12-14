;; Page 196 - Protect yourself from occupational infection
;; Red box: "Give urgent attention to the health worker with a sharps injury or splash to
;; eye/mouth/nose/broken skin with exposure to any of: ..."
;; SNOMED has no concept for a splash to eye/mouth/nose/broken skin; the broader event
;; "Exposure to blood and/or body fluid" stands in for it (see remaining-questions).
;; Reconciled final build: base A, plus B's blood-stained fluid substance and possible-TB rule.
;; The fluid list is one red-box question ("exposure to which fluid?") with no grouping concept in
;; SNOMED, so it stays whole (12 items). The 10 fluids it shares with page 122 use the same
;; s-expressions, so a fluid answered in one task shows as answered in the other.
(task
  "Check for occupational sharps/splash exposure to body fluids"
  adult
  (or (clinical_finding (snomed_concept "Sharps injury" "disorder"))
      (clinical_finding (snomed_concept "Exposure to blood and/or body fluid" "event")))
  (check_for
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Blood" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Vaginal secretion" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Serosanguinous fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Seminal fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Exudate" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Breast milk" "substance"))

    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Pleural fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Pericardial fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Peritoneal fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Amniotic fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Synovial fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Cerebrospinal fluid" "substance"))
  )
)
(system_priority_evaluation
  "Urgent: occupational sharps/splash exposure to body fluids"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Sharps injury" "disorder"))
        (clinical_finding (snomed_concept "Exposure to blood and/or body fluid" "event")))
    (or (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Blood" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Vaginal secretion" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Serosanguinous fluid" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Seminal fluid" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Exudate" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Breast milk" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Pleural fluid" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Pericardial fluid" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Peritoneal fluid" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Amniotic fluid" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Synovial fluid" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Cerebrospinal fluid" "substance")))
  )
)
;; "Identify patients with possible TB promptly": possible TB hands off to page 102's gated tasks
(system_diagnosis_rule
  "Diagnose possible TB from TB symptoms (occupational infection control)"
  (diagnosis
    (snomed_concept "Tuberculosis" "disorder")
    possible
  )
  adult
  ;; Footnote 1: "TB symptoms: cough, fever >= 2 weeks, unexplained weight loss or drenching night sweats"
  (or (clinical_finding (snomed_concept "Cough" "finding"))
      (>= (onset (active (condition (snomed_concept "Fever" "finding")))) (time_ago 2 weeks))
      (clinical_finding (snomed_concept "Unexplained weight loss" "finding"))
      (clinical_finding (snomed_concept "Night sweats" "finding"))
  )
)
