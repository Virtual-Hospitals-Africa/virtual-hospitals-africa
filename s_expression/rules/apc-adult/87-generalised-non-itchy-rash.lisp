;; Page 87 - Generalised non-itchy rash
;; Red box: "Check if the patient needs urgent attention 82" is a pointer only (page 82 owns that logic).
;; See 87-generalised-non-itchy-rash-flowchart.md for the page's branches.
;; Entry: page 82 asks every skin complaint about a generalised rash. This page first asks whether it
;; itches (an itchy one goes to page 84); a No opens the page's questions.
;; Hand-offs: "consider mpox 40" is page 82's possible-mpox rule, from findings already recorded;
;; "consider drug rash 88" is page 88's new-medication question and possible-drug-rash rule, which
;; open on every generalised rash.
(task
  "Check for itch in generalised rash"
  adult
  (clinical_finding (snomed_concept "Generalized rash" "disorder"))
  (check_for
    (clinical_finding (snomed_concept "Itching" "finding"))
  )
)
(task
  "Check for causes of generalised non-itchy rash"
  adult
  (and (clinical_finding (snomed_concept "Generalized rash" "disorder"))
       (no (clinical_finding (snomed_concept "Itching" "finding"))))
  (check_for
    ;; "Check for tick bite (small dark brown/black scab)": tick bite or tick present
    (clinical_finding (snomed_concept "Tick bite" "disorder"))
    (clinical_finding (snomed_concept "Infestation caused by Ixodidae" "disorder"))
    (clinical_finding (snomed_concept "Infestation caused by Argasidae" "disorder"))

    ;; "Test for syphilis 66 and HIV 124": the results open the branches below
    (clinical_finding (snomed_concept "Syphilis titer detected" "finding"))
    (clinical_finding (snomed_concept "Syphilis titer not detected" "finding"))
    (clinical_finding (snomed_concept "Human immunodeficiency virus not detected" "finding"))
  )
)
;; "If tick bite or tick present and headache, temperature >= 38 C or body pain": headache is a common
;; symptom and temperature a vital, so only body pain is asked, and only once a tick is a Yes.
(task
  "Check for body pain in generalised non-itchy rash with tick bite"
  adult
  (and (clinical_finding (snomed_concept "Generalized rash" "disorder"))
       (no (clinical_finding (snomed_concept "Itching" "finding")))
       (or (clinical_finding (snomed_concept "Tick bite" "disorder"))
           (clinical_finding (snomed_concept "Infestation caused by Ixodidae" "disorder"))
           (clinical_finding (snomed_concept "Infestation caused by Argasidae" "disorder"))))
  (check_for
    (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
  )
)
;; Syphilis and HIV negative: "Was patient at risk of HIV in the past 6 weeks?"
(task
  "Check for HIV risk in generalised non-itchy rash with negative tests"
  adult
  (and (clinical_finding (snomed_concept "Generalized rash" "disorder"))
       (no (clinical_finding (snomed_concept "Itching" "finding")))
       (clinical_finding (snomed_concept "Syphilis titer not detected" "finding"))
       (clinical_finding (snomed_concept "Human immunodeficiency virus not detected" "finding")))
  (check_for
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Human immunodeficiency virus" "organism"))
  )
)
(system_diagnosis_rule
  "Diagnose probable tick bite fever (generalised rash page)"
  (diagnosis
    (snomed_concept "Spotted fever group rickettsial disease" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))
    (no (clinical_finding (snomed_concept "Itching" "finding")))
    ;; tick bite or tick present
    (or (clinical_finding (snomed_concept "Tick bite" "disorder"))
        (clinical_finding (snomed_concept "Infestation caused by Ixodidae" "disorder"))
        (clinical_finding (snomed_concept "Infestation caused by Argasidae" "disorder"))
    )
    (or (clinical_finding (snomed_concept "Headache" "finding"))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
        (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable secondary syphilis (generalised rash page)"
  (diagnosis
    (snomed_concept "Secondary syphilis" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))
    (no (clinical_finding (snomed_concept "Itching" "finding")))
    (clinical_finding (snomed_concept "Syphilis titer detected" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose possible HIV seroconversion illness (generalised rash page)"
  (diagnosis
    (snomed_concept "Acute human immunodeficiency virus infection" "disorder")
    possible
  )
  adult
  (and
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))
    (no (clinical_finding (snomed_concept "Itching" "finding")))
    (clinical_finding (snomed_concept "Syphilis titer not detected" "finding"))
    (clinical_finding (snomed_concept "Human immunodeficiency virus not detected" "finding"))
    ;; at risk of HIV in the past 6 weeks
    (<= (onset (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Human immunodeficiency virus" "organism"))) (time_ago 6 weeks))
  )
)
(system_diagnosis_rule
  "Diagnose probable non-specific viral rash (generalised rash page)"
  (diagnosis
    (snomed_concept "Viral exanthem" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))
    (no (clinical_finding (snomed_concept "Itching" "finding")))
    (clinical_finding (snomed_concept "Syphilis titer not detected" "finding"))
    (clinical_finding (snomed_concept "Human immunodeficiency virus not detected" "finding"))
    ;; not at risk of HIV in the past 6 weeks: exposure answered No, or the exposure was at least 6 weeks ago
    (or (no (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Human immunodeficiency virus" "organism")))
        (>= (onset (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Human immunodeficiency virus" "organism"))) (time_ago 6 weeks))
    )
  )
)
