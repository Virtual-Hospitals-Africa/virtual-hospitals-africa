;; Page 45 - Collapse/Falls
;; See 45-collapse-falls-flowchart.md. Red-box items that are already recorded are not asked again:
;; recent injury (trauma assessment) and decreased consciousness (ACVPU) are vitals, seizure, chest
;; pain and abdominal pain are warning signs, difficulty breathing (Dyspnea) and backache are common
;; symptoms, pulse, glucose and SBP are vitals, known diabetes is patient history.
;; "Sudden collapse and any of ... check for anaphylaxis 28": only the sudden collapse is asked here;
;; page 28's follow-up asks the allergy signs and exposures and decides urgency.
(task
  "Check for urgent collapse/falls conditions"
  adult
  (or (clinical_finding (snomed_concept "Collapse" "finding"))
      (clinical_finding (snomed_concept "Falls" "finding")))
  (check_for
    ;; New sudden asymmetric weakness or numbness of face, arm or leg (the general concepts cover all
    ;; three sites); difficulty speaking or visual disturbance: consider stroke or TIA 152
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))

    ;; Sudden collapse: anaphylaxis possible (check for anaphylaxis 28)
    (clinical_finding (snomed_concept "Collapse" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))

    (clinical_finding (snomed_concept "Shock" "disorder"))

    ;; Heart: palpitations, irregular pulse, family history, abnormal ECG or known heart problem,
    ;; collapse with exercise
    (clinical_finding (snomed_concept "Palpitations" "finding"))
    (clinical_finding (snomed_concept "Pulse irregular" "finding"))
    (clinical_finding (snomed_concept "Family history of syncope" "situation"))
    (clinical_finding (snomed_concept "Family history of sudden death" "situation"))
    (clinical_finding (snomed_concept "Electrocardiogram abnormal" "finding"))
    (clinical_finding (snomed_concept "Heart disease" "disorder"))
    (clinical_finding (snomed_concept "Collapse" "finding") (qualifier (snomed_concept "During exercise" "qualifier value")))

    (clinical_finding (snomed_concept "Vaccination given" "situation"))

    ;; Vomited blood or blood in stool
    (clinical_finding (snomed_concept "Hematemesis" "disorder"))
    (clinical_finding (snomed_concept "Hematochezia" "finding"))
  )
)
;; Red box, asked once abdominal pain (an adult warning sign) is recorded: severe abdominal pain;
;; pregnant or missed/overdue period with abdominal pain and vaginal bleeding 177
(task
  "Check for severe abdominal pain or pregnancy with bleeding in collapse/falls"
  adult
  (and (or (clinical_finding (snomed_concept "Collapse" "finding"))
           (clinical_finding (snomed_concept "Falls" "finding")))
       (clinical_finding (snomed_concept "Abdominal pain" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Abdominal pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
    (clinical_finding (snomed_concept "Missed period" "finding"))
    (clinical_finding (snomed_concept "Menstrual period late" "finding"))
    (clinical_finding (snomed_concept "Abnormal vaginal bleeding" "finding"))
  )
)
;; Red box: severe back pain, asked once backache (a common symptom) is recorded
(task
  "Check for severe back pain in collapse/falls"
  adult
  (and (or (clinical_finding (snomed_concept "Collapse" "finding"))
           (clinical_finding (snomed_concept "Falls" "finding")))
       (clinical_finding (snomed_concept "Backache" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Backache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
;; Q1: "Measure BP after lying for 5 minutes and again after standing for 3 minutes"
(task
  "Measure lying and standing blood pressure after collapse/falls"
  adult
  (or (clinical_finding (snomed_concept "Collapse" "finding"))
      (clinical_finding (snomed_concept "Falls" "finding")))
  (measure
    (measurement (snomed_concept "Lying systolic blood pressure" "observable entity") mmHg)
    (measurement (snomed_concept "Lying diastolic blood pressure" "observable entity") mmHg)
    (measurement (snomed_concept "Standing systolic blood pressure" "observable entity") mmHg)
    (measurement (snomed_concept "Standing diastolic blood pressure" "observable entity") mmHg)
    (measurement (snomed_concept "Level of reduction in systolic blood pressure on standing" "observable entity") mmHg)
  )
)
;; Q1 = No: Was patient breathing very quickly or deeply immediately before or during the collapse?
(task
  "Check for fast or deep breathing before collapse"
  adult
  (and (or (clinical_finding (snomed_concept "Collapse" "finding"))
           (clinical_finding (snomed_concept "Falls" "finding")))
       (< (measurement (snomed_concept "Level of reduction in systolic blood pressure on standing" "observable entity") mmHg) 20))
  (check_for
    (clinical_finding (snomed_concept "Tachypnea" "finding"))
    (clinical_finding (snomed_concept "Excessively deep breathing" "finding"))
  )
)
;; Q2 = No: Did patient have dizziness, light-headedness, nausea, sweating, weakness or vision
;; changes before the collapse? (dizziness and nausea are common symptoms, already recorded)
(task
  "Check for faint warning symptoms before collapse"
  adult
  (and (or (clinical_finding (snomed_concept "Collapse" "finding"))
           (clinical_finding (snomed_concept "Falls" "finding")))
       (< (measurement (snomed_concept "Level of reduction in systolic blood pressure on standing" "observable entity") mmHg) 20)
       (no (clinical_finding (snomed_concept "Tachypnea" "finding")))
       (no (clinical_finding (snomed_concept "Excessively deep breathing" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Lightheadedness" "finding"))
    (clinical_finding (snomed_concept "Sweating" "finding"))
    (clinical_finding (snomed_concept "Asthenia" "finding"))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose possible stroke after collapse/falls"
  (diagnosis
    (snomed_concept "Cerebrovascular accident" "disorder")
    possible
  )
  adult
  (and (or (clinical_finding (snomed_concept "Collapse" "finding"))
           (clinical_finding (snomed_concept "Falls" "finding")))
       (or (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
           (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
           (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
           (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
       )
  )
)
(system_diagnosis_rule
  "Diagnose possible TIA after collapse/falls"
  (diagnosis
    (snomed_concept "Transient ischemic attack" "disorder")
    possible
  )
  adult
  (and (or (clinical_finding (snomed_concept "Collapse" "finding"))
           (clinical_finding (snomed_concept "Falls" "finding")))
       (or (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
           (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
           (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
           (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
       )
  )
)
;; Gate: sudden collapse makes anaphylaxis possible; page 28's check task (with rules_out_diagnosis),
;; probable rule and Urgent rule take it from here
(system_diagnosis_rule
  "Diagnose possible anaphylaxis after sudden collapse"
  (diagnosis
    (snomed_concept "Anaphylaxis" "disorder")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Collapse" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)
(system_diagnosis_rule
  "Diagnose probable orthostatic hypotension after collapse/falls"
  (diagnosis
    (snomed_concept "Orthostatic hypotension" "disorder")
    probable
  )
  adult
  ;; Q1 = Yes: systolic BP drop >= 20 on standing (the diastolic drop >= 10 arm has no observable)
  (and (or (clinical_finding (snomed_concept "Collapse" "finding"))
           (clinical_finding (snomed_concept "Falls" "finding")))
       (>= (measurement (snomed_concept "Level of reduction in systolic blood pressure on standing" "observable entity") mmHg) 20)
  )
)
(system_diagnosis_rule
  "Diagnose probable hyperventilation after collapse/falls"
  (diagnosis
    (snomed_concept "Hyperventilation" "finding")
    probable
  )
  adult
  ;; Q1 = No (systolic part only) -> Q2 = Yes
  (and (or (clinical_finding (snomed_concept "Collapse" "finding"))
           (clinical_finding (snomed_concept "Falls" "finding")))
       (< (measurement (snomed_concept "Level of reduction in systolic blood pressure on standing" "observable entity") mmHg) 20)
       (or (clinical_finding (snomed_concept "Tachypnea" "finding"))
           (clinical_finding (snomed_concept "Excessively deep breathing" "finding"))
       )
  )
)
(system_diagnosis_rule
  "Diagnose probable common faint after collapse/falls"
  (diagnosis
    (snomed_concept "Vasovagal syncope" "finding")
    probable
  )
  adult
  ;; Q1 = No (systolic part only) -> Q2 = No -> Q3 = Yes
  (and (or (clinical_finding (snomed_concept "Collapse" "finding"))
           (clinical_finding (snomed_concept "Falls" "finding")))
       (< (measurement (snomed_concept "Level of reduction in systolic blood pressure on standing" "observable entity") mmHg) 20)
       (no (clinical_finding (snomed_concept "Tachypnea" "finding")))
       (no (clinical_finding (snomed_concept "Excessively deep breathing" "finding")))
       (or (clinical_finding (snomed_concept "Dizziness" "finding"))
           (clinical_finding (snomed_concept "Lightheadedness" "finding"))
           (clinical_finding (snomed_concept "Nausea" "finding"))
           (clinical_finding (snomed_concept "Sweating" "finding"))
           (clinical_finding (snomed_concept "Asthenia" "finding"))
           (clinical_finding (snomed_concept "Visual disturbance" "disorder"))
       )
  )
)
;; New sudden asymmetric weakness or numbness of face, arm or leg; difficulty speaking or visual disturbance: consider stroke or TIA
(system_priority_evaluation
  "Urgent: collapse/falls with muscle weakness (sudden onset, asymmetry)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: collapse/falls with numbness (sudden onset, asymmetry)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: collapse/falls with difficulty talking (sudden onset)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: collapse/falls with visual disturbance (sudden onset)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)
;; Recent injury = the trauma assessment taken with the vitals
(system_priority_evaluation
  "Urgent: collapse/falls with traumatic injury"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Traumatic injury" "disorder"))
  )
)
;; Shock/SBP < 80
(system_priority_evaluation
  "Urgent: collapse/falls with shock"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Shock" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: collapse/falls with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)
;; Palpitations, pulse < 50 or irregular
(system_priority_evaluation
  "Urgent: collapse/falls with palpitations"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Palpitations" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: collapse/falls with pulse, function < 50 bpm"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (< (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 50)
  )
)

(system_priority_evaluation
  "Urgent: collapse/falls with pulse irregular"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Pulse irregular" "finding"))
  )
)
;; Family history of collapse or sudden death
(system_priority_evaluation
  "Urgent: collapse/falls with family history of syncope"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Family history of syncope" "situation"))
  )
)

(system_priority_evaluation
  "Urgent: collapse/falls with family history of sudden death"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Family history of sudden death" "situation"))
  )
)
;; Abnormal ECG or known heart problem
(system_priority_evaluation
  "Urgent: collapse/falls with electrocardiogram abnormal"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Electrocardiogram abnormal" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: collapse/falls with heart disease (known present)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (active (condition (snomed_concept "Heart disease" "disorder")))
  )
)
;; Decreased consciousness 18 = an ACVPU level below Alert other than Confused (as page 18)
(system_priority_evaluation
  "Urgent: collapse/falls with decreased level of consciousness"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (or (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
        (clinical_finding (snomed_concept "Responds to pain" "finding"))
        (clinical_finding (snomed_concept "Unresponsive" "finding")))
  )
)
;; Collapse with exercise
(system_priority_evaluation
  "Urgent: collapse/falls with collapse (during exercise)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Collapse" "finding") (qualifier (snomed_concept "During exercise" "qualifier value")))
  )
)
;; Seizure
(system_priority_evaluation
  "Urgent: collapse/falls with seizure"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Seizure" "finding"))
  )
)
;; Collapse following vaccination (the complaint is already required above)
(system_priority_evaluation
  "Urgent: collapse/falls with vaccination given"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Vaccination given" "situation"))
  )
)
;; Chest pain
(system_priority_evaluation
  "Urgent: collapse/falls with chest pain"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Chest pain" "finding"))
  )
)
;; Vomited blood or blood in stool
(system_priority_evaluation
  "Urgent: collapse/falls with hematemesis"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Hematemesis" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: collapse/falls with hematochezia"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Hematochezia" "finding"))
  )
)
;; Difficulty breathing = the recorded common symptom Dyspnea
(system_priority_evaluation
  "Urgent: collapse/falls with difficulty breathing"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Dyspnea" "finding"))
  )
)
;; Severe back or abdominal pain
(system_priority_evaluation
  "Urgent: collapse/falls with backache (severe)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Backache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: collapse/falls with abdominal pain (severe)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (clinical_finding (snomed_concept "Abdominal pain" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
;; Glucose < 3 (or < 4 if diabetes)
(system_priority_evaluation
  "Urgent: collapse/falls with blood glucose status < 3 mmol/L"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (< (measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L) 3)
  )
)

(system_priority_evaluation
  "Urgent: collapse/falls with diabetes mellitus (known present) and blood glucose status < 4 mmol/L"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (active (condition (snomed_concept "Diabetes mellitus" "disorder")))
    (< (measurement (snomed_concept "Blood glucose status" "observable entity") mmol/L) 4)
  )
)
;; Pregnant or missed/overdue period with abdominal pain and vaginal bleeding
(system_priority_evaluation
  "Urgent: collapse/falls with pregnancy or missed period or menstrual period late and abdominal pain …"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Collapse" "finding"))
        (clinical_finding (snomed_concept "Falls" "finding")))
    (or (clinical_finding (snomed_concept "Pregnancy" "finding"))
        (clinical_finding (snomed_concept "Missed period" "finding"))
        (clinical_finding (snomed_concept "Menstrual period late" "finding")))
    (clinical_finding (snomed_concept "Abdominal pain" "finding"))
    (clinical_finding (snomed_concept "Abnormal vaginal bleeding" "finding"))
  )
)
