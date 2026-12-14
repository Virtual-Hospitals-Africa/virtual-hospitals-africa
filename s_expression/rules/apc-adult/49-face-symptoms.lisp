;; Page 49 - Face symptoms
;; Presenting complaint "face symptoms": no single recorded common symptom or warning sign covers it,
;; so the tasks are anchored to the face findings the page's own tree branches on
;; (swelling of face, face pain, weakness/numbness of face), plus lip and eye swelling (angioedema branch).
;; Red box: only the key findings are asked here; the rest is asked once a key finding is Yes:
;;   sudden face/tongue swelling -> anaphylaxis possible -> page 28's check task, probable and Urgent rules
;;   painful facial swelling with T >= 38 -> red? (facial cellulitis) -> whole eyelid? (orbital cellulitis)
;;   new facial swelling -> blood/protein in urine? (kidney disease)
;;   facial weakness -> forehead involved? unable to close eye? (stroke vs Bell's palsy)
(task
  "Check for urgent face symptom conditions"
  adult
  (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
      (clinical_finding (snomed_concept "Pain in face" "finding"))
      (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
      (clinical_finding (snomed_concept "Numbness of face" "finding"))
      (clinical_finding (snomed_concept "Lip swelling" "finding"))
      (clinical_finding (snomed_concept "Swelling around eyes" "finding"))
      (clinical_finding (finding_site (snomed_concept "Face structure" "body structure")))
  )
  (check_for
    ;; Stroke or TIA: new sudden asymmetric weakness or numbness of face (no/minimal forehead
    ;; involvement: asked in the facial weakness task), arm or leg; difficulty speaking or visual disturbance
    (clinical_finding (snomed_concept "Weakness of face muscles" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Muscle weakness of limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty talking" "finding"))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder"))

    ;; Sudden face/tongue swelling: anaphylaxis possible (check for anaphylaxis 28)
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))

    ;; New swelling of face (a Yes asks about blood/protein in urine: kidney disease)
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "New" "qualifier value")))
  )
)
;; Red box bullet: "Painful red facial swelling and temperature >= 38°C: facial cellulitis likely"
(task
  "Check for facial cellulitis in painful facial swelling with fever"
  adult
  (and (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
       (clinical_finding (snomed_concept "Pain in face" "finding"))
       (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
  (check_for
    (clinical_finding (snomed_concept "Redness of skin of face" "finding"))
  )
)
;; Manage and refer urgently: "If likely facial cellulitis with whole eyelid swollen, red and painful,
;; orbital cellulitis likely"
(task
  "Check for orbital cellulitis in facial cellulitis"
  adult
  (active (condition (snomed_concept "Cellulitis of face" "disorder")))
  (check_for
    (clinical_finding (snomed_concept "Swelling of eyelid" "finding"))
    (clinical_finding (snomed_concept "Erythema of skin of eyelid" "disorder"))
    (clinical_finding (snomed_concept "Pain" "finding") (finding_site (snomed_concept "Eyelid structure" "body structure")))
  )
)
;; Red box bullet: "New swelling of face and blood/protein in urine: kidney disease likely"
(task
  "Check for kidney disease in new facial swelling"
  adult
  (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "New" "qualifier value")))
  (check_for
    (clinical_finding (snomed_concept "Blood in urine" "finding"))
    (clinical_finding (snomed_concept "Proteinuria" "finding"))
  )
)
;; Approach: face pain. Headache is a common symptom, not asked.
(task
  "Check for causes of face pain"
  adult
  (clinical_finding (snomed_concept "Pain in face" "finding"))
  (check_for
    ;; Pain on one side of face (a Yes asks the trigeminal / post-herpetic neuralgia questions)
    (clinical_finding (snomed_concept "Pain in face" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))

    ;; Sinusitis
    (clinical_finding (snomed_concept "Tenderness of face" "finding"))
    (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Thick" "qualifier value")))
    (clinical_finding (snomed_concept "Posterior rhinorrhea" "disorder"))
    (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)
;; Approach: pain on one side of face
(task
  "Check for causes of pain on one side of face"
  adult
  (clinical_finding (snomed_concept "Pain in face" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
  (check_for
    ;; Recurrent intense, superficial, stabbing pain: trigeminal neuralgia likely
    (clinical_finding (snomed_concept "Stabbing pain" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Recurrent" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    ;; Previous shingles on same side of face: post-herpetic neuralgia likely
    (clinical_finding (snomed_concept "History of herpes zoster" "situation"))
  )
)
(task
  "Check for causes of facial weakness"
  adult
  (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
  (check_for
    ;; Forehead involved (unable to wrinkle forehead) or unable to close eye: Bell's palsy, not stroke
    (clinical_finding (snomed_concept "Upper facial weakness" "finding"))
    (clinical_finding (snomed_concept "Unable to close eyes" "finding"))
  )
)
;; Approach: swelling of face. Fever and headache are already recorded.
(task
  "Check for causes of facial swelling"
  adult
  (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
      (clinical_finding (snomed_concept "Lip swelling" "finding"))
      (clinical_finding (snomed_concept "Swelling around eyes" "finding"))
  )
  (check_for
    ;; Angioedema: painless swelling of lips/eyes
    (clinical_finding (snomed_concept "Lip swelling" "finding") (qualifier (snomed_concept "Painless" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling around eyes" "finding") (qualifier (snomed_concept "Painless" "qualifier value")))

    ;; Mumps: painful swelling with fever, headache, body pain
    (clinical_finding (snomed_concept "Pain in face" "finding"))
    (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose possible stroke from face symptoms"
  (diagnosis
    (snomed_concept "Cerebrovascular accident" "disorder")
    possible
  )
  adult
  (or
    ;; "with no/minimal forehead involvement" applies to the face weakness
    (and (clinical_finding (snomed_concept "Weakness of face muscles" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
         (no (clinical_finding (snomed_concept "Upper facial weakness" "finding"))))
    (and (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
             (clinical_finding (snomed_concept "Pain in face" "finding"))
             (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
             (clinical_finding (snomed_concept "Numbness of face" "finding"))
             (clinical_finding (snomed_concept "Lip swelling" "finding"))
             (clinical_finding (snomed_concept "Swelling around eyes" "finding"))
         )
         (or (clinical_finding (snomed_concept "Muscle weakness of limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
             (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
             (clinical_finding (snomed_concept "Difficulty talking" "finding"))
             (clinical_finding (snomed_concept "Visual disturbance" "disorder"))
         )
    )
  )
)
(system_diagnosis_rule
  "Diagnose possible TIA from face symptoms"
  (diagnosis
    (snomed_concept "Transient ischemic attack" "disorder")
    possible
  )
  adult
  (or
    (and (clinical_finding (snomed_concept "Weakness of face muscles" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
         (no (clinical_finding (snomed_concept "Upper facial weakness" "finding"))))
    (and (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
             (clinical_finding (snomed_concept "Pain in face" "finding"))
             (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
             (clinical_finding (snomed_concept "Numbness of face" "finding"))
             (clinical_finding (snomed_concept "Lip swelling" "finding"))
             (clinical_finding (snomed_concept "Swelling around eyes" "finding"))
         )
         (or (clinical_finding (snomed_concept "Muscle weakness of limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
             (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
             (clinical_finding (snomed_concept "Difficulty talking" "finding"))
             (clinical_finding (snomed_concept "Visual disturbance" "disorder"))
         )
    )
  )
)
;; Red box bullet 2: "Sudden face/tongue swelling and any of: ... check for anaphylaxis 28".
;; The swelling alone makes anaphylaxis possible; page 28's check task asks the features and
;; exposures, and its probable and Urgent rules take it from there (as page 82 does).
(system_diagnosis_rule
  "Diagnose possible anaphylaxis from face swelling"
  (diagnosis
    (snomed_concept "Anaphylaxis" "disorder")
    possible
  )
  adult
  (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable facial cellulitis"
  (diagnosis
    (snomed_concept "Cellulitis of face" "disorder")
    probable
  )
  adult
  (and
    ;; Painful red facial swelling and temperature >= 38°C
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
    (clinical_finding (snomed_concept "Pain in face" "finding"))
    (clinical_finding (snomed_concept "Redness of skin of face" "finding"))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
  )
)
(system_diagnosis_rule
  "Diagnose probable orbital cellulitis from facial cellulitis"
  (diagnosis
    (snomed_concept "Orbital cellulitis" "disorder")
    probable
  )
  adult
  (and
    ;; Likely facial cellulitis ...
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
    (clinical_finding (snomed_concept "Pain in face" "finding"))
    (clinical_finding (snomed_concept "Redness of skin of face" "finding"))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
    ;; ... with whole eyelid swollen, red and painful
    (clinical_finding (snomed_concept "Swelling of eyelid" "finding"))
    (clinical_finding (snomed_concept "Erythema of skin of eyelid" "disorder"))
    (clinical_finding (snomed_concept "Pain" "finding") (finding_site (snomed_concept "Eyelid structure" "body structure")))
  )
)
(system_diagnosis_rule
  "Diagnose probable kidney disease from facial swelling"
  (diagnosis
    (snomed_concept "Kidney disease" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "New" "qualifier value")))
    (or (clinical_finding (snomed_concept "Blood in urine" "finding"))
        (clinical_finding (snomed_concept "Proteinuria" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable trigeminal neuralgia"
  (diagnosis
    (snomed_concept "Trigeminal neuralgia" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Pain in face" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Stabbing pain" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Recurrent" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable post-herpetic neuralgia of face"
  (diagnosis
    (snomed_concept "Postherpetic neuralgia" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Pain in face" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "History of herpes zoster" "situation"))
  )
)
(system_diagnosis_rule
  "Diagnose probable sinusitis from face pain"
  (diagnosis
    (snomed_concept "Sinusitis" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Pain in face" "finding"))
    (clinical_finding (snomed_concept "Tenderness of face" "finding"))
    (clinical_finding (snomed_concept "Headache" "finding"))
    (or (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Thick" "qualifier value")))
        (clinical_finding (snomed_concept "Posterior rhinorrhea" "disorder"))
    )
    (clinical_finding (snomed_concept "Common cold" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable Bell's palsy"
  (diagnosis
    (snomed_concept "Bell's palsy" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Weakness of face muscles" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (or (clinical_finding (snomed_concept "Upper facial weakness" "finding"))
        (clinical_finding (snomed_concept "Unable to close eyes" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable angioedema from face swelling"
  (diagnosis
    (snomed_concept "Angioedema" "disorder")
    probable
  )
  adult
  (or (clinical_finding (snomed_concept "Lip swelling" "finding") (qualifier (snomed_concept "Painless" "qualifier value")))
      (clinical_finding (snomed_concept "Swelling around eyes" "finding") (qualifier (snomed_concept "Painless" "qualifier value")))
  )
)
(system_diagnosis_rule
  "Diagnose probable mumps from painful face swelling"
  (diagnosis
    (snomed_concept "Mumps" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
    (clinical_finding (snomed_concept "Pain in face" "finding"))
    (active (condition (snomed_concept "Fever" "finding")))
    (clinical_finding (snomed_concept "Headache" "finding"))
    (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
  )
)
;; Stroke or TIA
(system_priority_evaluation
  "Urgent: face symptoms with stroke, anaphylaxis, facial cellulitis or kidney disease signs: weakness of face muscles (sudden onset, unilateral) and no upper facial weakness"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
        (clinical_finding (snomed_concept "Pain in face" "finding"))
        (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
        (clinical_finding (snomed_concept "Numbness of face" "finding"))
        (clinical_finding (snomed_concept "Lip swelling" "finding"))
        (clinical_finding (snomed_concept "Swelling around eyes" "finding"))
        (clinical_finding (finding_site (snomed_concept "Face structure" "body structure")))
    )
    (clinical_finding (snomed_concept "Weakness of face muscles" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (no (clinical_finding (snomed_concept "Upper facial weakness" "finding")))
  )
)

(system_priority_evaluation
  "Urgent: face symptoms with stroke, anaphylaxis, facial cellulitis or kidney disease signs: numbness (sudden onset, unilateral)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
        (clinical_finding (snomed_concept "Pain in face" "finding"))
        (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
        (clinical_finding (snomed_concept "Numbness of face" "finding"))
        (clinical_finding (snomed_concept "Lip swelling" "finding"))
        (clinical_finding (snomed_concept "Swelling around eyes" "finding"))
        (clinical_finding (finding_site (snomed_concept "Face structure" "body structure")))
    )
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: face symptoms with stroke, anaphylaxis, facial cellulitis or kidney disease signs: muscle weakness of limb (sudden onset, unilateral)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
        (clinical_finding (snomed_concept "Pain in face" "finding"))
        (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
        (clinical_finding (snomed_concept "Numbness of face" "finding"))
        (clinical_finding (snomed_concept "Lip swelling" "finding"))
        (clinical_finding (snomed_concept "Swelling around eyes" "finding"))
        (clinical_finding (finding_site (snomed_concept "Face structure" "body structure")))
    )
    (clinical_finding (snomed_concept "Muscle weakness of limb" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Unilateral" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: face symptoms with stroke, anaphylaxis, facial cellulitis or kidney disease signs: difficulty talking"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
        (clinical_finding (snomed_concept "Pain in face" "finding"))
        (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
        (clinical_finding (snomed_concept "Numbness of face" "finding"))
        (clinical_finding (snomed_concept "Lip swelling" "finding"))
        (clinical_finding (snomed_concept "Swelling around eyes" "finding"))
        (clinical_finding (finding_site (snomed_concept "Face structure" "body structure")))
    )
    (clinical_finding (snomed_concept "Difficulty talking" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: face symptoms with stroke, anaphylaxis, facial cellulitis or kidney disease signs: visual disturbance"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
        (clinical_finding (snomed_concept "Pain in face" "finding"))
        (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
        (clinical_finding (snomed_concept "Numbness of face" "finding"))
        (clinical_finding (snomed_concept "Lip swelling" "finding"))
        (clinical_finding (snomed_concept "Swelling around eyes" "finding"))
        (clinical_finding (finding_site (snomed_concept "Face structure" "body structure")))
    )
    (clinical_finding (snomed_concept "Visual disturbance" "disorder"))
  )
)
;; Anaphylaxis: no priority rule here. Page 28's Urgent rule on (active Anaphylaxis) decides.
;; Facial cellulitis likely / kidney disease likely
(system_priority_evaluation
  "Urgent: face symptoms with stroke, anaphylaxis, facial cellulitis or kidney disease signs: cellulitis of face"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
        (clinical_finding (snomed_concept "Pain in face" "finding"))
        (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
        (clinical_finding (snomed_concept "Numbness of face" "finding"))
        (clinical_finding (snomed_concept "Lip swelling" "finding"))
        (clinical_finding (snomed_concept "Swelling around eyes" "finding"))
        (clinical_finding (finding_site (snomed_concept "Face structure" "body structure")))
    )
    (active (condition (snomed_concept "Cellulitis of face" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: face symptoms with stroke, anaphylaxis, facial cellulitis or kidney disease signs: kidney disease"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
        (clinical_finding (snomed_concept "Pain in face" "finding"))
        (clinical_finding (snomed_concept "Weakness of face muscles" "finding"))
        (clinical_finding (snomed_concept "Numbness of face" "finding"))
        (clinical_finding (snomed_concept "Lip swelling" "finding"))
        (clinical_finding (snomed_concept "Swelling around eyes" "finding"))
        (clinical_finding (finding_site (snomed_concept "Face structure" "body structure")))
    )
    (active (condition (snomed_concept "Kidney disease" "disorder")))
  )
)
