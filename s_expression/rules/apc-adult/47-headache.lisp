;; Page 47 - Headache
;; Red box: "Give urgent attention to the patient with headache and any of:" (see 47-headache-flowchart.md)
;; Most red-box bullets are stand-alone signs and stay in the first task. Bullets that only matter once
;; something else is known are asked only then:
;;   pregnant/postpartum -> only when BP >= 140/90; sudden severe dizziness -> only with dizziness;
;;   "more frequent" -> only when the headache is getting worse; persistent headache since ART -> only
;;   with known HIV. Persistent vomiting is a warning sign, and drowsy/confused/decreased consciousness
;;   come from the consciousness vital (ACVPU), so they are not asked here.
;; Malaria (red box and flowchart) -> page 39, whose malaria-area question opens on headache.
(task
  "Check for urgent headache conditions"
  adult
  (clinical_finding (snomed_concept "Headache" "finding"))
  (check_for
    ;; New sudden asymmetric weakness or numbness of face, arm or leg; difficulty speaking: consider stroke or TIA
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty talking" "finding"))

    ;; New vision problems or eye pain (-> 48)
    (clinical_finding (snomed_concept "Abnormal vision" "finding") (qualifier (snomed_concept "New" "qualifier value")))
    (clinical_finding (snomed_concept "Pain in eye" "finding"))

    ;; Sudden severe headache
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))

    ;; Headache that is getting worse (a Yes asks "and more frequent?")
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Worsening" "qualifier value")))

    ;; Headache that wakes patient or is worse in the morning
    (clinical_finding (snomed_concept "Wakes up during night" "finding"))
    (clinical_finding (snomed_concept "Morning headache" "finding"))

    ;; Neck stiffness or purple/red rash: meningitis likely (drowsy/confused comes from the consciousness vital)
    (clinical_finding (snomed_concept "Stiff neck" "finding"))
    (clinical_finding (snomed_concept "Purpuric rash" "disorder"))

    ;; Following a first seizure, recent head injury, unequal pupils
    (clinical_finding (snomed_concept "Seizure" "finding") (qualifier (snomed_concept "First episode" "qualifier value")))
    (clinical_finding (snomed_concept "Injury of head" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
    (clinical_finding (snomed_concept "Anisocoria" "disorder"))
  )
)
;; Pregnant or 1 week postpartum, and BP >= 140/90: only asked once BP is >= 140/90
(task
  "Check for pregnancy in headache with raised blood pressure"
  adult
  (and (clinical_finding (snomed_concept "Headache" "finding"))
       (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 140)
           (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 90)))
  (check_for
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
    (clinical_finding (snomed_concept "Postpartum state" "finding"))
  )
)
;; Sudden severe dizziness: only asked when dizziness (a common symptom) is recorded
(task
  "Check for sudden severe dizziness in headache"
  adult
  (and (clinical_finding (snomed_concept "Headache" "finding"))
       (clinical_finding (snomed_concept "Dizziness" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
;; Headache that is getting worse AND more frequent: frequency only matters once it is getting worse
(task
  "Check for more frequent headache in worsening headache"
  adult
  (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Worsening" "qualifier value")))
  (check_for
    (clinical_finding (snomed_concept "Frequent headache" "finding"))
  )
)
;; Persistent headache since starting ART: only asked for a patient with known HIV
(task
  "Check for persistent headache since starting ART"
  adult
  (and (clinical_finding (snomed_concept "Headache" "finding"))
       (active (condition (snomed_concept "Human immunodeficiency virus infection" "disorder"))))
  (check_for
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Chronic persistent" "qualifier value")))
    (finding (snomed_concept "Procedure" "procedure") (snomed_concept "Highly active antiretroviral therapy" "procedure"))
  )
)
;; "Approach to the patient with headache not needing urgent attention" (flowchart). Each question is
;; asked only on the answer the arrows lead from.
;; Q1: Does patient have fever and body pain or recent common cold? (fever is a common symptom / vital)
(task
  "Check for body pain or recent common cold in headache"
  adult
  (clinical_finding (snomed_concept "Headache" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
    (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)
;; Q1 = Yes -> Q2: recent common cold and now any of thick nasal/postnasal discharge, pain when
;; pushing on forehead/cheeks ("worse on bending forward" has no concept). Only a recent cold can
;; answer Q2 Yes, so the question opens on it.
(task
  "Check for sinusitis in headache after a recent common cold"
  adult
  (and (clinical_finding (snomed_concept "Headache" "finding"))
       (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value"))))
  (check_for
    (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Thick" "qualifier value")))
    (clinical_finding (snomed_concept "Posterior rhinorrhea" "disorder") (qualifier (snomed_concept "Thick" "qualifier value")))
    (clinical_finding (snomed_concept "Tenderness" "finding") (finding_site (snomed_concept "Forehead structure" "body structure")))
    (clinical_finding (snomed_concept "Tenderness" "finding") (finding_site (snomed_concept "Cheek structure" "body structure")))
  )
)
;; Q1 = Yes, Q2 = No -> tick bite? (malaria area -> page 39)
(task
  "Check for tick bite in headache with fever or recent cold"
  adult
  (and (clinical_finding (snomed_concept "Headache" "finding"))
       (or ;; Q1 Yes by fever and body pain, Q2 No because there was no recent cold
           (and (active (condition (snomed_concept "Fever" "finding")))
                (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
                (no (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))))
           ;; Q1 Yes by a recent cold, Q2 No because none of the sinusitis features
           (and (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
                (no (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Thick" "qualifier value"))))
                (no (clinical_finding (snomed_concept "Posterior rhinorrhea" "disorder") (qualifier (snomed_concept "Thick" "qualifier value"))))
                (no (clinical_finding (snomed_concept "Tenderness" "finding") (finding_site (snomed_concept "Forehead structure" "body structure"))))
                (no (clinical_finding (snomed_concept "Tenderness" "finding") (finding_site (snomed_concept "Cheek structure" "body structure")))))))
  (check_for
    ;; Small dark brown/black scab, or tick present
    (clinical_finding (snomed_concept "Tick bite" "disorder"))
  )
)
;; Q1 = No -> Q3: recurrent throbbing, disabling headaches with nausea or light/noise sensitivity?
;; Q1 No = no recent cold, and not (fever and body pain). Nausea is a common symptom, not asked.
(task
  "Check for migraine in headache without fever or recent cold"
  adult
  (and (clinical_finding (snomed_concept "Headache" "finding"))
       (no (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value"))))
       (or (no (clinical_finding (snomed_concept "Generalized aches and pains" "finding")))
           (< (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)))
  (check_for
    (clinical_finding (snomed_concept "Throbbing headache" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
    (clinical_finding (snomed_concept "Photophobia" "finding"))
    (clinical_finding (snomed_concept "Phonophobia" "finding"))
  )
)
;; Q3 = No -> ask about type and site of pain
(task
  "Check type and site of pain in headache"
  adult
  (and (clinical_finding (snomed_concept "Headache" "finding"))
       (no (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value"))))
       (or (no (clinical_finding (snomed_concept "Generalized aches and pains" "finding")))
           (< (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
       ;; Q3 No: not recurrent throbbing, or no light/noise sensitivity
       (or (no (clinical_finding (snomed_concept "Throbbing headache" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
           (and (no (clinical_finding (snomed_concept "Photophobia" "finding")))
                (no (clinical_finding (snomed_concept "Phonophobia" "finding"))))))
  (check_for
    ;; Tightness around head or generalised pressure-like pain: tension headache likely
    (clinical_finding (snomed_concept "Tightness sensation" "finding") (finding_site (snomed_concept "Head structure" "body structure")))
    (clinical_finding (snomed_concept "Generalized headache" "finding"))

    ;; Constant aching pain, tender neck muscles: muscular neck pain likely
    (clinical_finding (snomed_concept "Aching pain" "finding") (qualifier (snomed_concept "Continuous" "qualifier value")))
    (clinical_finding (snomed_concept "Tenderness" "finding") (finding_site (snomed_concept "Skeletal muscle structure of neck" "body structure")))

    ;; Patient > 50 years, pain over temples: giant cell arteritis likely
    (clinical_finding (snomed_concept "Temporal headache" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable meningitis in headache"
  (diagnosis
    (snomed_concept "Meningitis" "disorder")
    probable
  )
  adult
  ;; Red box: "Neck stiffness, drowsy/confused or purple/red rash: meningitis likely"
  ;; Drowsy/confused = Reacts to voice / Confused on the consciousness vital
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (or (clinical_finding (snomed_concept "Stiff neck" "finding"))
        (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
        (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
        (clinical_finding (snomed_concept "Purpuric rash" "disorder"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose possible stroke in headache"
  (diagnosis
    (snomed_concept "Cerebrovascular accident" "disorder")
    possible
  )
  adult
  ;; Red box: "New sudden asymmetric weakness or numbness of face, arm or leg; difficulty speaking: consider stroke or TIA"
  ;; Face/arm/leg weakness and numbness are descendants, so page 36's and 152's records match
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (or (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty talking" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose possible TIA in headache"
  (diagnosis
    (snomed_concept "Transient ischemic attack" "disorder")
    possible
  )
  adult
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (or (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty talking" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable sinusitis in headache"
  (diagnosis
    (snomed_concept "Sinusitis" "disorder")
    probable
  )
  adult
  ;; Flowchart: fever and body pain or recent common cold = Yes -> recent common cold and now any of ... -> Yes
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
    (or (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Thick" "qualifier value")))
        (clinical_finding (snomed_concept "Posterior rhinorrhea" "disorder") (qualifier (snomed_concept "Thick" "qualifier value")))
        (clinical_finding (snomed_concept "Tenderness" "finding") (finding_site (snomed_concept "Forehead structure" "body structure")))
        (clinical_finding (snomed_concept "Tenderness" "finding") (finding_site (snomed_concept "Cheek structure" "body structure")))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable tick bite fever in headache"
  (diagnosis
    (snomed_concept "African tick bite fever" "disorder")
    probable
  )
  adult
  ;; Flowchart: fever and body pain or recent common cold = Yes -> sinusitis question = No -> tick bite -> tick bite fever likely
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (or (and (active (condition (snomed_concept "Fever" "finding")))
             (clinical_finding (snomed_concept "Generalized aches and pains" "finding")))
        (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
    )
    (clinical_finding (snomed_concept "Tick bite" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose possible acute viral infection in headache"
  (diagnosis
    (snomed_concept "Acute viral disease" "disorder")
    possible
  )
  adult
  ;; Flowchart: fever and body pain or recent common cold = Yes -> sinusitis question = No -> no tick bite
  ;; -> "If none of above, treat as acute viral infection" (the malaria-area branch is page 39's)
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (or (and (active (condition (snomed_concept "Fever" "finding")))
             (clinical_finding (snomed_concept "Generalized aches and pains" "finding")))
        (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
    )
    ;; none of above: no recent cold, or none of the sinusitis features; and no tick bite
    (or (no (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value"))))
        (and (no (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Thick" "qualifier value"))))
             (no (clinical_finding (snomed_concept "Posterior rhinorrhea" "disorder") (qualifier (snomed_concept "Thick" "qualifier value"))))
             (no (clinical_finding (snomed_concept "Tenderness" "finding") (finding_site (snomed_concept "Forehead structure" "body structure"))))
             (no (clinical_finding (snomed_concept "Tenderness" "finding") (finding_site (snomed_concept "Cheek structure" "body structure")))))
    )
    (no (clinical_finding (snomed_concept "Tick bite" "disorder")))
  )
)
(system_diagnosis_rule
  "Diagnose probable migraine in headache"
  (diagnosis
    (snomed_concept "Migraine" "disorder")
    probable
  )
  adult
  ;; Flowchart: recurrent headaches that are throbbing, disabling with nausea or light/noise sensitivity
  ;; ("disabling" and "resolve completely within 72 hours" are not modelled; see remaining questions)
  (and
    (clinical_finding (snomed_concept "Throbbing headache" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Photophobia" "finding"))
        (clinical_finding (snomed_concept "Phonophobia" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable tension headache in headache"
  (diagnosis
    (snomed_concept "Tension-type headache" "disorder")
    probable
  )
  adult
  ;; Flowchart: tightness around head or generalised pressure-like pain
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (or (clinical_finding (snomed_concept "Tightness sensation" "finding") (finding_site (snomed_concept "Head structure" "body structure")))
        (clinical_finding (snomed_concept "Generalized headache" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable muscular neck pain in headache"
  (diagnosis
    (snomed_concept "Myofascial neck pain" "finding")
    probable
  )
  adult
  ;; Flowchart: constant aching pain, tender neck muscles
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Aching pain" "finding") (qualifier (snomed_concept "Continuous" "qualifier value")))
    (clinical_finding (snomed_concept "Tenderness" "finding") (finding_site (snomed_concept "Skeletal muscle structure of neck" "body structure")))
  )
)
(system_diagnosis_rule
  "Diagnose probable giant cell arteritis in headache"
  (diagnosis
    (snomed_concept "Giant cell arteritis" "disorder")
    probable
  )
  adult
  ;; Flowchart: patient > 50 years, pain over temples (age is not representable; see remaining questions)
  (clinical_finding (snomed_concept "Temporal headache" "finding"))
)
;; Pregnant or 1 week postpartum, and BP >= 140/90
(system_priority_evaluation
  "Urgent: headache with pregnancy or onset of postpartum state ≤ 1 weeks ago and systolic blood pressure ≥ 140 mmHg …"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (or (clinical_finding (snomed_concept "Pregnancy" "finding"))
        (<= (onset (clinical_finding (snomed_concept "Postpartum state" "finding"))) (time_ago 1 weeks)))
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 140)
        (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 90))
  )
)
;; BP >= 180/110 and not pregnant. "and not pregnant" only routes to page 148 instead of 177:
;; a pregnant patient with BP >= 180/110 already meets the line above, so inside this "or"
;; the clause changes nothing and is left out (the gate rejects "not"; "no" would need an
;; explicit "not pregnant" record and would miss men)

(system_priority_evaluation
  "Urgent: headache with systolic blood pressure ≥ 180 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180)
  )
)

(system_priority_evaluation
  "Urgent: headache with diastolic blood pressure ≥ 110 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110)
  )
)
;; New sudden asymmetric weakness or numbness of face, arm or leg; difficulty speaking
(system_priority_evaluation
  "Urgent: headache with muscle weakness (sudden onset)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: headache with numbness (sudden onset)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: headache with difficulty talking"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Difficulty talking" "finding"))
  )
)
;; New vision problems or eye pain
(system_priority_evaluation
  "Urgent: headache with abnormal vision (new)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Abnormal vision" "finding") (qualifier (snomed_concept "New" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: headache with pain in eye"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Pain in eye" "finding"))
  )
)
;; Sudden severe headache or dizziness
(system_priority_evaluation
  "Urgent: headache with headache (sudden onset, severe)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: headache with dizziness (sudden onset, severe)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Dizziness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
;; Headache that is getting worse and more frequent
(system_priority_evaluation
  "Urgent: headache with headache (worsening) and frequent headache"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Worsening" "qualifier value")))
    (clinical_finding (snomed_concept "Frequent headache" "finding"))
  )
)
;; Headache that wakes patient or is worse in the morning
(system_priority_evaluation
  "Urgent: headache with wakes up during night"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Wakes up during night" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: headache with morning headache"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Morning headache" "finding"))
  )
)
;; Neck stiffness, drowsy/confused or purple/red rash: meningitis likely
(system_priority_evaluation
  "Urgent: headache with meningitis"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (active (condition (snomed_concept "Meningitis" "disorder")))
  )
)
;; Persistent headache since starting ART
(system_priority_evaluation
  "Urgent: headache with headache (chronic persistent) and procedure Highly active antiretroviral therapy"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Chronic persistent" "qualifier value")))
    (finding (snomed_concept "Procedure" "procedure") (snomed_concept "Highly active antiretroviral therapy" "procedure"))
  )
)
;; Decreased consciousness (-> 18): Reacts to voice, Confused, Reacts to pain or Unresponsive on the
;; consciousness vital
(system_priority_evaluation
  "Urgent: headache with decreased consciousness"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (or (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
        (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
        (clinical_finding (snomed_concept "Responds to pain" "finding"))
        (clinical_finding (snomed_concept "Unresponsive" "finding")))
  )
)
;; Persistent nausea/vomiting (Persistent vomiting is a warning sign)
(system_priority_evaluation
  "Urgent: headache with persistent vomiting"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Persistent vomiting" "disorder"))
  )
)
;; Following a first seizure
(system_priority_evaluation
  "Urgent: headache with seizure (first episode)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Seizure" "finding") (qualifier (snomed_concept "First episode" "qualifier value")))
  )
)
;; Recent head injury
(system_priority_evaluation
  "Urgent: headache with injury of head (recent)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Injury of head" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)
;; Unequal pupils
(system_priority_evaluation
  "Urgent: headache with anisocoria"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Anisocoria" "disorder"))
  )
)
