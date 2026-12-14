;; Page 53 - Throat symptoms
;; Red box: sudden face/tongue swelling makes anaphylaxis possible; page 28's check task, probable
;; and Urgent rules take it from there ("check for anaphylaxis 28"), as on pages 49, 52 and 82.
;; Assess box and flowchart: each question is asked only on the answer its arrow leads from.
(task
  "Check for urgent throat symptom conditions"
  adult
  (or (clinical_finding (snomed_concept "Sore throat" "finding"))
      (clinical_finding (snomed_concept "Difficulty swallowing" "finding"))
      (clinical_finding (snomed_concept "Swallowing painful" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of mouth and/or pharynx" "body structure"))))
  (check_for
    (clinical_finding (snomed_concept "Unable to open mouth" "finding"))
    (clinical_finding (snomed_concept "Unable to swallow" "finding"))

    ;; Red swelling blocking airway (assess airway 16)
    (clinical_finding (snomed_concept "Pharyngeal swelling" "finding"))
    (clinical_finding (snomed_concept "Upper respiratory tract obstruction" "disorder"))

    ;; Sudden face/tongue swelling: anaphylaxis possible (check for anaphylaxis 28)
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
(task
  "Assess throat symptoms not needing urgent attention"
  adult
  (clinical_finding (snomed_concept "Sore throat" "finding"))
  (check_for
    ;; "Ask about swallowing problems" (a Yes asks about white patches: oesophageal candida)
    (clinical_finding (snomed_concept "Difficulty swallowing" "finding"))
    (clinical_finding (snomed_concept "Swallowing painful" "finding"))

    ;; Q1: sore throat and a thick grey layer (pseudomembrane) in throat/nose? -> consider diphtheria
    (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Pharyngeal structure" "body structure")))
    (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Nasal structure" "body structure")))
  )
)
;; Assess: "If difficulty or pain on swallowing, with white patches on cheeks/gums/tongue/palate,
;; oesophageal candida likely 52"
(task
  "Check for white patches in difficult or painful swallowing"
  adult
  (or (clinical_finding (snomed_concept "Difficulty swallowing" "finding"))
      (clinical_finding (snomed_concept "Swallowing painful" "finding")))
  (check_for
    (clinical_finding (snomed_concept "White patches on oral mucosa" "finding"))
  )
)
;; Q1 = No -> Q2: swollen tonsils and any of pus/white patches on tonsils, no cough or no runny nose?
;; (red throat is the viral branch's descriptive box, asked here too)
(task
  "Check tonsils in sore throat without pseudomembrane"
  adult
  (and (clinical_finding (snomed_concept "Sore throat" "finding"))
       (no (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Pharyngeal structure" "body structure"))))
       (no (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Nasal structure" "body structure")))))
  (check_for
    (clinical_finding (snomed_concept "Swelling of tonsil" "finding"))
    (clinical_finding (snomed_concept "Exudate on tonsils" "finding"))
    ;; Cough and runny nose are common symptoms; asked so that a "no" is recorded
    (clinical_finding (snomed_concept "Cough" "finding"))
    (clinical_finding (snomed_concept "Nasal discharge" "finding"))
    (clinical_finding (snomed_concept "Redness of throat" "finding"))
  )
)
;; Red box bullet 4: "If sudden face/tongue swelling and any of ..., check for anaphylaxis 28".
;; The swelling alone makes anaphylaxis possible; page 28 asks the features and exposures.
(system_diagnosis_rule
  "Diagnose possible anaphylaxis from throat symptoms with sudden face/tongue swelling"
  (diagnosis
    (snomed_concept "Anaphylaxis" "disorder")
    possible
  )
  adult
  (or (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose probable oesophageal candida from painful or difficult swallowing"
  (diagnosis
    (snomed_concept "Candidiasis of esophagus" "disorder")
    probable
  )
  adult
  (and
    (or (clinical_finding (snomed_concept "Difficulty swallowing" "finding"))
        (clinical_finding (snomed_concept "Swallowing painful" "finding")))
    (clinical_finding (snomed_concept "White patches on oral mucosa" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose possible diphtheria from throat/nose pseudomembrane"
  (diagnosis
    (snomed_concept "Diphtheria caused by Corynebacterium diphtheriae" "disorder")
    possible
  )
  adult
  ;; Q1 = Yes: sore throat and a thick grey layer (pseudomembrane) in throat/nose; fever is "with or without"
  (and
    (clinical_finding (snomed_concept "Sore throat" "finding"))
    (or (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Pharyngeal structure" "body structure")))
        (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Nasal structure" "body structure"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable bacterial tonsillopharyngitis"
  (diagnosis
    (snomed_concept "Bacterial tonsillitis" "disorder")
    probable
  )
  adult
  (and
    ;; Flowchart follows the Assess box (patient with throat symptoms, anchored to sore throat)
    (clinical_finding (snomed_concept "Sore throat" "finding"))
    ;; Q1 = No: no pseudomembrane in throat/nose
    (no (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Pharyngeal structure" "body structure"))))
    (no (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Nasal structure" "body structure"))))
    ;; Q2 = Yes: swollen tonsils and any of pus/white patches on tonsils, no cough, no runny nose
    (clinical_finding (snomed_concept "Swelling of tonsil" "finding"))
    (or (clinical_finding (snomed_concept "Exudate on tonsils" "finding"))
        (no (clinical_finding (snomed_concept "Cough" "finding")))
        (no (clinical_finding (snomed_concept "Nasal discharge" "finding"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable viral tonsillopharyngitis"
  (diagnosis
    (snomed_concept "Viral tonsillitis" "disorder")
    probable
  )
  adult
  (and
    ;; Flowchart follows the Assess box (patient with throat symptoms, anchored to sore throat)
    (clinical_finding (snomed_concept "Sore throat" "finding"))
    ;; Descriptive box on the No branch: red throat and/or swollen tonsils
    (or (clinical_finding (snomed_concept "Redness of throat" "finding"))
        (clinical_finding (snomed_concept "Swelling of tonsil" "finding")))
    ;; Q1 = No: no pseudomembrane in throat/nose
    (no (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Pharyngeal structure" "body structure"))))
    (no (clinical_finding (snomed_concept "Pseudomembrane" "morphologic abnormality") (finding_site (snomed_concept "Nasal structure" "body structure"))))
    ;; Q2 = No: no swollen tonsils, or swollen tonsils without pus/white patches and with cough and runny nose
    (or (no (clinical_finding (snomed_concept "Swelling of tonsil" "finding")))
        (and (no (clinical_finding (snomed_concept "Exudate on tonsils" "finding")))
             (clinical_finding (snomed_concept "Cough" "finding"))
             (clinical_finding (snomed_concept "Nasal discharge" "finding"))))
  )
)

(system_priority_evaluation
  "Urgent: throat symptoms with unable to open mouth"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Sore throat" "finding"))
        (clinical_finding (snomed_concept "Difficulty swallowing" "finding"))
        (clinical_finding (snomed_concept "Swallowing painful" "finding"))
        (clinical_finding (finding_site (snomed_concept "Structure of mouth and/or pharynx" "body structure"))))
    (clinical_finding (snomed_concept "Unable to open mouth" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: throat symptoms with unable to swallow"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Sore throat" "finding"))
        (clinical_finding (snomed_concept "Difficulty swallowing" "finding"))
        (clinical_finding (snomed_concept "Swallowing painful" "finding"))
        (clinical_finding (finding_site (snomed_concept "Structure of mouth and/or pharynx" "body structure"))))
    (clinical_finding (snomed_concept "Unable to swallow" "finding"))
  )
)
;; Red swelling blocking airway
(system_priority_evaluation
  "Urgent: throat symptoms with pharyngeal swelling and upper respiratory tract obstruction"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Sore throat" "finding"))
        (clinical_finding (snomed_concept "Difficulty swallowing" "finding"))
        (clinical_finding (snomed_concept "Swallowing painful" "finding"))
        (clinical_finding (finding_site (snomed_concept "Structure of mouth and/or pharynx" "body structure"))))
    (clinical_finding (snomed_concept "Pharyngeal swelling" "finding"))
    (clinical_finding (snomed_concept "Upper respiratory tract obstruction" "disorder"))
  )
)
;; Anaphylaxis: no priority rule here. Page 28's Urgent rule on (active Anaphylaxis) decides.
