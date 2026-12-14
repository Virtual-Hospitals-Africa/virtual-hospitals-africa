;; Page 73 - Abnormal vaginal bleeding
;; Red box: stand-alone signs, asked in the first list. Each pointer is a hand-off: pregnant -> 177,
;; recent delivery -> 182 (Postpartum state is its trigger), recent TOP -> 176, sexual assault -> 32
;; (Sexual assault is its trigger). Pallor's companions are asked only once pallor is present.
(task
  "Check for urgent abnormal vaginal bleeding conditions"
  adult
  (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
    (clinical_finding (snomed_concept "Postpartum state" "finding"))
    (clinical_finding (snomed_concept "Miscarriage" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
    (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))

    (clinical_finding (snomed_concept "Shock" "disorder"))

    (clinical_finding (snomed_concept "Pallor of skin of face" "finding"))

    ;; Sexual assault and/or rape (Rape is a descendant)
    (clinical_finding (snomed_concept "Sexual assault" "event"))
  )
)
;; "Pallor with pulse >= 100, respiratory rate >= 30, dizziness/weakness or chest pain": pulse and RR
;; are vitals, dizziness is a common symptom and chest pain a warning sign, so only weakness is asked
(task
  "Check for weakness with pallor in abnormal vaginal bleeding"
  adult
  (and (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
       (clinical_finding (snomed_concept "Pallor of skin of face" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Asthenia" "finding"))
  )
)
;; Red box: "Give urgent attention to the patient with vaginal bleeding and any of: ..."
;; "Hb < 6" cannot be expressed (no haemoglobin observable/unit); see remaining-questions.
(system_priority_evaluation
  "Urgent: abnormal vaginal bleeding with pregnancy"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: abnormal vaginal bleeding with postpartum state"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
    (clinical_finding (snomed_concept "Postpartum state" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: abnormal vaginal bleeding with miscarriage (recent)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
    (clinical_finding (snomed_concept "Miscarriage" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: abnormal vaginal bleeding with induced termination of pregnancy (recent)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
    (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)
;; Shock/SBP < 80, as written on this page
(system_priority_evaluation
  "Urgent: abnormal vaginal bleeding with shock"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
    (clinical_finding (snomed_concept "Shock" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: abnormal vaginal bleeding with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)
;; Pallor with pulse >= 100, respiratory rate >= 30, dizziness/weakness or chest pain
(system_priority_evaluation
  "Urgent: abnormal vaginal bleeding with pallor of skin of face and pulse, function ≥ 100 bpm or respiratory rate ≥ 30 bpm …"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
    (clinical_finding (snomed_concept "Pallor of skin of face" "finding"))
    (or
      (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
      (>= (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
      (clinical_finding (snomed_concept "Dizziness" "finding"))
      (clinical_finding (snomed_concept "Asthenia" "finding"))
      (clinical_finding (snomed_concept "Chest pain" "finding"))
    )
  )
)

;; Sexual assault and/or rape (Rape is a descendant of Sexual assault)
(system_priority_evaluation
  "Urgent: abnormal vaginal bleeding with sexual assault and/or rape"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
    (clinical_finding (snomed_concept "Sexual assault" "event"))
  )
)
