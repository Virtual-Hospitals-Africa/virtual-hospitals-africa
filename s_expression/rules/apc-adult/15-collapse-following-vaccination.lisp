;; Page 15 - Collapse following vaccination
;; Red box ("Treat as anaphylaxis 28") is a pointer; the page's own triage logic is the
;; sudden-collapse vs delayed-collapse comparison above it (see 15-collapse-following-vaccination-flowchart.md).
;; Gate, then follow up: every collapse is asked only whether a vaccine was just given. The
;; delayed-collapse features are asked only when it was.
(task
  "Check for vaccination in the collapsed patient"
  adult
  (clinical_finding (snomed_concept "Collapse" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Vaccination given" "situation"))
  )
)
(task
  "Check for collapse following vaccination features"
  adult
  (and (clinical_finding (snomed_concept "Collapse" "finding"))
       (clinical_finding (snomed_concept "Vaccination given" "situation")))
  (check_for
    ;; Delayed collapse: breathing may have wheeze, stridor, cough; other signs (swelling or rash)
    (clinical_finding (snomed_concept "Wheezing" "finding"))
    (clinical_finding (snomed_concept "Stridor" "finding"))
    (clinical_finding (snomed_concept "Cough" "finding"))

    (clinical_finding (snomed_concept "Swelling" "finding"))
    (clinical_finding (snomed_concept "Eruption" "morphologic abnormality"))
  )
)
(system_diagnosis_rule
  "Diagnose probable fainting episode following vaccination"
  (diagnosis
    (snomed_concept "Syncope" "finding")
    probable
  )
  adult
  ;; Sudden collapse column: collapse after vaccination with no other signs or symptoms,
  ;; and none of the delayed-collapse vital-sign findings (BP < 90/60, pulse > 120)
  (and
    (clinical_finding (snomed_concept "Collapse" "finding"))
    (clinical_finding (snomed_concept "Vaccination given" "situation"))
    (no (clinical_finding (snomed_concept "Wheezing" "finding")))
    (no (clinical_finding (snomed_concept "Stridor" "finding")))
    (no (clinical_finding (snomed_concept "Cough" "finding")))
    (no (clinical_finding (snomed_concept "Swelling" "finding")))
    (no (clinical_finding (snomed_concept "Eruption" "morphologic abnormality")))
    ;; complement of the delayed column's "BP < 90/60" and "Pulse > 120" (VHA does not support `not`)
    (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
    (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60)
    (<= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 120)
  )
)
(system_diagnosis_rule
  "Diagnose probable anaphylaxis after collapse following vaccination"
  (diagnosis
    (snomed_concept "Anaphylaxis" "disorder")
    probable
  )
  adult
  ;; Delayed collapse column → "Treat as anaphylaxis 28"
  (and
    (clinical_finding (snomed_concept "Collapse" "finding"))
    (clinical_finding (snomed_concept "Vaccination given" "situation"))
    (or (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
        (< (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60)
        (> (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 120)
        (clinical_finding (snomed_concept "Wheezing" "finding"))
        (clinical_finding (snomed_concept "Stridor" "finding"))
        (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Swelling" "finding"))
        (clinical_finding (snomed_concept "Eruption" "morphologic abnormality"))
    )
  )
)
