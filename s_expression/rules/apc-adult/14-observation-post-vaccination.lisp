;; Page 14 - Observation post vaccination
;; See 14-observation-post-vaccination-flowchart.md. The red box is the pointer "Treat as
;; anaphylaxis 28"; the logic that leads to it ("Are 2 or more body systems involved?" and the
;; two No branches) sits outside it and is encoded here.
;; Gate, then follow up: the open task asks one question per body system, except the
;; skin/mucosal system, which is asked item by item because the "isolated rash" branch needs to
;; tell the hives apart from the other skin signs. Questions the flowchart only reaches through a
;; Yes (generalised urticaria, significant tongue/lip swelling, respiratory distress) are asked in
;; their own task, opened by that Yes. Dizziness, cough, shortness of breath, nausea, vomiting and
;; diarrhoea are common symptoms and oxygen saturation and BP are vitals: already recorded.
(task
  "Check for adverse reaction after vaccination"
  adult
  (clinical_finding (snomed_concept "Vaccination given" "situation"))
  (check_for
    ;; Feeling faint/unwell symptoms: light-headedness, feeling warm or cold, sweating,
    ;; palpitations, visual 'blurring', reduced hearing, pallor reported by onlookers
    (clinical_finding (snomed_concept "Feeling faint" "finding"))

    ;; Skin/mucosal symptoms
    (clinical_finding (snomed_concept "Itching" "finding"))
    (clinical_finding (snomed_concept "Urticaria" "disorder"))
    ;; Swelling of eyes, lips, tongue, face, or hands/feet
    (clinical_finding (snomed_concept "Angioedema" "disorder"))
    (clinical_finding (snomed_concept "Nasal congestion" "finding"))

    ;; Respiratory symptoms: wheeze, throat tightness, stridor, hoarseness, trouble swallowing,
    ;; drooling (cough, shortness of breath and sats < 92% are already recorded)
    (clinical_finding (snomed_concept "Respiratory finding" "finding"))

    ;; Gastrointestinal symptoms: cramps (nausea, vomiting and diarrhoea are already recorded)
    (clinical_finding (snomed_concept "Gastrointestinal symptom" "finding"))
  )
)
;; "Does patient have generalised urticaria (raised red rash/hives) involving the whole body?"
(task
  "Check whether the hives cover the whole body after vaccination"
  adult
  (and (clinical_finding (snomed_concept "Vaccination given" "situation"))
       (clinical_finding (snomed_concept "Urticaria" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Urticaria" "disorder") (qualifier (snomed_concept "Generalized" "qualifier value")))
  )
)
;; "Are signs or symptoms serious or life-threatening ... significant swelling of the tongue or lips?"
(task
  "Check for significant tongue or lip swelling after vaccination"
  adult
  (and (clinical_finding (snomed_concept "Vaccination given" "situation"))
       (clinical_finding (snomed_concept "Angioedema" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Lip structure" "body structure")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
;; "Are signs or symptoms serious or life-threatening ... respiratory distress?"
(task
  "Check for respiratory distress after vaccination"
  adult
  (and (clinical_finding (snomed_concept "Vaccination given" "situation"))
       (or (clinical_finding (snomed_concept "Respiratory finding" "finding"))
           (clinical_finding (snomed_concept "Cough" "finding"))
           (clinical_finding (snomed_concept "Dyspnea" "finding"))
           (< (measurement (snomed_concept "Hemoglobin saturation with oxygen" "observable entity") %) 92)))
  (check_for
    (clinical_finding (snomed_concept "Respiratory distress" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable anaphylaxis after vaccination"
  (diagnosis
    (snomed_concept "Anaphylaxis" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Vaccination given" "situation"))
    (or
      ;; Are 2 or more body systems involved? (each group counts once)
      (any2
        ;; Feeling faint/unwell symptoms (counted whether or not they improved quickly: not representable)
        (or
          (clinical_finding (snomed_concept "Feeling faint" "finding"))
          (clinical_finding (snomed_concept "Dizziness" "finding"))
        )
        ;; Skin/mucosal symptoms
        (or
          (clinical_finding (snomed_concept "Itching" "finding"))
          (clinical_finding (snomed_concept "Urticaria" "disorder"))
          (clinical_finding (snomed_concept "Angioedema" "disorder"))
          (clinical_finding (snomed_concept "Nasal congestion" "finding"))
        )
        ;; Respiratory symptoms
        (or
          (clinical_finding (snomed_concept "Respiratory finding" "finding"))
          (clinical_finding (snomed_concept "Cough" "finding"))
          (clinical_finding (snomed_concept "Dyspnea" "finding"))
          (< (measurement (snomed_concept "Hemoglobin saturation with oxygen" "observable entity") %) 92)
        )
        ;; Gastrointestinal symptoms
        (or
          (clinical_finding (snomed_concept "Gastrointestinal symptom" "finding"))
          (clinical_finding (snomed_concept "Nausea" "finding"))
          (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
          (clinical_finding (snomed_concept "Diarrhea" "finding"))
        )
      )
      ;; No. Generalised urticaria involving the whole body?
      (clinical_finding (snomed_concept "Urticaria" "disorder") (qualifier (snomed_concept "Generalized" "qualifier value")))
      ;; No. Serious or life-threatening, even if only single body system?
      (active (condition (snomed_concept "Low blood pressure" "disorder")))
      (clinical_finding (snomed_concept "Respiratory distress" "finding"))
      (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
      (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Lip structure" "body structure")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable pseudoallergic rash after vaccination"
  (diagnosis
    (snomed_concept "Non-allergic hypersensitivity reaction" "disorder")
    probable
  )
  adult
  ;; Isolated raised red rash, no other associated symptoms, patient remains well
  (and
    (clinical_finding (snomed_concept "Vaccination given" "situation"))
    (clinical_finding (snomed_concept "Urticaria" "disorder"))
    ;; not the whole body
    (no (clinical_finding (snomed_concept "Urticaria" "disorder") (qualifier (snomed_concept "Generalized" "qualifier value"))))
    ;; no other skin/mucosal symptom
    (no (clinical_finding (snomed_concept "Itching" "finding")))
    (no (clinical_finding (snomed_concept "Angioedema" "disorder")))
    (no (clinical_finding (snomed_concept "Nasal congestion" "finding")))
    ;; no other body system
    (no (clinical_finding (snomed_concept "Feeling faint" "finding")))
    (no (clinical_finding (snomed_concept "Respiratory finding" "finding")))
    (no (clinical_finding (snomed_concept "Gastrointestinal symptom" "finding")))
    ;; No low blood pressure: BP measured and not below 90/60
    (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
    (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60)
  )
)
