;; Page 57 - Nausea/vomiting
;; Red box: only the stand-alone signs and the key findings this page owns are asked here. The rest
;; is handed to the page that owns it:
;;   headache (-> 47), chest pain (-> 24): already recorded (common symptom, warning sign);
;;   cholera (-> 59): diarrhoea is a recorded common symptom, page 58 asks watery diarrhoea and the
;;     cholera outbreak area and diagnoses cholera;
;;   peritonitis, appendicitis, pancreatitis: page 56 asks for them once abdominal pain is recorded
;;     (a warning sign) and its probable and Urgent rules are the same as this page's;
;;   abdominal pain/distension and no stools or flatus: page 60 asks once constipation is recorded;
;;   anaphylaxis (-> 28): sudden nausea/vomiting opens the features below; page 28 takes possible
;;     anaphylaxis from here.
;; Drowsy/confused come from the consciousness assessment in the vitals, so are not asked.
(task
  "Check for urgent nausea/vomiting conditions"
  adult
  (or (clinical_finding (snomed_concept "Nausea" "finding"))
      (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
  (check_for
    ;; Neck stiffness, drowsy/confused or purple/red rash: meningitis likely
    (clinical_finding (snomed_concept "Stiff neck" "finding"))
    (clinical_finding (snomed_concept "Purpuric rash" "disorder"))

    ;; Shock / SBP < 80 (SBP from vitals)
    (clinical_finding (snomed_concept "Shock" "disorder"))
    ;; Vomiting blood
    (clinical_finding (snomed_concept "Hematemesis" "disorder"))
    (clinical_finding (snomed_concept "Jaundice" "finding"))
    ;; Rapid deep breathing
    (clinical_finding (snomed_concept "Kussmaul's respiration" "finding"))

    ;; Sudden nausea/vomiting: opens the anaphylaxis features
    (clinical_finding (snomed_concept "Nausea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Finding of vomiting" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; "If sudden nausea/vomiting and any of: generalised itch/rash, face/tongue swelling, wheeze,
;; difficulty breathing, BP < 90/60, dizziness/collapse or exposure to possible allergen, check for
;; anaphylaxis 28". Difficulty breathing (Dyspnea), dizziness, insect bite and BP are already
;; recorded, so not asked. The skin signs use page 82's sudden-onset forms, which page 28's check
;; task shows as answered.
(task
  "Check for anaphylaxis features in sudden nausea/vomiting"
  adult
  (or (clinical_finding (snomed_concept "Nausea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Finding of vomiting" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value"))))
  (check_for
    (clinical_finding (snomed_concept "Generalized pruritus" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Generalized rash" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Wheezing" "finding"))
    (clinical_finding (snomed_concept "Collapse" "finding"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Drug or medicament" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Food" "substance"))
    (clinical_finding (snomed_concept "Insect sting" "disorder"))
  )
)
;; Approach to the patient with nausea/vomiting not needing urgent attention. Vomiting, diarrhoea and
;; fever are already recorded. Epigastric pain opens page 56's dyspepsia questions.
(task
  "Check for causes of nausea/vomiting not needing urgent attention"
  adult
  (or (clinical_finding (snomed_concept "Nausea" "finding"))
      (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
  (check_for
    ;; Thirst, dry mouth or poor skin turgor: dehydration likely
    (clinical_finding (snomed_concept "Increased thirst" "finding"))
    (clinical_finding (snomed_concept "Xerostomia" "finding"))
    (clinical_finding (snomed_concept "Decreased skin turgor" "finding"))

    ;; Recent onset vomiting with cramping abdominal pain, diarrhoea, loss of appetite, body pain or fever
    (clinical_finding (snomed_concept "Abdominal colic" "finding"))
    (clinical_finding (snomed_concept "Loss of appetite" "finding"))
    (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))

    ;; Epigastric pain worse with eating, hunger or lying down/bending forward: page 56 asks which
    (clinical_finding (snomed_concept "Epigastric pain" "finding"))
  )
)
;; Drowsy/confused: the consciousness assessment (reacts to voice, confused, reacts to pain, unresponsive)
(system_diagnosis_rule
  "Diagnose probable meningitis in nausea/vomiting"
  (diagnosis (snomed_concept "Meningitis" "disorder") probable)
  adult
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
    (or (clinical_finding (snomed_concept "Stiff neck" "finding"))
        (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
        (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
        (clinical_finding (snomed_concept "Responds to pain" "finding"))
        (clinical_finding (snomed_concept "Unresponsive" "finding"))
        (clinical_finding (snomed_concept "Purpuric rash" "disorder")))
  )
)
;; "If sudden nausea/vomiting and any of ... check for anaphylaxis 28": page 28's check task,
;; probable rule and Urgent rule take it from here
(system_diagnosis_rule
  "Diagnose possible anaphylaxis in nausea/vomiting"
  (diagnosis (snomed_concept "Anaphylaxis" "disorder") possible)
  adult
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value"))))
    (or (clinical_finding (snomed_concept "Generalized pruritus" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Generalized rash" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        ;; The page does not say the itch/rash or swelling must be sudden: recorded elsewhere without
        ;; the qualifier (e.g. page 82's generalised rash), they count too
        (clinical_finding (snomed_concept "Generalized pruritus" "finding"))
        (clinical_finding (snomed_concept "Generalized rash" "disorder"))
        (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")))
        (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")))
        (clinical_finding (snomed_concept "Wheezing" "finding"))
        ;; Difficulty breathing also matches the recorded Dyspnea common symptom
        (clinical_finding (snomed_concept "Difficulty breathing" "finding"))
        (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
        (< (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60)
        (clinical_finding (snomed_concept "Dizziness" "finding"))
        (clinical_finding (snomed_concept "Collapse" "finding"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Drug or medicament" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Food" "substance"))
        (clinical_finding (snomed_concept "Insect bite - wound" "disorder"))
        (clinical_finding (snomed_concept "Insect sting" "disorder")))
  )
)
(system_diagnosis_rule
  "Diagnose probable dehydration in nausea/vomiting"
  (diagnosis (snomed_concept "Dehydration" "disorder") probable)
  adult
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
    (or (clinical_finding (snomed_concept "Increased thirst" "finding"))
        (clinical_finding (snomed_concept "Xerostomia" "finding"))
        (clinical_finding (snomed_concept "Decreased skin turgor" "finding")))
  )
)
;; "Exclude pregnancy 174"
(system_diagnosis_rule
  "Diagnose possible pregnancy in nausea/vomiting"
  (diagnosis (snomed_concept "Pregnancy" "finding") possible)
  adult
  (or (clinical_finding (snomed_concept "Nausea" "finding"))
      (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
)
;; "Recent onset" is not modelled: any recorded vomiting counts
(system_diagnosis_rule
  "Diagnose probable gastroenteritis in nausea/vomiting"
  (diagnosis (snomed_concept "Inflammation of stomach and intestine" "disorder") probable)
  adult
  (and
    (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
    (or (clinical_finding (snomed_concept "Abdominal colic" "finding"))
        (clinical_finding (snomed_concept "Diarrhea" "finding"))
        (clinical_finding (snomed_concept "Loss of appetite" "finding"))
        (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
        (active (condition (snomed_concept "Fever" "finding"))))
  )
)
;; Dyspepsia and GORD: page 56's "Check for dyspepsia in epigastric pain", probable rules and
;; BMI/waist measure task (the same flowchart box on both pages)

(system_priority_evaluation
  "Urgent: nausea/vomiting with headache"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
    (clinical_finding (snomed_concept "Headache" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: nausea/vomiting with chest pain"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
    (clinical_finding (snomed_concept "Chest pain" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: nausea/vomiting with meningitis"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
    (active (condition (snomed_concept "Meningitis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: nausea/vomiting with shock"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
    (clinical_finding (snomed_concept "Shock" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: nausea/vomiting with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: nausea/vomiting with hematemesis"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
    (clinical_finding (snomed_concept "Hematemesis" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: nausea/vomiting with jaundice"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
    (clinical_finding (snomed_concept "Jaundice" "finding"))
  )
)

;; Drowsy/confused: the consciousness assessment in the vitals
(system_priority_evaluation
  "Urgent: nausea/vomiting with drowsy or confused"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
    (or (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
        (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
        (clinical_finding (snomed_concept "Responds to pain" "finding"))
        (clinical_finding (snomed_concept "Unresponsive" "finding")))
  )
)

(system_priority_evaluation
  "Urgent: nausea/vomiting with kussmaul's respiration"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
    (clinical_finding (snomed_concept "Kussmaul's respiration" "finding"))
  )
)
