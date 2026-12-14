;; Page 64 - Abnormal vaginal discharge
;; Red box: stand-alone signs, asked in the first list. The peritonitis signs are examined only
;; when there is abdominal pain (a warning sign, already recorded).
;; Approach: a Yes/No tree opened by "Has patient been sexually active in the last 3 months?".
;; Each question is its own task, opened by the answer before it, so the health worker is never
;; asked a question the tree would have skipped.
(task
  "Check for abnormal vaginal discharge findings"
  adult
  (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
  (check_for
    ;; Recent delivery/TOP/miscarriage (a Yes opens page 182 or page 176)
    (clinical_finding (snomed_concept "Postpartum state" "finding"))
    (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
    (clinical_finding (snomed_concept "Miscarriage" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))

    ;; Pregnant or missed/overdue period (pregnancy is also asked in the brief history)
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
    (clinical_finding (snomed_concept "Missed period" "finding"))

    ;; Abnormal vaginal bleeding (a Yes opens page 73), shock, abdominal mass
    (clinical_finding (snomed_concept "Abnormal vaginal bleeding" "finding"))
    (clinical_finding (snomed_concept "Shock" "disorder"))
    (clinical_finding (snomed_concept "Abdominal mass" "finding"))

    ;; Approach: has patient been sexually active in the last 3 months?
    (clinical_finding (snomed_concept "Sexually active" "finding"))
  )
)
;; Red box: "Peritonitis (guarding, rigidity, rebound tenderness)"
(task
  "Check for peritonitis in vaginal discharge with abdominal pain"
  adult
  (and (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
       (clinical_finding (snomed_concept "Abdominal pain" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Abdominal guarding" "finding"))
    (clinical_finding (snomed_concept "Abdominal rigidity" "finding"))
    (clinical_finding (snomed_concept "Rebound tenderness" "finding"))
  )
)
;; Sexually active = Yes: "is there lower abdominal pain or pain on moving the cervix?"
(task
  "Check for lower abdominal pain or cervical motion pain in vaginal discharge"
  adult
  (and (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
       (clinical_finding (snomed_concept "Sexually active" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Lower abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Pain on movement of cervix" "finding"))
  )
)
;; Sexually active = Yes, No to both: treat for cervicitis; "if discharge itchy, curd-like or vulva
;; red, scratched or inflamed: add treatment for vaginal candidiasis"
(task
  "Check for vaginal candidiasis with cervicitis"
  adult
  (and (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
       (clinical_finding (snomed_concept "Sexually active" "finding"))
       (no (clinical_finding (snomed_concept "Lower abdominal pain" "finding")))
       (no (clinical_finding (snomed_concept "Pain on movement of cervix" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Pruritus of vagina" "disorder"))
    (clinical_finding (snomed_concept "Erythema of vulva" "disorder"))
    (clinical_finding (snomed_concept "Scratch marks" "finding") (finding_site (snomed_concept "Vulval structure" "body structure")))
    (clinical_finding (snomed_concept "Inflammation of vulva" "disorder"))
  )
)
;; Sexually active = No: "is discharge curd-like or are vulva red, scratched or inflamed?"
(task
  "Check vulva in vaginal discharge, not sexually active"
  adult
  (and (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
       (no (clinical_finding (snomed_concept "Sexually active" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Erythema of vulva" "disorder"))
    (clinical_finding (snomed_concept "Scratch marks" "finding") (finding_site (snomed_concept "Vulval structure" "body structure")))
    (clinical_finding (snomed_concept "Inflammation of vulva" "disorder"))
  )
)
;; Sexually active = No, vulva not red/scratched/inflamed: treat for BV, then "perform vaginal and
;; speculum examinations: is there pain on moving the cervix?"
(task
  "Check for cervical motion pain in bacterial vaginosis"
  adult
  (and (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
       (no (clinical_finding (snomed_concept "Sexually active" "finding")))
       (no (clinical_finding (snomed_concept "Erythema of vulva" "disorder")))
       (no (clinical_finding (snomed_concept "Scratch marks" "finding") (finding_site (snomed_concept "Vulval structure" "body structure"))))
       (no (clinical_finding (snomed_concept "Inflammation of vulva" "disorder"))))
  (check_for
    (clinical_finding (snomed_concept "Pain on movement of cervix" "finding"))
  )
)
;; ... pain on moving the cervix = No: "is there cervical redness/swelling/discharge?"
(task
  "Check for cervicitis in bacterial vaginosis"
  adult
  (and (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
       (no (clinical_finding (snomed_concept "Sexually active" "finding")))
       (no (clinical_finding (snomed_concept "Erythema of vulva" "disorder")))
       (no (clinical_finding (snomed_concept "Scratch marks" "finding") (finding_site (snomed_concept "Vulval structure" "body structure"))))
       (no (clinical_finding (snomed_concept "Inflammation of vulva" "disorder")))
       (no (clinical_finding (snomed_concept "Pain on movement of cervix" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Erythema" "finding") (finding_site (snomed_concept "Cervix uteri structure" "body structure")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Cervix uteri structure" "body structure")))
    (clinical_finding (snomed_concept "Cervical discharge" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable LAP syndrome (vaginal discharge)"
  (diagnosis
    (snomed_concept "Female pelvic inflammatory disease" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Pain on movement of cervix" "finding"))
    (or
      ;; Sexually active → lower abdominal pain or pain on moving cervix → pain on moving cervix = Yes
      (clinical_finding (snomed_concept "Sexually active" "finding"))
      ;; Not sexually active → no curd-like/vulval signs → BV → speculum: pain on moving cervix = Yes
      (and (no (clinical_finding (snomed_concept "Sexually active" "finding")))
           (no (clinical_finding (snomed_concept "Erythema of vulva" "disorder")))
           (no (clinical_finding (snomed_concept "Scratch marks" "finding") (finding_site (snomed_concept "Vulval structure" "body structure"))))
           (no (clinical_finding (snomed_concept "Inflammation of vulva" "disorder"))))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable cervicitis (vaginal discharge)"
  (diagnosis
    (snomed_concept "Inflammation of cervix" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (or
      ;; Sexually active, no to both lower abdominal pain and pain on moving cervix
      (and (clinical_finding (snomed_concept "Sexually active" "finding"))
           (no (clinical_finding (snomed_concept "Lower abdominal pain" "finding")))
           (no (clinical_finding (snomed_concept "Pain on movement of cervix" "finding"))))
      ;; Not sexually active → BV path → no pain on moving cervix → cervical redness/swelling/discharge
      (and (no (clinical_finding (snomed_concept "Sexually active" "finding")))
           (no (clinical_finding (snomed_concept "Erythema of vulva" "disorder")))
           (no (clinical_finding (snomed_concept "Scratch marks" "finding") (finding_site (snomed_concept "Vulval structure" "body structure"))))
           (no (clinical_finding (snomed_concept "Inflammation of vulva" "disorder")))
           (no (clinical_finding (snomed_concept "Pain on movement of cervix" "finding")))
           (or (clinical_finding (snomed_concept "Erythema" "finding") (finding_site (snomed_concept "Cervix uteri structure" "body structure")))
               (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Cervix uteri structure" "body structure")))
               (clinical_finding (snomed_concept "Cervical discharge" "finding"))))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable bacterial vaginosis (vaginal discharge)"
  (diagnosis
    (snomed_concept "Bacterial vaginosis" "disorder")
    probable
  )
  adult
  ;; Not sexually active, discharge not curd-like and vulva not red, scratched or inflamed
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (no (clinical_finding (snomed_concept "Sexually active" "finding")))
    (no (clinical_finding (snomed_concept "Erythema of vulva" "disorder")))
    (no (clinical_finding (snomed_concept "Scratch marks" "finding") (finding_site (snomed_concept "Vulval structure" "body structure"))))
    (no (clinical_finding (snomed_concept "Inflammation of vulva" "disorder")))
  )
)
(system_diagnosis_rule
  "Diagnose probable vaginal candidiasis (vaginal discharge)"
  (diagnosis
    (snomed_concept "Candidiasis of vagina" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (or
      ;; Not sexually active: curd-like (no SNOMED concept) or vulva red, scratched or inflamed
      (and (no (clinical_finding (snomed_concept "Sexually active" "finding")))
           (or (clinical_finding (snomed_concept "Erythema of vulva" "disorder"))
               (clinical_finding (snomed_concept "Scratch marks" "finding") (finding_site (snomed_concept "Vulval structure" "body structure")))
               (clinical_finding (snomed_concept "Inflammation of vulva" "disorder"))))
      ;; Sexually active, no to both → cervicitis, plus itchy/curd-like discharge or vulva red, scratched or inflamed
      (and (clinical_finding (snomed_concept "Sexually active" "finding"))
           (no (clinical_finding (snomed_concept "Lower abdominal pain" "finding")))
           (no (clinical_finding (snomed_concept "Pain on movement of cervix" "finding")))
           (or (clinical_finding (snomed_concept "Pruritus of vagina" "disorder"))
               (clinical_finding (snomed_concept "Erythema of vulva" "disorder"))
               (clinical_finding (snomed_concept "Scratch marks" "finding") (finding_site (snomed_concept "Vulval structure" "body structure")))
               (clinical_finding (snomed_concept "Inflammation of vulva" "disorder"))))
    )
  )
)
(system_diagnosis_rule
  "Diagnose possible UTI (vaginal discharge, lower abdominal pain)"
  (diagnosis
    (snomed_concept "Urinary tract infectious disease" "disorder")
    possible
  )
  adult
  ;; Sexually active, lower abdominal pain, no pain on moving cervix → Assess for UTI → 69
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Sexually active" "finding"))
    (clinical_finding (snomed_concept "Lower abdominal pain" "finding"))
    (no (clinical_finding (snomed_concept "Pain on movement of cervix" "finding")))
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with recent delivery"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Postpartum state" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with induced termination of pregnancy (recent)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with miscarriage (recent)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Miscarriage" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with pregnancy"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with missed or overdue period"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Missed period" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with abnormal vaginal bleeding"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Abnormal vaginal bleeding" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with body temperature ≥ 38 °C"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with pulse, function > 100 bpm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (> (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with shock"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Shock" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with abdominal mass"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Abdominal mass" "finding"))
  )
)
;; Peritonitis diagnosed elsewhere (pages 56, 57) or by its signs below
(system_priority_evaluation
  "Urgent: vaginal discharge with peritonitis"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (active (condition (snomed_concept "Peritonitis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with abdominal guarding"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Abdominal guarding" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with abdominal rigidity"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Abdominal rigidity" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: vaginal discharge with rebound tenderness"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Vaginal discharge" "finding"))
    (clinical_finding (snomed_concept "Rebound tenderness" "finding"))
  )
)
