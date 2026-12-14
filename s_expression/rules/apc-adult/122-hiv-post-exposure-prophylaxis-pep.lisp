;; Page 122 - HIV: Post-exposure prophylaxis (PEP)
;; Red box: "Does patient have either of: exposure to <infectious fluid>; human bite severe enough
;; to cause bleeding". Each bullet is asked only of the patient it applies to: the fluid list after
;; a body-fluid exposure, bleeding after a human bite.
;; The fluid list is one red-box question ("which fluid?"), so it stays whole (10 items).
(task
  "Check for HIV PEP: exposure to infectious fluid"
  adult
  (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Body fluid" "substance"))
  (check_for
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Blood" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Pleural fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Pericardial fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Peritoneal fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Amniotic fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Synovial fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Cerebrospinal fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Vaginal secretion" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Seminal fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Breast milk" "substance"))
  )
)
(task
  "Check for HIV PEP: human bite severe enough to cause bleeding"
  adult
  (clinical_finding (snomed_concept "Human bite - wound" "disorder"))
  (check_for
    (clinical_finding (snomed_concept "Bleeding" "finding"))
  )
)
(system_priority_evaluation
  "Urgent: HIV PEP, exposure to infectious fluid"
  adult
  Urgent
  (or
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Blood" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Pleural fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Pericardial fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Peritoneal fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Amniotic fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Synovial fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Cerebrospinal fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Vaginal secretion" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Seminal fluid" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Breast milk" "substance"))
  )
)

(system_priority_evaluation
  "Urgent: HIV PEP, bleeding human bite"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Human bite - wound" "disorder"))
    (clinical_finding (snomed_concept "Bleeding" "finding"))
  )
)
