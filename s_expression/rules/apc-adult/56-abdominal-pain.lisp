;; Page 56 - Abdominal pain
;; Red box: the two open tasks ask only the stand-alone red-box signs and the key findings that make
;; each red-box diagnosis possible. Follow-ups:
;;   sudden pain -> anaphylaxis features (page 28 takes possible anaphylaxis from here),
;;   sudden severe upper pain -> pancreatitis possible -> pain spreading to back,
;;   severe right upper pain -> cholecystitis possible -> loss of appetite,
;;   guarding/rigidity with T >= 38 -> abnormal vaginal discharge (infection likely).
;; "No stools or flatus/wind for past 24 hours" is asked by page 60 once constipation is recorded
;; ("If constipated 60"); page 60's Urgent rule covers it with abdominal pain.
(task
  "Check for urgent abdominal pain conditions"
  adult
  (clinical_finding (snomed_concept "Abdominal pain" "finding"))
  (check_for
    ;; Check for pregnancy in all women of child-bearing potential; pregnant with vaginal bleeding -> 177
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
    ;; Recent delivery/miscarriage/termination of pregnancy -> 182
    (clinical_finding (snomed_concept "Postpartum state" "finding"))
    (clinical_finding (snomed_concept "Miscarriage" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
    (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
    ;; Unable to pass urine -> 69
    (clinical_finding (snomed_concept "Unable to void urine" "finding"))

    ;; Key findings: RLQ pain (appendicitis likely with nausea/vomiting/fever, already recorded),
    ;; severe RUQ pain (cholecystitis possible), sudden pain (anaphylaxis features, pancreatitis)
    (clinical_finding (snomed_concept "Right lower quadrant pain" "finding"))
    (clinical_finding (snomed_concept "Right upper quadrant pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Abdominal pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
(task
  "Examine the abdomen for urgent abdominal pain conditions"
  adult
  (clinical_finding (snomed_concept "Abdominal pain" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Jaundice" "finding"))
    ;; Abdominal/pelvic mass; a Yes to an abdominal mass asks whether it is pulsatile
    (clinical_finding (snomed_concept "Abdominal mass" "finding"))
    (clinical_finding (snomed_concept "Mass of pelvic structure" "finding"))
    ;; Guarding or rigidity during peri-umbilical percussion: peritonitis likely
    (clinical_finding (snomed_concept "Abdominal guarding" "finding"))
    (clinical_finding (snomed_concept "Abdominal rigidity" "finding"))
  )
)
;; Pregnant with vaginal bleeding: asked only once pregnancy is recorded
(task
  "Check for vaginal bleeding in pregnancy with abdominal pain"
  adult
  (and (clinical_finding (snomed_concept "Abdominal pain" "finding"))
       (clinical_finding (snomed_concept "Pregnancy" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
  )
)
;; Pulsatile abdominal mass: abdominal aortic aneurysm likely
(task
  "Check for pulsatile abdominal mass"
  adult
  (and (clinical_finding (snomed_concept "Abdominal pain" "finding"))
       (clinical_finding (snomed_concept "Abdominal mass" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Pulsatile mass of abdomen" "finding"))
  )
)
;; "If sudden abdominal pain and any of: generalised itch/rash, face/tongue swelling, difficulty
;; breathing, BP < 90/60, dizziness/collapse or exposure to possible allergen, check for anaphylaxis 28".
;; Difficulty breathing (Dyspnea), dizziness, insect bite and BP are already recorded, so not asked.
;; The skin signs use page 82's sudden-onset forms, which page 28's check task shows as answered.
(task
  "Check for anaphylaxis features in sudden abdominal pain"
  adult
  (clinical_finding (snomed_concept "Abdominal pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  (check_for
    (clinical_finding (snomed_concept "Generalized pruritus" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Generalized rash" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Face structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Swelling" "finding") (finding_site (snomed_concept "Tongue structure" "body structure")) (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Collapse" "finding"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Drug or medicament" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Food" "substance"))
    (clinical_finding (snomed_concept "Insect sting" "disorder"))
  )
)
;; Sudden severe upper abdominal pain: pancreatitis possible
(task
  "Check for sudden severe upper abdominal pain"
  adult
  (clinical_finding (snomed_concept "Abdominal pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  (check_for
    (clinical_finding (snomed_concept "Upper abdominal pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
;; "... spreading to back with nausea/vomiting: pancreatitis likely" (nausea/vomiting already recorded)
(task
  "Check for pancreatitis"
  adult
  (diagnosis (snomed_concept "Pancreatitis" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Pain radiating to lumbar region of back" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to thoracic region left side" "finding"))
    (clinical_finding (snomed_concept "Pain radiating to thoracic region right side" "finding"))
  )
  ;; Pain not spreading to the back means pancreatitis is improbable
  rules_out_diagnosis
)
;; "Severe pain in right upper abdomen with nausea/fever/loss of appetite" (nausea and fever already recorded)
(task
  "Check for cholecystitis"
  adult
  (diagnosis (snomed_concept "Cholecystitis" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Loss of appetite" "finding"))
  )
  ;; No loss of appetite, with no nausea and T < 38, means cholecystitis is improbable
  rules_out_diagnosis
)
;; "Guarding/rigidity ... with temperature >= 38°C and abnormal vaginal discharge, infection likely"
(task
  "Check for abnormal vaginal discharge in guarding with fever"
  adult
  (and (or (clinical_finding (snomed_concept "Abdominal guarding" "finding"))
           (clinical_finding (snomed_concept "Abdominal rigidity" "finding")))
       (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38))
  (check_for
    (clinical_finding (snomed_concept "Vaginal discharge problem" "finding"))
  )
)

;; Approach to the patient with abdominal pain not needing urgent attention: one key finding per branch
(task
  "Check for causes of abdominal pain not needing urgent attention"
  adult
  (clinical_finding (snomed_concept "Abdominal pain" "finding"))
  (check_for
    ;; Cramping pain -> gastroenteritis
    (clinical_finding (snomed_concept "Abdominal colic" "finding"))
    ;; "Is pain in the lower abdomen (and is patient a woman)?" -> dysmenorrhoea, LAP syndrome
    (clinical_finding (snomed_concept "Lower abdominal pain" "finding"))
    ;; "Epigastric pain which is worse with eating, hunger or lying down/bending forward?" -> dyspepsia
    (clinical_finding (snomed_concept "Epigastric pain" "finding"))
    ;; Recurrent pain/discomfort -> IBS
    (clinical_finding (snomed_concept "Recurrent abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Abdominal discomfort" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
  )
)
;; "Cramping abdominal pain with recent onset vomiting, diarrhoea, loss of appetite, body pain or
;; fever": vomiting, diarrhoea and fever are already recorded
(task
  "Check for gastroenteritis in cramping abdominal pain"
  adult
  (clinical_finding (snomed_concept "Abdominal colic" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Loss of appetite" "finding"))
    (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
  )
)
;; Lower abdominal pain (Yes branch): dysmenorrhoea, then abnormal discharge or pain on moving cervix
(task
  "Check for dysmenorrhoea and LAP syndrome in lower abdominal pain"
  adult
  (clinical_finding (snomed_concept "Lower abdominal pain" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Abdominal colic" "finding") (finding_site (snomed_concept "Lower abdomen structure" "body structure")) (qualifier (snomed_concept "During menstruation" "qualifier value")))
    (clinical_finding (snomed_concept "Vaginal discharge problem" "finding"))
    (clinical_finding (snomed_concept "Pain on movement of cervix" "finding"))
  )
)
;; Epigastric pain: is it worse with eating, hunger or lying down/bending forward? (also opened by page 57)
(task
  "Check for dyspepsia in epigastric pain"
  adult
  (clinical_finding (snomed_concept "Epigastric pain" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Epigastric pain" "finding") (qualifier (snomed_concept "Postprandial" "qualifier value")))
    (clinical_finding (snomed_concept "Hunger pain" "finding"))
    (clinical_finding (snomed_concept "Pain aggravated by position" "finding"))
  )
)
(task
  "Measure waist circumference and BMI for dyspepsia"
  adult
  (active (condition (snomed_concept "Indigestion" "finding")))
  (measure
    (measurement (snomed_concept "Body mass index" "observable entity") kg/m²)
    (measurement (snomed_concept "Waist circumference" "observable entity") cm)
  )
)
;; "If recurrent pain/discomfort and >= 2 of: ..."
(task
  "Check for irritable bowel syndrome in recurrent abdominal pain"
  adult
  (or (clinical_finding (snomed_concept "Recurrent abdominal pain" "finding"))
      (clinical_finding (snomed_concept "Abdominal discomfort" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
  (check_for
    (clinical_finding (snomed_concept "Distension of abdomen" "finding"))
    (clinical_finding (snomed_concept "Abnormal frequency of defecation" "finding"))
    (clinical_finding (snomed_concept "Abnormal feces" "finding"))
    (clinical_finding (snomed_concept "Mucus in stool" "finding"))
  )
)

;; Red box "X likely" diagnoses
(system_diagnosis_rule
  "Diagnose probable abdominal aortic aneurysm from abdominal pain"
  (diagnosis (snomed_concept "Abdominal aortic aneurysm" "disorder") probable)
  adult
  (clinical_finding (snomed_concept "Pulsatile mass of abdomen" "finding"))
)
;; Also page 57's "pain in right lower abdomen: appendicitis likely" (with nausea/vomiting)
(system_diagnosis_rule
  "Diagnose probable appendicitis from abdominal pain"
  (diagnosis (snomed_concept "Appendicitis" "disorder") probable)
  adult
  (and
    (clinical_finding (snomed_concept "Right lower quadrant pain" "finding"))
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
        (active (condition (snomed_concept "Fever" "finding"))))
  )
)
;; Also page 57's "guarding or rigidity during peri-umbilical percussion: peritonitis likely"
(system_diagnosis_rule
  "Diagnose probable peritonitis from abdominal pain"
  (diagnosis (snomed_concept "Peritonitis" "disorder") probable)
  adult
  (or (clinical_finding (snomed_concept "Abdominal guarding" "finding"))
      (clinical_finding (snomed_concept "Abdominal rigidity" "finding")))
)
(system_diagnosis_rule
  "Diagnose possible cholecystitis from severe right upper abdominal pain"
  (diagnosis (snomed_concept "Cholecystitis" "disorder") possible)
  adult
  (clinical_finding (snomed_concept "Right upper quadrant pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
)
(system_diagnosis_rule
  "Diagnose probable cholecystitis from abdominal pain"
  (diagnosis (snomed_concept "Cholecystitis" "disorder") probable)
  adult
  (and
    (clinical_finding (snomed_concept "Right upper quadrant pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (active (condition (snomed_concept "Fever" "finding")))
        (clinical_finding (snomed_concept "Loss of appetite" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose possible pancreatitis from sudden severe upper abdominal pain"
  (diagnosis (snomed_concept "Pancreatitis" "disorder") possible)
  adult
  (clinical_finding (snomed_concept "Upper abdominal pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
)
;; Also page 57's "sudden severe upper abdominal pain spreading to back: pancreatitis likely"
(system_diagnosis_rule
  "Diagnose probable pancreatitis from abdominal pain"
  (diagnosis (snomed_concept "Pancreatitis" "disorder") probable)
  adult
  (and
    (clinical_finding (snomed_concept "Upper abdominal pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (or (clinical_finding (snomed_concept "Pain radiating to lumbar region of back" "finding"))
        (clinical_finding (snomed_concept "Pain radiating to thoracic region left side" "finding"))
        (clinical_finding (snomed_concept "Pain radiating to thoracic region right side" "finding")))
    (or (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable infection from abdominal pain with guarding, fever and vaginal discharge"
  (diagnosis (snomed_concept "Infectious disease" "disorder") probable)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abdominal guarding" "finding"))
        (clinical_finding (snomed_concept "Abdominal rigidity" "finding")))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
    (clinical_finding (snomed_concept "Vaginal discharge problem" "finding"))
  )
)
;; "If sudden abdominal pain and any of ... check for anaphylaxis 28": page 28's check task,
;; probable rule and Urgent rule take it from here
(system_diagnosis_rule
  "Diagnose possible anaphylaxis from sudden abdominal pain"
  (diagnosis (snomed_concept "Anaphylaxis" "disorder") possible)
  adult
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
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

;; Approach to the patient with abdominal pain not needing urgent attention
(system_diagnosis_rule
  "Diagnose probable gastroenteritis from abdominal pain"
  (diagnosis (snomed_concept "Inflammation of stomach and intestine" "disorder") probable)
  adult
  (and
    (clinical_finding (snomed_concept "Abdominal colic" "finding"))
    (or (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
        (clinical_finding (snomed_concept "Diarrhea" "finding"))
        (clinical_finding (snomed_concept "Loss of appetite" "finding"))
        (clinical_finding (snomed_concept "Generalized aches and pains" "finding"))
        (active (condition (snomed_concept "Fever" "finding"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable dysmenorrhoea from abdominal pain"
  (diagnosis (snomed_concept "Dysmenorrhea" "disorder") probable)
  adult
  (clinical_finding (snomed_concept "Abdominal colic" "finding") (finding_site (snomed_concept "Lower abdomen structure" "body structure")) (qualifier (snomed_concept "During menstruation" "qualifier value")))
)
;; "Abnormal vaginal discharge or pain on moving the cervix: treat for lower abdominal pain (LAP)
;; syndrome 64". Page 64's LAP rule needs both discharge and pain on moving the cervix; this page
;; draws either one.
(system_diagnosis_rule
  "Diagnose probable LAP syndrome from lower abdominal pain"
  (diagnosis (snomed_concept "Female pelvic inflammatory disease" "disorder") probable)
  adult
  (and
    (clinical_finding (snomed_concept "Lower abdominal pain" "finding"))
    (or (clinical_finding (snomed_concept "Vaginal discharge problem" "finding"))
        (clinical_finding (snomed_concept "Pain on movement of cervix" "finding")))
  )
)
;; Dyspepsia: also page 57's "epigastric pain worse with eating, hunger or lying down/bending forward"
(system_diagnosis_rule
  "Diagnose probable dyspepsia from abdominal pain"
  (diagnosis (snomed_concept "Indigestion" "finding") probable)
  adult
  (or
    (clinical_finding (snomed_concept "Epigastric pain" "finding") (qualifier (snomed_concept "Postprandial" "qualifier value")))
    (and
      (clinical_finding (snomed_concept "Epigastric pain" "finding"))
      (or (clinical_finding (snomed_concept "Hunger pain" "finding"))
          (clinical_finding (snomed_concept "Pain aggravated by position" "finding"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable GORD from dyspepsia with raised BMI and waist"
  (diagnosis (snomed_concept "Gastroesophageal reflux disease" "disorder") probable)
  adult
  (and
    (or
      (clinical_finding (snomed_concept "Epigastric pain" "finding") (qualifier (snomed_concept "Postprandial" "qualifier value")))
      (and
        (clinical_finding (snomed_concept "Epigastric pain" "finding"))
        (or (clinical_finding (snomed_concept "Hunger pain" "finding"))
            (clinical_finding (snomed_concept "Pain aggravated by position" "finding")))))
    (>= (measurement (snomed_concept "Body mass index" "observable entity") kg/m²) 25)
    ;; page: >= 80cm (woman) or >= 94cm (man); sex cannot be expressed, so the lower cut-off is used
    (>= (measurement (snomed_concept "Waist circumference" "observable entity") cm) 80)
  )
)
(system_diagnosis_rule
  "Diagnose probable irritable bowel syndrome from abdominal pain"
  (diagnosis (snomed_concept "Irritable bowel syndrome" "disorder") probable)
  adult
  (and
    (or (clinical_finding (snomed_concept "Recurrent abdominal pain" "finding"))
        (clinical_finding (snomed_concept "Abdominal discomfort" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
    ;; "pain relieved with passing stool" has no SNOMED concept and is not encoded
    (any2
      (clinical_finding (snomed_concept "Distension of abdomen" "finding"))
      (or (clinical_finding (snomed_concept "Abnormal frequency of defecation" "finding"))
          (clinical_finding (snomed_concept "Abnormal feces" "finding")))
      (clinical_finding (snomed_concept "Mucus in stool" "finding")))
  )
)

;; Red box: "Give urgent attention to the patient with abdominal pain and any of:"
(system_priority_evaluation
  "Urgent: abdominal pain with chest pain"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Chest pain" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with pregnancy and bleeding from vagina"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
    (clinical_finding (snomed_concept "Bleeding from vagina" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with postpartum state"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Postpartum state" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with miscarriage (recent)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Miscarriage" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with induced termination of pregnancy (recent)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Induced termination of pregnancy" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with blood glucose status ≥ 11.1 mmol/L"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (>= (measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L) 11.1)
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with unable to void urine"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Unable to void urine" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with jaundice"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Jaundice" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with abdominal mass"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Abdominal mass" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with mass of pelvic structure"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Mass of pelvic structure" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with abdominal aortic aneurysm"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (active (condition (snomed_concept "Abdominal aortic aneurysm" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with appendicitis"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (active (condition (snomed_concept "Appendicitis" "disorder")))
  )
)

;; Also covers "infection likely", which needs guarding/rigidity and so is always peritonitis too
(system_priority_evaluation
  "Urgent: abdominal pain with peritonitis"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (active (condition (snomed_concept "Peritonitis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with cholecystitis"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (active (condition (snomed_concept "Cholecystitis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: abdominal pain with pancreatitis"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (active (condition (snomed_concept "Pancreatitis" "disorder")))
  )
)
