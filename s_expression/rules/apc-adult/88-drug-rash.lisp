;; Page 88 - Drug rash
;; "Suspect a drug rash in a patient with a generalised rash which appeared within 3 months of
;; starting a new medication": page 82 asks every skin complaint about a generalised rash, and this
;; page asks about a new medication whenever one is recorded.
;; A drug rash (recorded, possible from the rule below, or probable from page 84's "drug rash likely
;; -> 88") opens the red box's markers of severity, and the fixed drug eruption question.
;; Markers already recorded are not asked: vomiting, diarrhoea and fatigue are common symptoms,
;; abdominal pain a warning sign, temperature and BP vitals, and shock is the recorded finding or
;; probable diagnosis (pages 16, 18, 30).
(task
  "Check for new medication in generalised rash"
  adult
  (clinical_finding (snomed_concept "Generalized rash" "disorder"))
  (check_for
    (clinical_finding (snomed_concept "New medication commenced" "finding"))
  )
)
;; Red box: "Give urgent attention to the patient with a drug rash and any markers of severity"
(task
  "Check for drug rash markers of severity"
  adult
  (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
      (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
      (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
  (check_for
    ;; Face or tongue swelling (page 82's sudden-onset swelling answers these); difficulty breathing
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")))
    (clinical_finding (snomed_concept "Difficulty breathing" "finding"))

    ;; Involves mouth, eyes or genitals
    (clinical_finding (snomed_concept "Eruption caused by drug" "disorder") (finding_site (snomed_concept "Mouth region structure" "body structure")))
    (clinical_finding (snomed_concept "Eruption caused by drug" "disorder") (finding_site (snomed_concept "Eye region structure" "body structure")))
    (clinical_finding (snomed_concept "Eruption caused by drug" "disorder") (finding_site (snomed_concept "Genital structure" "body structure")))

    ;; Blisters, peeling or raw areas
    (clinical_finding (snomed_concept "Blister of skin" "disorder"))
    (clinical_finding (snomed_concept "Peeling of skin" "finding"))
    (clinical_finding (snomed_concept "Denuded skin" "disorder"))

    ;; Jaundice; unwell/malaise (Malaise: "feels unwell"), body pain (fatigue is a common symptom)
    (clinical_finding (snomed_concept "Jaundice" "finding"))
    (clinical_finding (snomed_concept "Malaise" "finding"))
    (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
  )
)
;; Approach, "No" branch: "If dark coloured round flat spots ... following ingestion of a medication
;; ..., fixed drug eruption likely". Same question as page 85's.
(task
  "Check for fixed drug eruption in drug rash"
  adult
  (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
      (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
      (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
  (check_for
    (clinical_finding (snomed_concept "Macule of skin" "disorder") (qualifier (snomed_concept "Dark color" "qualifier value")) (qualifier (snomed_concept "Round shape" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Suspect drug rash: generalised rash after new medication"
  (diagnosis
    (snomed_concept "Eruption caused by drug" "disorder")
    possible
  )
  adult
  ;; "generalised rash which appeared within 3 months of starting a new medication"
  (and (clinical_finding (snomed_concept "Generalized rash" "disorder"))
       (<= (onset (clinical_finding (snomed_concept "New medication commenced" "finding"))) (time_ago 3 months)))
)
;; Page 82 red box bullet 3: "Diffuse rash appearing within 3 months of starting a new medication
;; and any of the following, serious drug reaction likely". Lives here because page 82 hands the
;; diffuse rash to this page, whose severity task checks for every feature.
(system_diagnosis_rule
  "Diagnose probable serious drug reaction"
  (diagnosis
    (snomed_concept "Adverse reaction caused by drug" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Generalized rash" "disorder"))
       (<= (onset (clinical_finding (snomed_concept "New medication commenced" "finding"))) (time_ago 3 months))
       ;; Shock is not asked here, so only SBP < 80 stands for it in this rule; the Urgent rule
       ;; below also takes a recorded or probable shock.
       (or (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
           (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
           (clinical_finding (snomed_concept "Abdominal pain" "finding"))
           (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
           (clinical_finding (snomed_concept "Diarrhea" "finding"))
           (clinical_finding (snomed_concept "Eruption caused by drug" "disorder") (finding_site (snomed_concept "Mouth region structure" "body structure")))
           (clinical_finding (snomed_concept "Eruption caused by drug" "disorder") (finding_site (snomed_concept "Eye region structure" "body structure")))
           (clinical_finding (snomed_concept "Eruption caused by drug" "disorder") (finding_site (snomed_concept "Genital structure" "body structure")))
           (clinical_finding (snomed_concept "Blister of skin" "disorder"))
           (clinical_finding (snomed_concept "Peeling of skin" "finding"))
           (clinical_finding (snomed_concept "Denuded skin" "disorder"))
           (clinical_finding (snomed_concept "Jaundice" "finding"))
           (clinical_finding (snomed_concept "Malaise" "finding"))
           (clinical_finding (snomed_concept "Fatigue" "finding"))
           (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
           (clinical_finding (snomed_concept "Difficulty breathing" "finding"))
           (clinical_finding (snomed_concept "Dyspnea" "finding"))
       ))
)
(system_diagnosis_rule
  "Diagnose probable fixed drug eruption"
  (diagnosis
    (snomed_concept "Fixed drug eruption" "disorder")
    probable
  )
  adult
  ;; "dark coloured round flat spots ... following ingestion of a medication ... fixed drug eruption likely"
  (and (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
           (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
           (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
       (clinical_finding (snomed_concept "Macule of skin" "disorder") (qualifier (snomed_concept "Dark color" "qualifier value")) (qualifier (snomed_concept "Round shape" "qualifier value"))))
)

(system_priority_evaluation
  "Urgent: drug rash with swelling (site: face structure)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
  )
)

(system_priority_evaluation
  "Urgent: drug rash with swelling (site: tongue structure)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")))
  )
)

(system_priority_evaluation
  "Urgent: drug rash with difficulty breathing"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (or (clinical_finding (snomed_concept "Difficulty breathing" "finding"))
        (clinical_finding (snomed_concept "Dyspnea" "finding")))
  )
)
;; Shock¹/SBP < 80, as the page writes it. Shock is the recorded finding or the probable diagnosis
;; from footnote 1's signs (pages 16, 18, 30).
(system_priority_evaluation
  "Urgent: drug rash with shock"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (active (condition (snomed_concept "Shock" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: drug rash with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: drug rash with body temperature ≥ 38 °C"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
  )
)

(system_priority_evaluation
  "Urgent: drug rash with abdominal pain"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: drug rash with vomiting or diarrhoea"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (or (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
        (clinical_finding (snomed_concept "Diarrhea" "finding")))
  )
)

(system_priority_evaluation
  "Urgent: drug rash involving mouth, eyes or genitals"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder") (finding_site (snomed_concept "Mouth region structure" "body structure")))
        (clinical_finding (snomed_concept "Eruption caused by drug" "disorder") (finding_site (snomed_concept "Eye region structure" "body structure")))
        (clinical_finding (snomed_concept "Eruption caused by drug" "disorder") (finding_site (snomed_concept "Genital structure" "body structure"))))
  )
)

(system_priority_evaluation
  "Urgent: drug rash with blisters, peeling or raw areas"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (or (clinical_finding (snomed_concept "Blister of skin" "disorder"))
        (clinical_finding (snomed_concept "Peeling of skin" "finding"))
        (clinical_finding (snomed_concept "Denuded skin" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: drug rash with jaundice"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (clinical_finding (snomed_concept "Jaundice" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: drug rash with unwell, malaise, fatigue or body pain"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (or (clinical_finding (snomed_concept "Malaise" "finding"))
        (clinical_finding (snomed_concept "Fatigue" "finding"))
        (clinical_finding (snomed_concept "Generalized aches and pains" "finding")))
  )
)
;; Footnote 2 markers of severity (review step → "Give urgent attention as above"): BP < 90/60
(system_priority_evaluation
  "Urgent: drug rash with BP < 90/60"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Eruption caused by drug" "disorder"))
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") possible)
        (diagnosis (snomed_concept "Eruption caused by drug" "disorder") probable))
    (or (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
        (< (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60))
  )
)
