;; Page 54 - Gum/teeth symptoms
;; Red box items that need a key finding first are asked only once it is Yes: the swelling questions
;; once temperature is >= 38 °C, and the "felt without touching / wakes at night" questions once there
;; is tooth pain.
(task
  "Check for urgent gum/teeth conditions"
  adult
  (or (clinical_finding (snomed_concept "Tooth finding" "finding"))
      (clinical_finding (snomed_concept "Gingivae finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure"))))
  (check_for
    ;; Red box: unable to eat or drink
    (clinical_finding (snomed_concept "Unable to eat" "finding"))
    (clinical_finding (snomed_concept "Unable to drink" "finding"))
  )
)
;; Red box: "Temperature >= 38°C and swelling of face/jaw/next to tooth"
(task
  "Check for facial or jaw swelling in gum/teeth symptoms with fever"
  adult
  (and (or (clinical_finding (snomed_concept "Tooth finding" "finding"))
           (clinical_finding (snomed_concept "Gingivae finding" "finding"))
           (clinical_finding (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure"))))
       (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
  (check_for
    (clinical_finding (snomed_concept "Facial swelling" "finding"))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Jaw region structure" "body structure")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure")))
  )
)
;; Approach: "Is there tooth pain, red or bleeding/enlarged gums? Look in mouth"
(task
  "Check for causes of gum/teeth symptoms"
  adult
  (or (clinical_finding (snomed_concept "Tooth finding" "finding"))
      (clinical_finding (snomed_concept "Gingivae finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure"))))
  (check_for
    ;; Tooth pain (a Yes asks the red-box pain questions and the dental abscess signs)
    (clinical_finding (snomed_concept "Toothache" "finding"))

    ;; Dental caries: staining, holes/pits, missing teeth
    (clinical_finding (snomed_concept "Staining of tooth" "disorder"))
    (clinical_finding (snomed_concept "Cavity" "morphologic abnormality") (finding_site (snomed_concept "Tooth structure" "body structure")))
    (clinical_finding (snomed_concept "Tooth absent" "finding"))

    ;; Gum problem: gums red/bleeding or enlarged
    (clinical_finding (snomed_concept "Gingival erythema" "disorder"))
    (clinical_finding (snomed_concept "Bleeding gums" "finding"))
    (clinical_finding (snomed_concept "Gingival enlargement" "disorder"))
  )
)
;; Tooth pain: red box "felt without touching tooth/gum or that wakes patient at night", and
;; dental abscess "previous/current tooth pain with pus in mouth, swelling next to tooth"
(task
  "Check tooth pain for urgent features and dental abscess"
  adult
  (clinical_finding (snomed_concept "Toothache" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Toothache" "finding") (qualifier (snomed_concept "Spontaneous" "qualifier value")))
    (clinical_finding (snomed_concept "Toothache" "finding") (qualifier (snomed_concept "Night time" "qualifier value")))
    (clinical_finding (snomed_concept "Pus" "morphologic abnormality") (finding_site (snomed_concept "Oral cavity structure" "body structure")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure")))
  )
)
(system_diagnosis_rule
  "Diagnose probable dental caries (gum/teeth symptoms)"
  (diagnosis
    (snomed_concept "Dental caries" "disorder")
    probable
  )
  adult
  (or (clinical_finding (snomed_concept "Staining of tooth" "disorder"))
      (clinical_finding (snomed_concept "Cavity" "morphologic abnormality") (finding_site (snomed_concept "Tooth structure" "body structure")))
      (clinical_finding (snomed_concept "Tooth absent" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable gum problem (gum/teeth symptoms)"
  (diagnosis
    (snomed_concept "Gingival disease" "disorder")
    probable
  )
  adult
  (or (clinical_finding (snomed_concept "Gingival erythema" "disorder"))
      (clinical_finding (snomed_concept "Bleeding gums" "finding"))
      (clinical_finding (snomed_concept "Gingival enlargement" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose probable dental abscess (gum/teeth symptoms)"
  (diagnosis
    (snomed_concept "Dental abscess" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Toothache" "finding"))
       (clinical_finding (snomed_concept "Pus" "morphologic abnormality") (finding_site (snomed_concept "Oral cavity structure" "body structure")))
       (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure")))
  )
)

(system_priority_evaluation
  "Urgent: gum/teeth symptoms with body temperature ≥ 38 °C and facial swelling or swelling (site: jaw region structure) …"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Tooth finding" "finding"))
        (clinical_finding (snomed_concept "Gingivae finding" "finding"))
        (clinical_finding (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure"))))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
    (or (clinical_finding (snomed_concept "Facial swelling" "finding"))
        (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Jaw region structure" "body structure")))
        (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure"))))
  )
)

(system_priority_evaluation
  "Urgent: gum/teeth symptoms with unable to eat"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Tooth finding" "finding"))
        (clinical_finding (snomed_concept "Gingivae finding" "finding"))
        (clinical_finding (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure"))))
    (clinical_finding (snomed_concept "Unable to eat" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: gum/teeth symptoms with unable to drink"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Tooth finding" "finding"))
        (clinical_finding (snomed_concept "Gingivae finding" "finding"))
        (clinical_finding (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure"))))
    (clinical_finding (snomed_concept "Unable to drink" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: gum/teeth symptoms with toothache (spontaneous)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Tooth finding" "finding"))
        (clinical_finding (snomed_concept "Gingivae finding" "finding"))
        (clinical_finding (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure"))))
    (clinical_finding (snomed_concept "Toothache" "finding") (qualifier (snomed_concept "Spontaneous" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: gum/teeth symptoms with toothache (night time)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Tooth finding" "finding"))
        (clinical_finding (snomed_concept "Gingivae finding" "finding"))
        (clinical_finding (finding_site (snomed_concept "Tooth, gum, and/or supporting structure" "body structure"))))
    (clinical_finding (snomed_concept "Toothache" "finding") (qualifier (snomed_concept "Night time" "qualifier value")))
  )
)
