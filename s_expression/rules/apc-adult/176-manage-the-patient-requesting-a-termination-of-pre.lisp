;; Page 176 - Manage the patient requesting a termination of pregnancy (TOP)
;; Triage logic is the lower part of the page: "Review the patient who had a TOP within the past 14 days".
;; The upper part (requesting a TOP: comorbidity referral, gestation routing, regimens) is management only.
;; See 176-manage-the-patient-requesting-a-termination-of-pre-flowchart.md.
;; The review is a Yes/No chain: Q1 (red-box signs) first; Q2 (incomplete TOP) only on Q1 = No.
;; The adnexal mass's companions (closed cervix, small uterus) are asked only once a mass is found.
(task
  "Check for complications after a termination of pregnancy"
  adult
  (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
  (check_for
    ;; Q1: adnexal mass, guarding/rebound abdominal tenderness, foul-smelling discharge
    ;; (temperature, SBP, pulse and respiratory rate are vitals)
    (clinical_finding (snomed_concept "Mass of uterine adnexa" "finding"))
    (clinical_finding (snomed_concept "Abdominal guarding" "finding"))
    (clinical_finding (snomed_concept "Rebound tenderness" "finding"))
    (clinical_finding (snomed_concept "Offensive vaginal discharge" "finding"))
  )
)
;; Q1: "adnexal mass (closed cervix and small uterus)"; red box: "If adnexal mass, ectopic pregnancy likely"
(task
  "Check for ectopic pregnancy after a termination of pregnancy"
  adult
  (and (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
       (clinical_finding (snomed_concept "Mass of uterine adnexa" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Cervical os closed" "finding"))
    (clinical_finding (snomed_concept "Small uterus" "finding"))
  )
)
;; Q1 = No: "Is there an enlarged uterus or open cervical os with bleeding/products of conception visible?"
(task
  "Check for incomplete termination of pregnancy"
  adult
  (and (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
       (no (clinical_finding (snomed_concept "Mass of uterine adnexa" "finding")))
       (no (clinical_finding (snomed_concept "Abdominal guarding" "finding")))
       (no (clinical_finding (snomed_concept "Rebound tenderness" "finding")))
       (no (clinical_finding (snomed_concept "Offensive vaginal discharge" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Enlarged uterus" "finding"))
    (clinical_finding (snomed_concept "Cervical os open" "finding"))
    (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
    (clinical_finding (snomed_concept "Products of conception at uterine os cervix" "finding"))
    (clinical_finding (snomed_concept "Products of conception in vagina" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose possible ectopic pregnancy from adnexal mass after a termination of pregnancy"
  (diagnosis
    (snomed_concept "Ectopic pregnancy" "disorder")
    possible
  )
  adult
  ;; Red box: "If adnexal mass, ectopic pregnancy likely"; probable once the cervix is closed and the uterus small
  (and
    (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
    (clinical_finding (snomed_concept "Mass of uterine adnexa" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable ectopic pregnancy after a termination of pregnancy"
  (diagnosis
    (snomed_concept "Ectopic pregnancy" "disorder")
    probable
  )
  adult
  ;; Red box: "If adnexal mass, ectopic pregnancy likely", with the question's "(closed cervix and small uterus)"
  (and
    (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
    (clinical_finding (snomed_concept "Mass of uterine adnexa" "finding"))
    (clinical_finding (snomed_concept "Cervical os closed" "finding"))
    (clinical_finding (snomed_concept "Small uterus" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable incomplete termination of pregnancy"
  (diagnosis
    (snomed_concept "Incomplete induced termination of pregnancy" "disorder")
    probable
  )
  adult
  ;; "Is there an enlarged uterus or open cervical os with bleeding/products of conception visible? Yes to either, incomplete TOP likely."
  (and
    (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
    (or
      (clinical_finding (snomed_concept "Enlarged uterus" "finding"))
      (and
        (clinical_finding (snomed_concept "Cervical os open" "finding"))
        (or
          (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
          (clinical_finding (snomed_concept "Products of conception at uterine os cervix" "finding"))
          (clinical_finding (snomed_concept "Products of conception in vagina" "finding"))
        )
      )
    )
  )
)

(system_priority_evaluation
  "Urgent: complications within 14 days of a termination of pregnancy: mass of uterine adnexa and cervical os closed and small uterus"
  adult
  Urgent
  (and
    (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
    (clinical_finding (snomed_concept "Mass of uterine adnexa" "finding"))
    (clinical_finding (snomed_concept "Cervical os closed" "finding"))
    (clinical_finding (snomed_concept "Small uterus" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: complications within 14 days of a termination of pregnancy: abdominal guarding"
  adult
  Urgent
  (and
    (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
    (clinical_finding (snomed_concept "Abdominal guarding" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: complications within 14 days of a termination of pregnancy: rebound tenderness"
  adult
  Urgent
  (and
    (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
    (clinical_finding (snomed_concept "Rebound tenderness" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: complications within 14 days of a termination of pregnancy: offensive vaginal discharge"
  adult
  Urgent
  (and
    (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
    (clinical_finding (snomed_concept "Offensive vaginal discharge" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: complications within 14 days of a termination of pregnancy: body temperature ≥ 38 °C"
  adult
  Urgent
  (and
    (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
  )
)

(system_priority_evaluation
  "Urgent: complications within 14 days of a termination of pregnancy: systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: complications within 14 days of a termination of pregnancy: pulse, function ≥ 100 bpm"
  adult
  Urgent
  (and
    (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
    (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
  )
)

(system_priority_evaluation
  "Urgent: complications within 14 days of a termination of pregnancy: respiratory rate ≥ 30 bpm"
  adult
  Urgent
  (and
    (<= (onset (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder"))) (time_ago 14 days))
    (>= (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
  )
)
