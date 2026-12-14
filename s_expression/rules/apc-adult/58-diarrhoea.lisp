;; Page 58 - Diarrhoea
;; This page asks the diarrhoea complaint's questions, including the cholera ones (red box, and
;; page 59's first bullet), and diagnoses cholera; page 59 takes the level of dehydration from there.
;; Overflow diarrhoea and faecal impaction hand off to page 60 (its probable impaction rule).
(task
  "Check for diarrhoea urgent signs and causes"
  adult
  (clinical_finding (snomed_concept "Diarrhea" "finding"))
  (check_for
    ;; Red box: shock or SBP < 80 (SBP from vitals)
    (clinical_finding (snomed_concept "Shock" "disorder"))
    ;; Red box: watery diarrhoea and in a cholera outbreak area in past 5 days: cholera likely
    (clinical_finding (snomed_concept "Diarrhea" "finding") (qualifier (snomed_concept "Watery" "qualifier value")))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Vibrio cholerae" "organism"))

    ;; Thirst, dry mouth or poor skin turgor: dehydration likely
    (clinical_finding (snomed_concept "Increased thirst" "finding"))
    (clinical_finding (snomed_concept "Xerostomia" "finding"))
    (clinical_finding (snomed_concept "Decreased skin turgor" "finding"))

    ;; Diarrhoea <= 2 weeks: blood in the stool?
    (clinical_finding (snomed_concept "Hematochezia" "finding"))

    ;; Who needs a rectal check for impaction: bed-bound comes from the mobility assessment
    ;; (stretcher/immobile) in the vitals
    (clinical_finding (snomed_concept "Seen by palliative care service" "finding"))
  )
)
;; "If history of prolonged constipation followed by watery stool, overflow diarrhoea likely 60":
;; asked only once the stool is watery
(task
  "Check for prolonged constipation in watery diarrhoea"
  adult
  (clinical_finding (snomed_concept "Diarrhea" "finding") (qualifier (snomed_concept "Watery" "qualifier value")))
  (check_for
    (clinical_finding (snomed_concept "Chronic constipation" "disorder"))
  )
)
;; "If > 65 years, bed-bound or receiving palliative care, check for solid immobile bulk of stool in
;; rectum. If present, impaction likely": page 60's probable impaction rule
(task
  "Check rectum for faecal impaction in diarrhoea"
  adult
  (and (clinical_finding (snomed_concept "Diarrhea" "finding"))
       (or (clinical_finding (snomed_concept "Unable to walk" "finding"))
           (clinical_finding (snomed_concept "Bed-ridden" "finding"))
           (clinical_finding (snomed_concept "Seen by palliative care service" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Fullness of rectum due to feces" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable cholera in diarrhoea"
  (diagnosis
    (snomed_concept "Cholera" "disorder")
    probable
  )
  adult
  (and
    ;; In a cholera outbreak area in the past 5 days. "In past 5 days" is not checked: an exposure
    ;; recorded in this encounter is taken as recent (page 59's old rule required an onset, which
    ;; a check_for answer on an exposure may not carry)
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Vibrio cholerae" "organism"))
    (or
      ;; Red box (and page 59): watery diarrhoea (with or without vomiting)
      (clinical_finding (snomed_concept "Diarrhea" "finding") (qualifier (snomed_concept "Watery" "qualifier value")))
      ;; Flowchart: diarrhoea <= 2 weeks, no blood in stool
      (and (<= (onset (clinical_finding (snomed_concept "Diarrhea" "finding"))) (time_ago 2 weeks))
           (no (clinical_finding (snomed_concept "Hematochezia" "finding"))))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable dehydration in diarrhoea"
  (diagnosis
    (snomed_concept "Dehydration" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Diarrhea" "finding"))
    (or (clinical_finding (snomed_concept "Increased thirst" "finding"))
        (clinical_finding (snomed_concept "Xerostomia" "finding"))
        (clinical_finding (snomed_concept "Decreased skin turgor" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable overflow diarrhoea"
  (diagnosis
    (snomed_concept "Chronic constipation with overflow" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Chronic constipation" "disorder"))
    (clinical_finding (snomed_concept "Diarrhea" "finding") (qualifier (snomed_concept "Watery" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable dysentery in diarrhoea"
  (diagnosis
    (snomed_concept "Dysenteric diarrhea" "disorder")
    probable
  )
  adult
  (and
    (<= (onset (clinical_finding (snomed_concept "Diarrhea" "finding"))) (time_ago 2 weeks))
    (clinical_finding (snomed_concept "Hematochezia" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable gastroenteritis in diarrhoea"
  (diagnosis
    (snomed_concept "Inflammation of stomach and intestine" "disorder")
    probable
  )
  adult
  (and
    (<= (onset (clinical_finding (snomed_concept "Diarrhea" "finding"))) (time_ago 2 weeks))
    (no (clinical_finding (snomed_concept "Hematochezia" "finding")))
    (no (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Vibrio cholerae" "organism")))
  )
)

(system_priority_evaluation
  "Urgent: diarrhoea with shock or cholera: shock"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Diarrhea" "finding"))
    (clinical_finding (snomed_concept "Shock" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: diarrhoea with shock or cholera: systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Diarrhea" "finding"))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: diarrhoea with shock or cholera: cholera"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Diarrhea" "finding"))
    (active (condition (snomed_concept "Cholera" "disorder")))
  )
)
