;; Page 63 - Genital symptoms in a man
;; Red box: only the findings that make each diagnosis possible, or are a stand-alone sign, are asked
;; here. Torsion of testicle and paraphimosis each bring their own follow-up questions:
;;   scrotal swelling/pain -> torsion possible -> "Check for torsion of testicle"
;;   foreskin retracted and cannot be reduced -> paraphimosis possible -> "Check for paraphimosis"
;; Prolonged erection (priapism) is a stand-alone sign and stays in the first list.
(task
  "Check for urgent genital symptoms in a man"
  adult
  (or (clinical_finding (snomed_concept "Male genitalia finding" "finding"))
      (clinical_finding (snomed_concept "Urethral discharge" "finding"))
      (clinical_finding (finding_site (snomed_concept "Scrotal structure" "body structure"))))
  (check_for
    ;; Scrotal swelling/pain: torsion of testicle possible
    (clinical_finding (snomed_concept "Swelling of scrotum" "finding"))
    (clinical_finding (snomed_concept "Pain in scrotum" "finding"))

    ;; Foreskin retracted over glans and unable to be pulled back: paraphimosis possible
    (clinical_finding (snomed_concept "Fixed, retracted foreskin" "finding"))

    ;; Prolonged erection > 4 hours: priapism likely
    (clinical_finding (snomed_concept "Prolonged erection of penis" "finding"))

    ;; Approach: painless lump (exclude testicular cancer), inflamed glans (balanitis)
    (clinical_finding (snomed_concept "Mass of scrotum" "finding") (qualifier (snomed_concept "Painless" "qualifier value")))
    (clinical_finding (snomed_concept "Mass of testicle" "finding") (qualifier (snomed_concept "Painless" "qualifier value")))
    (clinical_finding (snomed_concept "Inflammatory morphology" "morphologic abnormality") (finding_site (snomed_concept "Glans penis structure" "body structure")))
  )
)
;; Red box bullet 1: "Scrotal swelling/pain with any of: sudden severe pain, affected testicle
;; higher/rotated, preceding trauma/strenuous activity: torsion of testicle likely"
(task
  "Check for torsion of testicle"
  adult
  (diagnosis (snomed_concept "Torsion of testis" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Pain in scrotum" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Testicle out of place" "finding"))
    (clinical_finding (snomed_concept "Testes - transverse lie" "finding"))
    (clinical_finding (snomed_concept "Traumatic injury" "disorder"))
    (clinical_finding (snomed_concept "Injury of scrotum" "disorder"))
    (clinical_finding (snomed_concept "Injury of testis" "disorder"))
    (clinical_finding (snomed_concept "Overexertion and strenuous movements" "event"))
  )
  ;; None of these means torsion of testicle is improbable
  rules_out_diagnosis
)
;; Red box bullet 2: "Foreskin retracted over glans and unable to be pulled back to normal position
;; (reduced) with swollen and very painful glans: paraphimosis likely"
(task
  "Check for paraphimosis"
  adult
  (diagnosis (snomed_concept "Paraphimosis" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Glans penis structure" "body structure")))
    (clinical_finding (snomed_concept "Pain" "finding") (finding_site (snomed_concept "Glans penis structure" "body structure")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
  ;; Neither swollen nor very painful glans means paraphimosis is improbable
  rules_out_diagnosis
)
(system_diagnosis_rule
  "Diagnose possible torsion of testis from scrotal swelling or pain"
  (diagnosis
    (snomed_concept "Torsion of testis" "disorder")
    possible
  )
  adult
  (or (clinical_finding (snomed_concept "Swelling of scrotum" "finding"))
      (clinical_finding (snomed_concept "Pain in scrotum" "finding")))
)
(system_diagnosis_rule
  "Diagnose probable torsion of testis (genital symptoms in a man)"
  (diagnosis
    (snomed_concept "Torsion of testis" "disorder")
    probable
  )
  adult
  (and
    (or (clinical_finding (snomed_concept "Swelling of scrotum" "finding"))
        (clinical_finding (snomed_concept "Pain in scrotum" "finding")))
    (or (clinical_finding (snomed_concept "Pain in scrotum" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
        (clinical_finding (snomed_concept "Testicle out of place" "finding"))
        (clinical_finding (snomed_concept "Testes - transverse lie" "finding"))
        (clinical_finding (snomed_concept "Traumatic injury" "disorder"))
        (clinical_finding (snomed_concept "Injury of scrotum" "disorder"))
        (clinical_finding (snomed_concept "Injury of testis" "disorder"))
        (clinical_finding (snomed_concept "Overexertion and strenuous movements" "event")))
  )
)
(system_diagnosis_rule
  "Diagnose possible paraphimosis from retracted foreskin"
  (diagnosis
    (snomed_concept "Paraphimosis" "disorder")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Fixed, retracted foreskin" "finding"))
)
(system_diagnosis_rule
  "Diagnose probable paraphimosis (genital symptoms in a man)"
  (diagnosis
    (snomed_concept "Paraphimosis" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Fixed, retracted foreskin" "finding"))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Glans penis structure" "body structure")))
    (clinical_finding (snomed_concept "Pain" "finding") (finding_site (snomed_concept "Glans penis structure" "body structure")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable priapism (genital symptoms in a man)"
  (diagnosis
    (snomed_concept "Priapism" "disorder")
    probable
  )
  adult
  ;; "> 4 hours": the database accepts only >= and <= in onset comparisons
  (and
    (clinical_finding (snomed_concept "Prolonged erection of penis" "finding"))
    (>= (onset (clinical_finding (snomed_concept "Prolonged erection of penis" "finding"))) (time_ago 4 hours))
  )
)
(system_diagnosis_rule
  "Diagnose probable male urethritis syndrome (genital symptoms in a man)"
  (diagnosis
    (snomed_concept "Urethritis" "disorder")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Urethral discharge" "finding"))
)
(system_diagnosis_rule
  "Diagnose probable balanitis/balanoposthitis (genital symptoms in a man)"
  (diagnosis
    (snomed_concept "Balanitis" "disorder")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Inflammatory morphology" "morphologic abnormality") (finding_site (snomed_concept "Glans penis structure" "body structure")))
)
(system_diagnosis_rule
  "Diagnose possible testicular cancer (painless scrotal lump)"
  (diagnosis
    (snomed_concept "Malignant neoplasm of testis" "disorder")
    possible
  )
  adult
  (or (clinical_finding (snomed_concept "Mass of scrotum" "finding") (qualifier (snomed_concept "Painless" "qualifier value")))
      (clinical_finding (snomed_concept "Mass of testicle" "finding") (qualifier (snomed_concept "Painless" "qualifier value"))))
)

(system_priority_evaluation
  "Urgent: genital symptoms in a man with torsion of testicle likely"
  adult
  Urgent
  (active (condition (snomed_concept "Torsion of testis" "disorder")))
)

(system_priority_evaluation
  "Urgent: genital symptoms in a man with paraphimosis likely"
  adult
  Urgent
  (active (condition (snomed_concept "Paraphimosis" "disorder")))
)

(system_priority_evaluation
  "Urgent: genital symptoms in a man with priapism likely"
  adult
  Urgent
  (active (condition (snomed_concept "Priapism" "disorder")))
)
