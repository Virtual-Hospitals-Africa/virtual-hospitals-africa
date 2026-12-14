;; Page 51 - Nose symptoms
;; Each question on the approach chart is asked only on the finding its column starts from.
;; Diphtheria ("If sore throat, mild fever and a thick grey layer in nose/throat, consider diphtheria
;; 53") is page 53's: its sore-throat task asks about the pseudomembrane in throat and nose.
(task
  "Check for urgent nose symptom conditions"
  adult
  ;; "nose symptoms": general concept; Nasal discharge, Nasal congestion and Bleeding from nose are descendants
  (or
    (clinical_finding (snomed_concept "Nose finding" "finding"))
    (clinical_finding (finding_site (snomed_concept "Nasal structure" "body structure")))
  )
  (check_for
    ;; Head injury with clear watery discharge from nose (-> 30)
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Clear" "qualifier value")) (qualifier (snomed_concept "Watery" "qualifier value")))
  )
)
(task
  "Check for causes of nose symptoms"
  adult
  ;; "nose symptoms": general concept; Nasal discharge, Nasal congestion and Bleeding from nose are descendants
  (or
    (clinical_finding (snomed_concept "Nose finding" "finding"))
    (clinical_finding (finding_site (snomed_concept "Nasal structure" "body structure")))
  )
  (check_for
    ;; The page's symptom columns: blocked/runny nose (runny nose is a common symptom), bleeding nose
    (clinical_finding (snomed_concept "Nasal congestion" "finding"))
    (clinical_finding (snomed_concept "Bleeding from nose" "finding"))

    ;; Sinusitis column starts from a recent common cold (a Yes asks about sinus tenderness)
    (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)
;; Blocked/runny nose with sore throat or fever for less than 3 days -> any of temperature >= 38,
;; chills, nausea, sore muscles? (temperature is a vital; nausea and muscle pain are common symptoms)
(task
  "Check for chills in recent blocked or runny nose with sore throat or fever"
  adult
  (and (or (clinical_finding (snomed_concept "Nasal discharge" "finding"))
           (clinical_finding (snomed_concept "Nasal congestion" "finding")))
       (or (<= (onset (clinical_finding (snomed_concept "Sore throat" "finding"))) (time_ago 3 days))
           (<= (onset (active (condition (snomed_concept "Fever" "finding")))) (time_ago 3 days))))
  (check_for
    (clinical_finding (snomed_concept "Chill" "finding"))
  )
)
;; Pain when pushing on forehead/cheeks, headache worse on bending forward, recent common cold
(task
  "Check for sinusitis in nose symptoms after a recent common cold"
  adult
  (and (or (clinical_finding (snomed_concept "Nasal discharge" "finding"))
           (clinical_finding (snomed_concept "Nasal congestion" "finding")))
       (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value"))))
  (check_for
    (clinical_finding (snomed_concept "Tenderness over frontal sinus" "finding"))
    (clinical_finding (snomed_concept "Tenderness over maxillary sinus" "finding"))
  )
)
;; Recurrent sneezing or itchy/runny/blocked nose most days for > 4 weeks: only asked once the nose
;; symptom has lasted 4 weeks
(task
  "Check for allergic rhinitis in nose symptoms for more than 4 weeks"
  adult
  (>= (onset (clinical_finding (snomed_concept "Nose finding" "finding"))) (time_ago 4 weeks))
  (check_for
    (clinical_finding (snomed_concept "Sneezing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
    (clinical_finding (snomed_concept "Itching" "finding") (finding_site (snomed_concept "Nasal structure" "body structure")) (qualifier (snomed_concept "Recurrent" "qualifier value")))
    (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
    (clinical_finding (snomed_concept "Nasal congestion" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
  )
)
;; Runny nose with persistent cough and/or frequent throat clearing
(task
  "Check for postnasal drip in runny nose"
  adult
  (clinical_finding (snomed_concept "Nasal discharge" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Persistent cough" "finding"))
    (clinical_finding (snomed_concept "Clearing throat - hawking" "finding") (qualifier (snomed_concept "Frequent" "qualifier value")))
  )
)
;; Bleeding nose: if continually rubbing or itchy nose, consider allergic rhinitis
(task
  "Check for rubbing or itchy nose in bleeding nose"
  adult
  (clinical_finding (snomed_concept "Bleeding from nose" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Repetitive rubbing of body parts" "finding") (finding_site (snomed_concept "Nasal structure" "body structure")))
    (clinical_finding (snomed_concept "Itching" "finding") (finding_site (snomed_concept "Nasal structure" "body structure")))
  )
)
(system_diagnosis_rule
  "Diagnose probable common cold from nose symptoms"
  (diagnosis
    (snomed_concept "Common cold" "disorder")
    probable
  )
  adult
  (and
    ;; Blocked/runny nose
    (or (clinical_finding (snomed_concept "Nasal discharge" "finding"))
        (clinical_finding (snomed_concept "Nasal congestion" "finding")))
    ;; Sore throat or fever for less than 3 days
    (or (<= (onset (clinical_finding (snomed_concept "Sore throat" "finding"))) (time_ago 3 days))
        (<= (onset (active (condition (snomed_concept "Fever" "finding")))) (time_ago 3 days)))
    ;; Any of: temperature >= 38, chills, nausea, sore muscles? -> No
    (< (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
    (no (clinical_finding (snomed_concept "Chill" "finding")))
    (no (clinical_finding (snomed_concept "Nausea" "finding")))
    (no (clinical_finding (snomed_concept "Muscle pain" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable acute viral infection from nose symptoms"
  (diagnosis
    (snomed_concept "Acute viral disease" "disorder")
    probable
  )
  adult
  (and
    ;; Blocked/runny nose
    (or (clinical_finding (snomed_concept "Nasal discharge" "finding"))
        (clinical_finding (snomed_concept "Nasal congestion" "finding")))
    ;; Sore throat or fever for less than 3 days
    (or (<= (onset (clinical_finding (snomed_concept "Sore throat" "finding"))) (time_ago 3 days))
        (<= (onset (active (condition (snomed_concept "Fever" "finding")))) (time_ago 3 days)))
    ;; Any of: temperature >= 38, chills, nausea, sore muscles? -> Yes
    (or (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
        (clinical_finding (snomed_concept "Chill" "finding"))
        (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Muscle pain" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable sinusitis from nose symptoms"
  (diagnosis
    (snomed_concept "Sinusitis" "disorder")
    probable
  )
  adult
  (and
    (or (clinical_finding (snomed_concept "Nasal discharge" "finding"))
        (clinical_finding (snomed_concept "Nasal congestion" "finding")))
    ;; Pain when pushing on forehead/cheeks
    (or (clinical_finding (snomed_concept "Tenderness over frontal sinus" "finding"))
        (clinical_finding (snomed_concept "Tenderness over maxillary sinus" "finding")))
    ;; Headache worse on bending forward (no precoordinated concept; general Headache used)
    (clinical_finding (snomed_concept "Headache" "finding"))
    ;; Recent common cold
    (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable allergic rhinitis from nose symptoms"
  (diagnosis
    (snomed_concept "Allergic rhinitis" "disorder")
    probable
  )
  adult
  ;; Recurrent sneezing or itchy/runny/blocked nose most days for > 4 weeks
  (and
    (>= (onset (clinical_finding (snomed_concept "Nose finding" "finding"))) (time_ago 4 weeks))
    (or (clinical_finding (snomed_concept "Sneezing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
        (clinical_finding (snomed_concept "Itching" "finding") (finding_site (snomed_concept "Nasal structure" "body structure")) (qualifier (snomed_concept "Recurrent" "qualifier value")))
        (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
        (clinical_finding (snomed_concept "Nasal congestion" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable postnasal drip from nose symptoms"
  (diagnosis
    (snomed_concept "Posterior rhinorrhea" "disorder")
    probable
  )
  adult
  ;; Runny nose with persistent cough and/or frequent throat clearing
  (and (clinical_finding (snomed_concept "Nasal discharge" "finding"))
       (or (clinical_finding (snomed_concept "Persistent cough" "finding"))
           (clinical_finding (snomed_concept "Clearing throat - hawking" "finding") (qualifier (snomed_concept "Frequent" "qualifier value")))))
)
(system_diagnosis_rule
  "Diagnose possible allergic rhinitis from nosebleed"
  (diagnosis
    (snomed_concept "Allergic rhinitis" "disorder")
    possible
  )
  adult
  ;; Bleeding nose: if continually rubbing or itchy nose, consider allergic rhinitis
  (and (clinical_finding (snomed_concept "Bleeding from nose" "finding"))
       (or (clinical_finding (snomed_concept "Repetitive rubbing of body parts" "finding") (finding_site (snomed_concept "Nasal structure" "body structure")))
           (clinical_finding (snomed_concept "Itching" "finding") (finding_site (snomed_concept "Nasal structure" "body structure")))))
)
(system_priority_evaluation
  "Urgent: nose symptoms with head injury and clear watery nasal discharge"
  adult
  Urgent
  ;; The nose-symptom complaint is implied by the clear watery nasal discharge itself
  (and (clinical_finding (snomed_concept "Injury of head" "disorder"))
       (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Clear" "qualifier value")) (qualifier (snomed_concept "Watery" "qualifier value"))))
)
