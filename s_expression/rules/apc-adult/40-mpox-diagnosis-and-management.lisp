;; Page 40 - Mpox: diagnosis and management
;; See 40-mpox-diagnosis-and-management-flowchart.md for the branch structure of the lower half.
;;
;; Who to suspect: a recorded lesion opens one short task (contact with a case, and the systemic
;; features that are not common symptoms). Mpox becomes possible from:
;;   - contact with a case (below), or
;;   - a rash/lesion with a systemic feature: page 82's "Diagnose possible mpox from skin symptoms"
;;     (also pages 38, 42, 78), from findings already recorded.
;; A possible mpox then opens the red box and approach tasks below. Within them, a question that the
;; page asks only on an earlier finding (paraphimosis signs, vision changes, HIV control, severe anal
;; symptoms, the rash-type questions) is its own task, opened by that finding.

;; Page 40 - Mpox: who to suspect (top band of the page)
(task
  "Check for mpox contact and features in skin lesions"
  adult
  (or (clinical_finding (snomed_concept "Skin lesion" "disorder"))
      (clinical_finding (snomed_concept "Eruption" "morphologic abnormality"))
      (clinical_finding (snomed_concept "Lesion of face" "disorder"))
      (clinical_finding (snomed_concept "Lesion of genitalia" "disorder"))
      (clinical_finding (snomed_concept "Lesion of rectum" "disorder"))
      (clinical_finding (snomed_concept "Oral lesion" "disorder"))
      (clinical_finding (snomed_concept "Lesion of eye" "disorder"))
  )
  (check_for
    ;; Contact of a probable/confirmed mpox case
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Monkeypox virus" "organism"))

    ;; Systemic features that are not common symptoms (headache, backache, muscle pain, fatigue,
    ;; sore throat and cough are; temperature is a vital): page 82's possible-mpox rule uses them
    (clinical_finding (snomed_concept "Lymphadenopathy" "disorder"))
    (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
    (clinical_finding (snomed_concept "Nasal congestion" "finding"))
  )
)

;; Page 40 - Mpox: red box ("Give urgent attention to the patient with suspected mpox and any of").
;; Not asked, as already recorded: shock (recorded or probable, pages 16/18/30), persistent vomiting,
;; nausea and chest pain (adult warning signs or common symptoms), diabetes (a known condition,
;; probable on other pages); SBP, RR and SpO2 (vitals).
(task
  "Check for urgent mpox danger signs"
  adult
  (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
  (check_for
    ;; Thirst, dry mouth, poor skin turgor (dehydration likely)
    (clinical_finding (snomed_concept "Thirst due to water deprivation" "finding"))
    (clinical_finding (snomed_concept "Xerostomia" "finding"))
    (clinical_finding (snomed_concept "Decreased skin turgor" "finding"))

    ;; Unable to pass urine or stool
    (clinical_finding (snomed_concept "Unable to void urine" "finding"))
    (clinical_finding (snomed_concept "Obstipation" "disorder"))

    ;; Difficulty breathing at rest/while talking
    (clinical_finding (snomed_concept "Dyspnea at rest" "finding"))
    (clinical_finding (snomed_concept "Unable to complete a sentence in one breath" "finding"))

    ;; Foreskin retracted over glans (a Yes asks about the glans)
    (clinical_finding (snomed_concept "Tightly retracted foreskin" "finding"))

    ;; Unable to swallow
    (clinical_finding (snomed_concept "Unable to swallow" "finding"))

    ;; Irregular pulse, swollen legs (myocarditis likely)
    (clinical_finding (snomed_concept "Pulse irregular" "finding"))
    (clinical_finding (snomed_concept "Leg swelling symptom" "finding"))

    ;; Eye lesion/s (a Yes asks about vision changes)
    (clinical_finding (snomed_concept "Lesion of eye" "disorder"))

    ;; Decreased consciousness or confusion
    (clinical_finding (snomed_concept "Decreased level of consciousness" "finding"))
    (clinical_finding (snomed_concept "Acute confusion" "finding"))

    ;; Extensive skin lesions; severe pain
    (clinical_finding (snomed_concept "Skin lesion" "disorder") (qualifier (snomed_concept "Extensive" "qualifier value")))
    (clinical_finding (snomed_concept "Severe pain" "finding"))
  )
)
;; Red box: "Immunocompromised or at risk of severe disease: HIV not on ART/virologically
;; unsuppressed, cancer, organ transplant, pregnant, diabetes, hypertension, chronic lung/skin
;; disease, obesity, age > 65" (diabetes: a known condition, probable on other pages)
(task
  "Check for risk of severe mpox"
  adult
  (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Patient immunocompromised" "finding"))
    (clinical_finding (snomed_concept "Human immunodeficiency virus infection" "disorder"))
    (clinical_finding (snomed_concept "Malignant neoplastic disease" "disorder"))
    (clinical_finding (snomed_concept "Transplant present" "finding"))
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
    (clinical_finding (snomed_concept "Hypertensive disorder, systemic arterial" "disorder"))
    (clinical_finding (snomed_concept "Chronic lung disease" "disorder"))
    (clinical_finding (snomed_concept "Chronic disease of skin" "disorder"))
    (clinical_finding (snomed_concept "Obesity" "disorder"))
  )
)
;; "HIV not on ART/virologically unsuppressed": asked only when HIV is known
(task
  "Check for HIV control in suspected mpox"
  adult
  (and (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
       (active (condition (snomed_concept "Human immunodeficiency virus infection" "disorder"))))
  (check_for
    (clinical_finding (snomed_concept "Copies of human immunodeficiency virus ribonucleic acid above reference range" "finding"))
    (clinical_finding (snomed_concept "Noncompliance with antiretroviral medication regimen" "finding"))
  )
)
;; "Foreskin retracted over glans and unable to reduce to normal position with swollen, painful
;; glans, paraphimosis likely"
(task
  "Check for paraphimosis in suspected mpox"
  adult
  (and (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
       (clinical_finding (snomed_concept "Tightly retracted foreskin" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Glans penis structure" "body structure")))
    (clinical_finding (snomed_concept "Pain" "finding") (finding_site (snomed_concept "Glans penis structure" "body structure")))
  )
)
;; "Eye lesion/s and vision changes, corneal infection likely"
(task
  "Check for vision changes with eye lesion in suspected mpox"
  adult
  (and (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
       (clinical_finding (snomed_concept "Lesion of eye" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Visual disturbance" "disorder"))
  )
)
;; Approach: "Ask about anal 61 and genital symptoms 62"; red box: "Severe bleeding, pain, or
;; discharge from the anus, proctitis likely"
(task
  "Check for anal symptoms in suspected mpox"
  adult
  (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Bleeding from anus" "disorder"))
    (clinical_finding (snomed_concept "Anal pain" "finding"))
    (clinical_finding (snomed_concept "Discharge from anus" "finding"))
  )
)
;; Any anal symptom: is it severe (red box), and does the patient have anal sex (approach: "If
;; patient has anal sex and anal bleeding/pain/discharge, proctitis likely")?
(task
  "Check for proctitis in suspected mpox with anal symptoms"
  adult
  (and (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
       (or (clinical_finding (snomed_concept "Bleeding from anus" "disorder"))
           (clinical_finding (snomed_concept "Anal pain" "finding"))
           (clinical_finding (snomed_concept "Discharge from anus" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Bleeding from anus" "disorder") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Anal pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Discharge from anus" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Anal penetration" "finding"))
  )
)

;; Page 40 - Mpox: approach, "Look for other cause of rash/lesions according to the distribution of
;; rash/lesions and presence or absence of itchiness". Generalised = a Generalized rash Yes,
;; localised = its No; non-itchy = an Itching No. Both are asked exactly so "None of the above"
;; records the No. Each of the four columns is its own task.
(task
  "Check distribution and itch of rash in suspected mpox"
  adult
  (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))
    (clinical_finding (snomed_concept "Itching" "finding"))
  )
)
(task
  "Check for other causes of generalised itchy rash in suspected mpox"
  adult
  (and (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
       (clinical_finding (snomed_concept "Generalized rash" "disorder"))
       (clinical_finding (snomed_concept "Itching" "finding")))
  (check_for
    ;; Chickenpox: crops of vesicles at different stages (and no swollen lymph nodes, asked above)
    (clinical_finding (snomed_concept "Vesicular eruption" "disorder"))
    ;; Papular pruritic eruption: advanced HIV disease and hyperpigmented papules
    (clinical_finding (snomed_concept "Acquired immune deficiency syndrome" "disorder"))
    (clinical_finding (snomed_concept "Papule of skin" "disorder"))
    (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder"))
    ;; Scabies: burrows and itch worse at night
    (clinical_finding (snomed_concept "Burrows in skin" "disorder"))
    (clinical_finding (snomed_concept "Itching" "finding") (qualifier (snomed_concept "Night time" "qualifier value")))
    ;; Drug-induced rash: new medication in past 3 months
    (clinical_finding (snomed_concept "New medication commenced" "finding"))
  )
)
(task
  "Check for other causes of generalised non-itchy rash in suspected mpox"
  adult
  (and (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
       (clinical_finding (snomed_concept "Generalized rash" "disorder"))
       (no (clinical_finding (snomed_concept "Itching" "finding"))))
  (check_for
    ;; Measles: conjunctivitis, cough, runny nose (common symptoms) and flat red rash
    (clinical_finding (snomed_concept "Conjunctivitis" "disorder"))
    (clinical_finding (snomed_concept "Macular eruption" "disorder"))
    ;; Tick bite fever: tick bite or eschar
    (clinical_finding (snomed_concept "Tick bite" "disorder"))
    (clinical_finding (snomed_concept "Skin eschar" "disorder"))
  )
)
(task
  "Check for other causes of localised non-itchy rash in suspected mpox"
  adult
  (and (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
       (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
       (no (clinical_finding (snomed_concept "Itching" "finding"))))
  (check_for
    ;; Molluscum contagiosum: firm, dome-shaped papules with central dimple
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Firm" "qualifier value")) (qualifier (snomed_concept "Dome shape" "qualifier value")))
    (clinical_finding (snomed_concept "Skin dimple" "finding"))
    ;; Herpes simplex, hand-foot and mouth disease and shingles are all painful (a Yes asks which)
    (clinical_finding (snomed_concept "Pain of skin" "finding"))
  )
)
(task
  "Check for other causes of painful localised non-itchy rash in suspected mpox"
  adult
  (and (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
       (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
       (no (clinical_finding (snomed_concept "Itching" "finding")))
       (clinical_finding (snomed_concept "Pain of skin" "finding")))
  (check_for
    ;; Herpes simplex: grouped vesicles on red base
    (clinical_finding (snomed_concept "Vesicle of skin" "disorder") (qualifier (snomed_concept "Grouped" "qualifier value")))
    (clinical_finding (snomed_concept "Erythema" "finding"))
    ;; Hand-foot and mouth disease: vesicles around mouth and on palms and soles
    (clinical_finding (snomed_concept "Vesicle of skin" "disorder") (finding_site (snomed_concept "Mouth region structure" "body structure")))
    (clinical_finding (snomed_concept "Vesicle of skin" "disorder") (finding_site (snomed_concept "Entire skin of palmar area of hand" "body structure")))
    (clinical_finding (snomed_concept "Vesicle of skin" "disorder") (finding_site (snomed_concept "Entire skin of sole of foot" "body structure")))
    ;; Shingles: blisters in a band on one side of body
    (clinical_finding (snomed_concept "Blister of skin" "disorder") (qualifier (snomed_concept "Unilateral" "qualifier value")))
  )
)
(task
  "Check for other causes of localised itchy rash in suspected mpox"
  adult
  (and (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
       (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
       (clinical_finding (snomed_concept "Itching" "finding")))
  (check_for
    ;; Impetigo: honey-coloured crusts
    (clinical_finding (snomed_concept "Crust on skin" "finding"))
  )
)

;; Page 40 - "Suspect mpox if patient is a contact of a probable/confirmed mpox case in the 21 days
;; before symptom onset". The other route ("new unexplained lesion/s ... and any of ...") is page 82's
;; "Diagnose possible mpox from skin symptoms", from findings already recorded.
(system_diagnosis_rule
  "Diagnose possible mpox (contact of a case)"
  (diagnosis
    (snomed_concept "Monkeypox" "disorder")
    possible
  )
  adult
  ;; contact of a probable/confirmed case in the 21 days before symptom onset (approximated as exposure within the last 21 days)
  (<= (onset (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Monkeypox virus" "organism"))) (time_ago 21 days))
)

;; Page 40 - red box "likely" diagnoses (all within the suspected-mpox context of the box header)
(system_diagnosis_rule
  "Diagnose probable dehydration in suspected mpox"
  (diagnosis
    (snomed_concept "Dehydration" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (or (clinical_finding (snomed_concept "Thirst due to water deprivation" "finding"))
        (clinical_finding (snomed_concept "Xerostomia" "finding"))
        (clinical_finding (snomed_concept "Decreased skin turgor" "finding"))
        (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
        (< (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60)
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable proctitis in suspected mpox"
  (diagnosis
    (snomed_concept "Proctitis" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (or
      ;; red box: severe bleeding, pain, or discharge from the anus
      (clinical_finding (snomed_concept "Bleeding from anus" "disorder") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
      (clinical_finding (snomed_concept "Anal pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
      (clinical_finding (snomed_concept "Discharge from anus" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
      ;; lower half: anal sex and anal bleeding/pain/discharge
      (and (clinical_finding (snomed_concept "Anal penetration" "finding"))
           (or (clinical_finding (snomed_concept "Bleeding from anus" "disorder"))
               (clinical_finding (snomed_concept "Anal pain" "finding"))
               (clinical_finding (snomed_concept "Discharge from anus" "finding"))
           )
      )
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable paraphimosis in suspected mpox"
  (diagnosis
    (snomed_concept "Paraphimosis" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Tightly retracted foreskin" "finding"))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Glans penis structure" "body structure")))
    (clinical_finding (snomed_concept "Pain" "finding") (finding_site (snomed_concept "Glans penis structure" "body structure")))
  )
)
(system_diagnosis_rule
  "Diagnose probable myocarditis in suspected mpox"
  (diagnosis
    (snomed_concept "Myocarditis" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (or (clinical_finding (snomed_concept "Chest pain" "finding"))
        (clinical_finding (snomed_concept "Pulse irregular" "finding"))
        (clinical_finding (snomed_concept "Leg swelling symptom" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable corneal infection in suspected mpox"
  (diagnosis
    (snomed_concept "Corneal infection" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Lesion of eye" "disorder"))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder"))
  )
)

;; Page 40 - other causes of rash/lesions (lower half; see flowchart)
;; Generalised, itchy
(system_diagnosis_rule
  "Diagnose probable chickenpox in suspected mpox"
  (diagnosis
    (snomed_concept "Varicella" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))
    (clinical_finding (snomed_concept "Itching" "finding"))
    (clinical_finding (snomed_concept "Vesicular eruption" "disorder"))
    (no (clinical_finding (snomed_concept "Lymphadenopathy" "disorder")))
  )
)
(system_diagnosis_rule
  "Diagnose probable papular pruritic eruption in suspected mpox"
  (diagnosis
    (snomed_concept "Papular pruritic eruption of skin due to human immunodeficiency virus infection" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))
    (clinical_finding (snomed_concept "Itching" "finding"))
    (clinical_finding (snomed_concept "Acquired immune deficiency syndrome" "disorder"))
    (clinical_finding (snomed_concept "Papule of skin" "disorder"))
    (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose probable scabies in suspected mpox"
  (diagnosis
    (snomed_concept "Infestation caused by Sarcoptes scabiei var hominis" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))
    (clinical_finding (snomed_concept "Itching" "finding"))
    (clinical_finding (snomed_concept "Burrows in skin" "disorder"))
    (clinical_finding (snomed_concept "Itching" "finding") (qualifier (snomed_concept "Night time" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable drug-induced rash in suspected mpox"
  (diagnosis
    (snomed_concept "Eruption caused by drug" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))
    (clinical_finding (snomed_concept "Itching" "finding"))
    (<= (onset (clinical_finding (snomed_concept "New medication commenced" "finding"))) (time_ago 3 months))
  )
)
;; Generalised, non-itchy
(system_diagnosis_rule
  "Diagnose probable measles in suspected mpox"
  (diagnosis
    (snomed_concept "Measles" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))
    (no (clinical_finding (snomed_concept "Itching" "finding")))
    (clinical_finding (snomed_concept "Conjunctivitis" "disorder"))
    (clinical_finding (snomed_concept "Cough" "finding"))
    (clinical_finding (snomed_concept "Nasal discharge" "finding"))
    (clinical_finding (snomed_concept "Macular eruption" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose probable tick bite fever in suspected mpox"
  (diagnosis
    (snomed_concept "Spotted fever group rickettsial disease" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Generalized rash" "disorder"))
    (no (clinical_finding (snomed_concept "Itching" "finding")))
    (or (clinical_finding (snomed_concept "Tick bite" "disorder"))
        (clinical_finding (snomed_concept "Skin eschar" "disorder"))
    )
  )
)
;; Localised (a No to the generalised rash), non-itchy
(system_diagnosis_rule
  "Diagnose probable molluscum contagiosum in suspected mpox"
  (diagnosis
    (snomed_concept "Infection caused by Molluscum contagiosum" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
    (no (clinical_finding (snomed_concept "Itching" "finding")))
    (clinical_finding (snomed_concept "Papule of skin" "disorder") (qualifier (snomed_concept "Firm" "qualifier value")) (qualifier (snomed_concept "Dome shape" "qualifier value")))
    (clinical_finding (snomed_concept "Skin dimple" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable herpes simplex in suspected mpox"
  (diagnosis
    (snomed_concept "Herpes simplex" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
    (no (clinical_finding (snomed_concept "Itching" "finding")))
    (clinical_finding (snomed_concept "Pain of skin" "finding"))
    (clinical_finding (snomed_concept "Vesicle of skin" "disorder") (qualifier (snomed_concept "Grouped" "qualifier value")))
    (clinical_finding (snomed_concept "Erythema" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable hand-foot and mouth disease in suspected mpox"
  (diagnosis
    (snomed_concept "Enteroviral vesicular stomatitis with exanthem" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
    (no (clinical_finding (snomed_concept "Itching" "finding")))
    (clinical_finding (snomed_concept "Pain of skin" "finding"))
    (clinical_finding (snomed_concept "Vesicle of skin" "disorder") (finding_site (snomed_concept "Mouth region structure" "body structure")))
    (clinical_finding (snomed_concept "Vesicle of skin" "disorder") (finding_site (snomed_concept "Entire skin of palmar area of hand" "body structure")))
    (clinical_finding (snomed_concept "Vesicle of skin" "disorder") (finding_site (snomed_concept "Entire skin of sole of foot" "body structure")))
  )
)
(system_diagnosis_rule
  "Diagnose probable shingles in suspected mpox"
  (diagnosis
    (snomed_concept "Herpes zoster" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
    (no (clinical_finding (snomed_concept "Itching" "finding")))
    (clinical_finding (snomed_concept "Pain of skin" "finding"))
    (clinical_finding (snomed_concept "Blister of skin" "disorder") (qualifier (snomed_concept "Unilateral" "qualifier value")))
  )
)
;; Localised, itchy
(system_diagnosis_rule
  "Diagnose probable impetigo in suspected mpox"
  (diagnosis
    (snomed_concept "Impetigo" "disorder")
    probable
  )
  adult
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (no (clinical_finding (snomed_concept "Generalized rash" "disorder")))
    (clinical_finding (snomed_concept "Itching" "finding"))
    (clinical_finding (snomed_concept "Crust on skin" "finding"))
  )
)

;; Page 40 - red box priority
;; Shock/systolic BP < 80 (this page's own wording). Shock is a recorded finding or the probable
;; diagnosis from footnote 1's signs (pages 16, 18, 30).
(system_priority_evaluation
  "Urgent: suspected mpox with shock"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Shock" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)
;; thirst, dry mouth, poor skin turgor, BP < 90/60: dehydration likely
(system_priority_evaluation
  "Urgent: suspected mpox with dehydration"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Dehydration" "disorder")))
  )
)
;; unable to pass urine or stool
(system_priority_evaluation
  "Urgent: suspected mpox with unable to void urine"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Unable to void urine" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with obstipation"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Obstipation" "disorder"))
  )
)
;; respiratory rate >= 30, difficulty breathing at rest/while talking or SpO2 < 90%
(system_priority_evaluation
  "Urgent: suspected mpox with respiratory rate ≥ 30 bpm"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (>= (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with dyspnea at rest"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Dyspnea at rest" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with unable to complete a sentence in one breath"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Unable to complete a sentence in one breath" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with hemoglobin saturation with oxygen < 90 %"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (< (measurement (snomed_concept "Hemoglobin saturation with oxygen" "observable entity") %) 90)
  )
)
;; severe bleeding, pain, or discharge from the anus (proctitis likely)

(system_priority_evaluation
  "Urgent: suspected mpox with bleeding from anus (severe)"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Bleeding from anus" "disorder") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with anal pain (severe)"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Anal pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with discharge from anus (severe)"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Discharge from anus" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
;; paraphimosis likely
(system_priority_evaluation
  "Urgent: suspected mpox with paraphimosis"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Paraphimosis" "disorder")))
  )
)
;; unable to swallow; persistent nausea and vomiting
(system_priority_evaluation
  "Urgent: suspected mpox with unable to swallow"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Unable to swallow" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with nausea and persistent vomiting"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Nausea" "finding"))
    (clinical_finding (snomed_concept "Persistent vomiting" "disorder"))
  )
)
;; myocarditis likely; corneal infection likely
(system_priority_evaluation
  "Urgent: suspected mpox with myocarditis"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Myocarditis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with corneal infection"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Corneal infection" "disorder")))
  )
)
;; immunocompromised or at risk of severe disease
(system_priority_evaluation
  "Urgent: suspected mpox with patient immunocompromised"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Patient immunocompromised" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with human immunodeficiency virus infection (known present) …"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Human immunodeficiency virus infection" "disorder")))
    (or
      (clinical_finding (snomed_concept "Copies of human immunodeficiency virus ribonucleic acid above reference range" "finding"))
      (clinical_finding (snomed_concept "Noncompliance with antiretroviral medication regimen" "finding"))
    )
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with malignant neoplastic disease (known present)"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Malignant neoplastic disease" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with transplant present"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Transplant present" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with pregnancy"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with diabetes mellitus (known present)"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with hypertensive disorder, systemic arterial (known present)"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Hypertensive disorder, systemic arterial" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with chronic lung disease (known present)"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Chronic lung disease" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with chronic disease of skin (known present)"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Chronic disease of skin" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with obesity (known present)"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (active (condition (snomed_concept "Obesity" "disorder")))
  )
)
;; decreased consciousness or confusion
(system_priority_evaluation
  "Urgent: suspected mpox with decreased level of consciousness"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Decreased level of consciousness" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with acute confusion"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
  )
)
;; extensive skin lesions; severe pain
(system_priority_evaluation
  "Urgent: suspected mpox with skin lesion (extensive)"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Skin lesion" "disorder") (qualifier (snomed_concept "Extensive" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: suspected mpox with severe pain"
  adult
  Urgent
  (and
    (diagnosis (snomed_concept "Monkeypox" "disorder") possible)
    (clinical_finding (snomed_concept "Severe pain" "finding"))
  )
)
