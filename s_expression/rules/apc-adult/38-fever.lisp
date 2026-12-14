;; Page 38 - Fever: classified from the routine body temperature measurement (>= 38 °C)
;; See 38-fever-flowchart.md. Red-box items that are already recorded are not asked again:
;; seizure (warning sign), decreased consciousness and drowsy/confused (ACVPU consciousness, a vital),
;; difficulty breathing (Dyspnea, a common symptom), RR and SBP (vitals). "Consider malaria" is
;; page 39's exposure question, which opens on fever.
(system_diagnosis_rule
  "Diagnose fever"
  (diagnosis
    (snomed_concept "Fever" "finding")
    definite
  )
  adult
  (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
)

(task
  "Check for urgent fever conditions"
  adult
  (or (active (condition (snomed_concept "Fever" "finding")))
      (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
  (check_for
    (clinical_finding (snomed_concept "Shock" "disorder"))

    ;; Neck stiffness or purple/red rash: meningitis likely (drowsy/confused come from ACVPU)
    (clinical_finding (snomed_concept "Stiff neck" "finding"))
    (clinical_finding (snomed_concept "Purpuric rash" "disorder"))

    (clinical_finding (snomed_concept "Jaundice" "finding"))
    (clinical_finding (snomed_concept "Bleeds easily" "finding"))
    (clinical_finding (snomed_concept "Easy bruising" "finding"))
  )
)
;; Red box: tender right lower abdomen (appendicitis likely) and severe abdominal pain are asked only
;; once abdominal pain (an adult warning sign) is recorded
(task
  "Check for appendicitis and severe abdominal pain in fever"
  adult
  (and (or (active (condition (snomed_concept "Fever" "finding")))
           (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
       (clinical_finding (snomed_concept "Abdominal pain" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Tenderness of right lower quadrant of abdomen" "finding"))
    (clinical_finding (snomed_concept "Abdominal pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
;; Red box: severe back pain, asked only once backache (a common symptom) is recorded
(task
  "Check for severe back pain in fever"
  adult
  (and (or (active (condition (snomed_concept "Fever" "finding")))
           (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
       (clinical_finding (snomed_concept "Backache" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Backache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
;; Approach box: rash/lesions open mpox (page 40 follows up); the tick question opens the
;; tick bite fever / acute viral infection branch
(task
  "Check for causes of fever not needing urgent attention"
  adult
  (or (active (condition (snomed_concept "Fever" "finding")))
      (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
  (check_for
    ;; Rash or lesion/s of skin/genitals/anus/rectum/mouth/eyes: consider mpox 40
    (clinical_finding (snomed_concept "Skin lesion" "disorder"))
    (clinical_finding (snomed_concept "Lesion of genitalia" "disorder"))
    (clinical_finding (snomed_concept "Skin lesion" "disorder") (finding_site (snomed_concept "Anal structure" "body structure")))
    (clinical_finding (snomed_concept "Lesion of rectum" "disorder"))
    (clinical_finding (snomed_concept "Oral lesion" "disorder"))
    (clinical_finding (snomed_concept "Lesion of eye" "disorder"))

    ;; Does patient have a tick bite (small dark brown/black scab) or tick present?
    (clinical_finding (snomed_concept "Tick bite" "disorder"))
  )
)
;; Tick question = No: ask about the acute viral infection features (headache is a common symptom)
(task
  "Check for acute viral infection in fever with no tick bite"
  adult
  (and (or (active (condition (snomed_concept "Fever" "finding")))
           (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
       (no (clinical_finding (snomed_concept "Tick bite" "disorder"))))
  (check_for
    (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
    (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable meningitis from fever page"
  (diagnosis
    (snomed_concept "Meningitis" "disorder")
    probable
  )
  adult
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (or (clinical_finding (snomed_concept "Stiff neck" "finding"))
        ;; drowsy = ACVPU "reacts to voice"; confused = ACVPU "confused"
        (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
        (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
        (clinical_finding (snomed_concept "Purpuric rash" "disorder"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable appendicitis from fever page"
  (diagnosis
    (snomed_concept "Appendicitis" "disorder")
    probable
  )
  adult
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (clinical_finding (snomed_concept "Tenderness of right lower quadrant of abdomen" "finding"))
  )
)
;; "Consider mpox 40": nothing beyond the lesion sites is asked here, the systemic features are
;; common symptoms or temperature. Page 40's tasks take it from here.
(system_diagnosis_rule
  "Diagnose possible mpox from fever page"
  (diagnosis
    (snomed_concept "Monkeypox" "disorder")
    possible
  )
  adult
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (or (clinical_finding (snomed_concept "Skin lesion" "disorder"))
        (clinical_finding (snomed_concept "Lesion of genitalia" "disorder"))
        (clinical_finding (snomed_concept "Skin lesion" "disorder") (finding_site (snomed_concept "Anal structure" "body structure")))
        (clinical_finding (snomed_concept "Lesion of rectum" "disorder"))
        (clinical_finding (snomed_concept "Oral lesion" "disorder"))
        (clinical_finding (snomed_concept "Lesion of eye" "disorder"))
    )
    (or (clinical_finding (snomed_concept "Headache" "finding"))
        (clinical_finding (snomed_concept "Backache" "finding"))
        (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
        (clinical_finding (snomed_concept "Lymphadenopathy" "disorder"))
        (> (measurement (snomed_concept "Body temperature" "observable entity") °C) 38.5)
        (clinical_finding (snomed_concept "Fatigue" "finding"))
        (clinical_finding (snomed_concept "Sore throat" "finding"))
        (clinical_finding (snomed_concept "Nasal congestion" "finding"))
        (clinical_finding (snomed_concept "Cough" "finding"))
    )
  )
)
;; "Consider diphtheria 53": page 53 asks about the pseudomembrane for every sore throat
(system_diagnosis_rule
  "Diagnose possible diphtheria from fever page"
  (diagnosis
    (snomed_concept "Diphtheria caused by Corynebacterium diphtheriae" "disorder")
    possible
  )
  adult
  (and
    (clinical_finding (snomed_concept "Sore throat" "finding"))
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (or (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Nasal structure" "body structure")))
        (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Pharyngeal structure" "body structure")))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable tick bite fever"
  (diagnosis
    (snomed_concept "South African tick-bite fever" "disorder")
    probable
  )
  adult
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (clinical_finding (snomed_concept "Tick bite" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose probable acute viral infection from fever page"
  (diagnosis
    (snomed_concept "Acute viral disease" "disorder")
    probable
  )
  adult
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    ;; Tick question answered No
    (no (clinical_finding (snomed_concept "Tick bite" "disorder")))
    (or (clinical_finding (snomed_concept "Headache" "finding"))
        (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
        (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
    )
  )
)

(system_priority_evaluation
  "Urgent: fever with seizure"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (clinical_finding (snomed_concept "Seizure" "finding"))
  )
)

;; Decreased consciousness = an ACVPU level below Alert other than Confused (as page 18)
(system_priority_evaluation
  "Urgent: fever with decreased level of consciousness"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (or (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
        (clinical_finding (snomed_concept "Responds to pain" "finding"))
        (clinical_finding (snomed_concept "Unresponsive" "finding")))
  )
)

(system_priority_evaluation
  "Urgent: fever with respiratory rate ≥ 30 bpm"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (>= (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
  )
)

;; Difficulty breathing = the recorded common symptom Dyspnea
(system_priority_evaluation
  "Urgent: fever with difficulty breathing"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (clinical_finding (snomed_concept "Dyspnea" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: fever with shock"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (clinical_finding (snomed_concept "Shock" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: fever with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: fever with meningitis"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (active (condition (snomed_concept "Meningitis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: fever with appendicitis"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (active (condition (snomed_concept "Appendicitis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: fever with abdominal pain (severe)"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (clinical_finding (snomed_concept "Abdominal pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: fever with backache (severe)"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (clinical_finding (snomed_concept "Backache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: fever with jaundice"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (clinical_finding (snomed_concept "Jaundice" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: fever with bleeds easily"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (clinical_finding (snomed_concept "Bleeds easily" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: fever with easy bruising"
  adult
  Urgent
  (and
    (or (active (condition (snomed_concept "Fever" "finding")))
        (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
    (clinical_finding (snomed_concept "Easy bruising" "finding"))
  )
)
