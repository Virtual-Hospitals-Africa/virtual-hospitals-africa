;; Page 94 - Changes in skin colour
;; Gate, then follow up: "Is the skin yellow, too dark, too light or absent of colour?" is asked
;; alone; each answer opens its own column's questions. Jaundice (yellow skin, probable) opens the
;; red box.
(task
  "Check for causes of changes in skin colour"
  adult
  (clinical_finding (snomed_concept "Discoloration of skin" "finding"))
  (check_for
    ;; Yellow skin: jaundice likely
    (clinical_finding (snomed_concept "Yellow skin" "finding"))

    ;; Dark patches
    (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder"))

    ;; Light patches
    (clinical_finding (snomed_concept "Hypopigmentation of skin" "disorder"))

    ;; Absence of colour
    (clinical_finding (snomed_concept "Achromia of skin" "disorder"))
  )
)
;; Dark patches: "Where are patches on body?"
(task
  "Check where dark skin patches are"
  adult
  (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder"))
  (check_for
    (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder") (finding_site (snomed_concept "Structure of lower limb from knee to ankle" "body structure")))
    (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder") (finding_site (snomed_concept "Face structure" "body structure")))
    (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder") (finding_site (snomed_concept "Trunk structure" "body structure")))
  )
)
;; Trunk dark patches or light patches: "Light or dark patches with fine scale": tinea versicolor likely
(task
  "Check for fine scale in light patches or dark patches on the trunk"
  adult
  (or (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder") (finding_site (snomed_concept "Trunk structure" "body structure")))
      (clinical_finding (snomed_concept "Hypopigmentation of skin" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Scaly skin" "finding"))
  )
)
;; Absence of colour: "Is absence of colour patchy or generalised?"
(task
  "Check whether absence of skin colour is patchy or generalised"
  adult
  (clinical_finding (snomed_concept "Achromia of skin" "disorder"))
  (check_for
    (clinical_finding (snomed_concept "Achromia of skin" "disorder") (qualifier (snomed_concept "Patchy" "qualifier value")))
    (clinical_finding (snomed_concept "Achromia of skin" "disorder") (qualifier (snomed_concept "Generalized" "qualifier value")) (qualifier (snomed_concept "Congenital" "qualifier value")))
  )
)
;; Generalised, present from birth: "Involves skin, hair and eyes": albinism likely
(task
  "Check hair and eyes in generalised absence of skin colour"
  adult
  (clinical_finding (snomed_concept "Achromia of skin" "disorder") (qualifier (snomed_concept "Generalized" "qualifier value")) (qualifier (snomed_concept "Congenital" "qualifier value")))
  (check_for
    (clinical_finding (snomed_concept "White hair" "finding"))
    (clinical_finding (snomed_concept "Iris hypopigmentation" "finding"))
  )
)
;; Red box: "Refer urgently the patient with jaundice and any of" (temperature, BP from vitals;
;; Hb not representable)
(task
  "Check for urgent jaundice conditions (changes in skin colour)"
  adult
  (or (clinical_finding (snomed_concept "Jaundice" "finding"))
      (active (condition (snomed_concept "Jaundice" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Shock" "disorder"))
    (clinical_finding (snomed_concept "Abdominal pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Drowsy" "finding"))
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
    (clinical_finding (snomed_concept "Easy bruising" "finding"))
    ;; Bleeding: `Bleeds easily` is a descendant, so it matches too
    (clinical_finding (snomed_concept "Finding of tendency to bleed" "finding"))
    (clinical_finding (snomed_concept "Pregnancy" "finding"))

    (clinical_finding (snomed_concept "Alcohol dependence" "disorder"))
    (clinical_finding (snomed_concept "Drinking binge" "finding") (qualifier (snomed_concept "Recent" "qualifier value")))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Drug or medicament" "substance"))
    (clinical_finding (snomed_concept "Illicit drug use" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable jaundice (changes in skin colour)"
  (diagnosis
    (snomed_concept "Jaundice" "finding")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Yellow skin" "finding"))
)
(system_diagnosis_rule
  "Diagnose probable venous stasis (changes in skin colour)"
  (diagnosis
    (snomed_concept "Venous stasis" "finding")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder") (finding_site (snomed_concept "Structure of lower limb from knee to ankle" "body structure")))
)
(system_diagnosis_rule
  "Diagnose probable melasma (changes in skin colour)"
  (diagnosis
    (snomed_concept "Chloasma" "disorder")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder") (finding_site (snomed_concept "Face structure" "body structure")))
)
(system_diagnosis_rule
  "Diagnose probable tinea versicolor (changes in skin colour)"
  (diagnosis
    (snomed_concept "Pityriasis versicolor" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Scaly skin" "finding"))
       (or (clinical_finding (snomed_concept "Hyperpigmentation of skin" "disorder") (finding_site (snomed_concept "Trunk structure" "body structure")))
           (clinical_finding (snomed_concept "Hypopigmentation of skin" "disorder"))))
)
(system_diagnosis_rule
  "Diagnose probable vitiligo (changes in skin colour)"
  (diagnosis
    (snomed_concept "Vitiligo" "disorder")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Achromia of skin" "disorder") (qualifier (snomed_concept "Patchy" "qualifier value")))
)
(system_diagnosis_rule
  "Diagnose probable albinism (changes in skin colour)"
  (diagnosis
    (snomed_concept "Albinism" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Achromia of skin" "disorder") (qualifier (snomed_concept "Generalized" "qualifier value")) (qualifier (snomed_concept "Congenital" "qualifier value")))
       (clinical_finding (snomed_concept "White hair" "finding"))
       (clinical_finding (snomed_concept "Iris hypopigmentation" "finding")))
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): body temperature ≥ 38 °C"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
  )
)
;; Hb < 12 (woman) or < 13 (man): not representable (no haemoglobin observable/unit)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): shock"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (clinical_finding (snomed_concept "Shock" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): abdominal pain (severe)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (clinical_finding (snomed_concept "Abdominal pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): drowsy"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (clinical_finding (snomed_concept "Drowsy" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): acute confusion"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): easy bruising"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (clinical_finding (snomed_concept "Easy bruising" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): finding of tendency to bleed"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (clinical_finding (snomed_concept "Finding of tendency to bleed" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): pregnancy"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): alcohol dependence"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (clinical_finding (snomed_concept "Alcohol dependence" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): drinking binge (recent)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (clinical_finding (snomed_concept "Drinking binge" "finding") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): exposure to drug or medicament"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Drug or medicament" "substance"))
  )
)

(system_priority_evaluation
  "Urgent: jaundice with danger signs (changes in skin colour): illicit drug use"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Jaundice" "finding"))
        (active (condition (snomed_concept "Jaundice" "finding"))))
    (clinical_finding (snomed_concept "Illicit drug use" "finding"))
  )
)
