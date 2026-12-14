;; Page 42 - Lump/swelling in neck, axilla or groin
;; See 42-lump-swelling-in-neck-axilla-or-groin-flowchart.md. The first task asks where the lump is
;; (and the two "above" discriminators that apply to every site); each site then opens its own
;; questions, and a likely hernia opens the red box's incarceration questions.
(task
  "Check for causes of lump/swelling in neck, axilla or groin"
  adult
  (clinical_finding (snomed_concept "Mass of body region" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Mass of neck" "finding"))
    (clinical_finding (snomed_concept "Mass of axilla" "finding"))
    (clinical_finding (snomed_concept "Groin mass" "finding"))

    ;; If lump on the skin -> 89
    (clinical_finding (snomed_concept "Mass of skin" "finding"))

    ;; Hidradenitis suppurativa: recurrent abscesses (the sites and pain are asked on a Yes)
    (clinical_finding (snomed_concept "Recurrent abscess" "disorder"))
  )
)
;; Thyroid mass likely if lump in neck that moves up when patient swallows
(task
  "Check for thyroid mass in lump in neck"
  adult
  (clinical_finding (snomed_concept "Mass of neck" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Thyroid gland moves with swallowing" "finding"))
  )
)
;; Lump in groin: inguinal hernia (gets bigger when coughing) and red-box pulsating lump
(task
  "Check for hernia or aneurysm in lump in groin"
  adult
  (clinical_finding (snomed_concept "Groin mass" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Cough impulse of mass present" "finding"))
    ;; Pulsating lump: aneurysm likely
    (clinical_finding (snomed_concept "Groin mass" "finding") (qualifier (snomed_concept "Pulsatile" "qualifier value")))
  )
)
;; Red box: a groin lump that gets bigger (inguinal hernia likely) and any of severe pain, vomiting
;; (a common symptom), no stools or flatus for 24 hours, or cannot be reduced
(task
  "Check for incarcerated or strangulated inguinal hernia"
  adult
  (active (condition (snomed_concept "Inguinal hernia" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Severe pain" "finding"))
    (clinical_finding (snomed_concept "Obstipation" "disorder"))
    (clinical_finding (snomed_concept "Groin mass" "finding") (qualifier (snomed_concept "Irreducible" "qualifier value")))
  )
)
;; Recurrent abscess = Yes: is it a painful abscess in axilla, groin or perineum?
(task
  "Check for painful abscesses in axilla, groin or perineum"
  adult
  (and (clinical_finding (snomed_concept "Mass of body region" "finding"))
       (clinical_finding (snomed_concept "Recurrent abscess" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Abscess of axilla" "disorder"))
    (clinical_finding (snomed_concept "Pain in axilla" "finding"))
    (clinical_finding (snomed_concept "Abscess of groin" "disorder"))
    (clinical_finding (snomed_concept "Inguinal pain" "finding"))
    (clinical_finding (snomed_concept "Abscess of perineum" "disorder"))
    (clinical_finding (snomed_concept "Perineal pain" "finding"))
  )
)
;; Lymphadenopathy work-up: "If contact with a probable/confirmed mpox case ... consider mpox 40".
;; Only the contact is asked: page 40 suspects mpox on contact alone and asks the rest.
(task
  "Check for mpox contact in lymphadenopathy (lump in neck, axilla or groin)"
  adult
  (active (condition (snomed_concept "Lymphadenopathy" "disorder")))
  (check_for
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Monkeypox virus" "organism"))
  )
)
;; Page 42 - Red box: incarcerated/strangulated inguinal hernia likely
(system_diagnosis_rule
  "Diagnose probable incarcerated (irreducible) inguinal hernia, lump in groin"
  (diagnosis
    (snomed_concept "Irreducible inguinal hernia" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Groin mass" "finding"))
    ;; "gets bigger when standing/coughing/passing stool": only the cough impulse has a concept
    (clinical_finding (snomed_concept "Cough impulse of mass present" "finding"))
    (or
      (clinical_finding (snomed_concept "Severe pain" "finding"))
      (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
      ;; "no stools or flatus/wind for past 24 hours"
      (and (clinical_finding (snomed_concept "Obstipation" "disorder"))
           (>= (onset (clinical_finding (snomed_concept "Obstipation" "disorder"))) (time_ago 24 hours)))
      (clinical_finding (snomed_concept "Groin mass" "finding") (qualifier (snomed_concept "Irreducible" "qualifier value")))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable strangulated inguinal hernia, lump in groin"
  (diagnosis
    (snomed_concept "Strangulated inguinal hernia" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Groin mass" "finding"))
    (clinical_finding (snomed_concept "Cough impulse of mass present" "finding"))
    (or
      (clinical_finding (snomed_concept "Severe pain" "finding"))
      (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
      (and (clinical_finding (snomed_concept "Obstipation" "disorder"))
           (>= (onset (clinical_finding (snomed_concept "Obstipation" "disorder"))) (time_ago 24 hours)))
      (clinical_finding (snomed_concept "Groin mass" "finding") (qualifier (snomed_concept "Irreducible" "qualifier value")))
    )
  )
)
;; Page 42 - Red box: pulsating lump, aneurysm likely
(system_diagnosis_rule
  "Diagnose probable aneurysm, pulsating lump in groin"
  (diagnosis
    (snomed_concept "Aneurysm" "disorder")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Groin mass" "finding") (qualifier (snomed_concept "Pulsatile" "qualifier value")))
)
;; Page 42 - Approach (not needing urgent attention)
(system_diagnosis_rule
  "Diagnose probable thyroid mass, lump in neck moving on swallowing"
  (diagnosis
    (snomed_concept "Mass of thyroid gland" "finding")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Mass of neck" "finding"))
    (clinical_finding (snomed_concept "Thyroid gland moves with swallowing" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable inguinal hernia, lump in groin"
  (diagnosis
    (snomed_concept "Inguinal hernia" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Groin mass" "finding"))
    (clinical_finding (snomed_concept "Cough impulse of mass present" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable hidradenitis suppurativa, recurrent painful abscesses"
  (diagnosis
    (snomed_concept "Hidradenitis suppurativa" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Recurrent abscess" "disorder"))
    (or
      (and (clinical_finding (snomed_concept "Abscess of axilla" "disorder"))
           (clinical_finding (snomed_concept "Pain in axilla" "finding")))
      (and (clinical_finding (snomed_concept "Abscess of groin" "disorder"))
           (clinical_finding (snomed_concept "Inguinal pain" "finding")))
      (and (clinical_finding (snomed_concept "Abscess of perineum" "disorder"))
           (clinical_finding (snomed_concept "Perineal pain" "finding")))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable lymphadenopathy, lump in neck, axilla or groin"
  (diagnosis
    (snomed_concept "Lymphadenopathy" "disorder")
    probable
  )
  adult
  ;; "If none of above": not on the skin, not hidradenitis, and for each site not the site's own
  ;; cause (thyroid for the neck, hernia for the groin)
  (and
    (no (clinical_finding (snomed_concept "Mass of skin" "finding")))
    (no (clinical_finding (snomed_concept "Recurrent abscess" "disorder")))
    (or
      (and (clinical_finding (snomed_concept "Mass of neck" "finding"))
           (no (clinical_finding (snomed_concept "Thyroid gland moves with swallowing" "finding"))))
      (clinical_finding (snomed_concept "Mass of axilla" "finding"))
      (and (clinical_finding (snomed_concept "Groin mass" "finding"))
           (no (clinical_finding (snomed_concept "Cough impulse of mass present" "finding"))))
    )
  )
)
;; Page 42 - Lymphadenopathy work-up: consider mpox. Lymphadenopathy is itself one of the listed
;; features; page 40 suspects mpox on the contact alone, so the rash/lesion is not required here.
(system_diagnosis_rule
  "Diagnose possible mpox in lymphadenopathy (lump in neck, axilla or groin)"
  (diagnosis
    (snomed_concept "Monkeypox" "disorder")
    possible
  )
  adult
  (and
    (active (condition (snomed_concept "Lymphadenopathy" "disorder")))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Monkeypox virus" "organism"))
    ;; contact in the 21 days before symptom onset (approximated as within the last 21 days)
    (<= (onset (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Monkeypox virus" "organism"))) (time_ago 21 days))
  )
)

(system_priority_evaluation
  "Urgent: lump/swelling in groin with incarcerated/strangulated hernia or aneurysm: irreducible inguinal hernia"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Groin mass" "finding"))
    (active (condition (snomed_concept "Irreducible inguinal hernia" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: lump/swelling in groin with incarcerated/strangulated hernia or aneurysm: strangulated inguinal hernia"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Groin mass" "finding"))
    (active (condition (snomed_concept "Strangulated inguinal hernia" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: lump/swelling in groin with incarcerated/strangulated hernia or aneurysm: aneurysm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Groin mass" "finding"))
    (active (condition (snomed_concept "Aneurysm" "disorder")))
  )
)
