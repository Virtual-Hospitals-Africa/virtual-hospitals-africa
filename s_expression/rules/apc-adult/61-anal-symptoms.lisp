;; Page 61 - Anal symptoms
(task
  "Check for urgent anal symptom conditions"
  adult
  (clinical_finding (snomed_concept "Anal finding" "finding"))
  (check_for
    ;; Red box: extremely painful lump on anus
    (clinical_finding (snomed_concept "Perianal lump" "finding"))
    (clinical_finding (snomed_concept "Anal pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    ;; Red box: unable to pass stool because of anal symptoms
    (clinical_finding (snomed_concept "Does not defecate" "finding"))

    ;; Approach: painless bleeding, passing mucus or tenesmus -> treat for sexually transmitted proctitis
    (clinical_finding (snomed_concept "Painless rectal bleeding" "finding"))
    (clinical_finding (snomed_concept "Mucus in stool" "finding"))
    (clinical_finding (snomed_concept "Tenesmus of anus and/or rectum" "finding"))

    ;; Examine anal area: suspected worms (a Yes asks the pinworm question)
    (clinical_finding (snomed_concept "Worms in stool" "finding"))
  )
)
;; Suspected worms: "Is worm flat and white with worm segments?" No -> "If worm is thin and white,
;; with anal itch worse at night, pinworm likely". Asked only once worms are recorded.
(task
  "Check for pinworm in suspected worms"
  adult
  (clinical_finding (snomed_concept "Worms in stool" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Pruritus ani" "disorder") (qualifier (snomed_concept "Night time" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable sexually transmitted proctitis from anal symptoms"
  (diagnosis
    (snomed_concept "Infective proctitis" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Anal finding" "finding"))
    (or (clinical_finding (snomed_concept "Painless rectal bleeding" "finding"))
        (clinical_finding (snomed_concept "Mucus in stool" "finding"))
        (clinical_finding (snomed_concept "Tenesmus of anus and/or rectum" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable pinworm from anal itch at night"
  (diagnosis
    (snomed_concept "Enterobiasis" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Worms in stool" "finding"))
    (clinical_finding (snomed_concept "Pruritus ani" "disorder") (qualifier (snomed_concept "Night time" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: anal symptoms with extremely painful lump or unable to pass stool: perianal lump and anal pain (severe)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Anal finding" "finding"))
    (clinical_finding (snomed_concept "Perianal lump" "finding"))
    (clinical_finding (snomed_concept "Anal pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: anal symptoms with extremely painful lump or unable to pass stool: does not defecate"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Anal finding" "finding"))
    (clinical_finding (snomed_concept "Does not defecate" "finding"))
  )
)
