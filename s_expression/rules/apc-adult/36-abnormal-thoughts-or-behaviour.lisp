;; Page 36 - Abnormal thoughts or behaviour
;; See 36-abnormal-thoughts-or-behaviour-flowchart.md for how each box on the page maps to these rules.
;; The red box asks first about sudden or recent onset. A Yes makes the patient Urgent and opens the
;; "Manage urgently" questions (stroke/TIA, then "look for delirium, mania, psychosis, intoxication,
;; withdrawal or poisoning"); a No to all four opens the not-urgent approach (dementia).
;; Psychosis and withdrawal are gated on their key finding (lack of insight; stopped/reduced intake),
;; which makes them possible and opens their follow-up questions.
(task
  "Check onset of abnormal thoughts or behaviour"
  adult
  (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
      (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
  (check_for
    ;; Red box: sudden or recent onset
    (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Recent" "qualifier value")))
    (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)
;; Manage urgently: stroke/TIA, delirium, poisoning
(task
  "Check for stroke, delirium or poisoning in sudden/recent abnormal thoughts or behaviour"
  adult
  (or (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Recent" "qualifier value")))
      (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Recent" "qualifier value"))))
  (check_for
    ;; New sudden asymmetric weakness/numbness of face/arm/leg, difficulty speaking or visual
    ;; disturbance: consider stroke or TIA 152 (page 21's wording for the same signs)
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))

    ;; Delirium: varying levels of consciousness over hours/days (temperature from vitals)
    (clinical_finding (snomed_concept "Fluctuation of level of consciousness" "finding"))

    ;; Poisoning: exposure to medication/unknown substance
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Drug or medicament" "substance"))
    (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Substance" "substance"))
  )
)
;; Look for mania and psychosis
(task
  "Check for mania or psychosis in sudden/recent abnormal thoughts or behaviour"
  adult
  (or (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Recent" "qualifier value")))
      (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Recent" "qualifier value"))))
  (check_for
    ;; Mania: abnormally happy, energetic, talkative, irritable or reckless
    (clinical_finding (snomed_concept "Elevated mood" "finding"))
    (clinical_finding (snomed_concept "Increased energy" "finding"))
    (clinical_finding (snomed_concept "Pressure of speech" "finding"))
    (clinical_finding (snomed_concept "Feeling irritable" "finding"))

    ;; Psychosis: lack of insight makes it possible and asks for the features
    (clinical_finding (snomed_concept "Lack of insight" "finding"))
  )
)
;; "Lack of insight with >= 1 of: ... Psychosis likely"
(task
  "Check for psychosis"
  adult
  (diagnosis (snomed_concept "Psychotic disorder" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Hallucinations" "finding"))
    (clinical_finding (snomed_concept "Delusion" "finding"))
    (clinical_finding (snomed_concept "Incoherent speech" "finding"))
  )
  ;; None of these means psychosis is improbable
  rules_out_diagnosis
)
;; Look for intoxication
(task
  "Check for intoxication in sudden/recent abnormal thoughts or behaviour"
  adult
  (or (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Recent" "qualifier value")))
      (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Recent" "qualifier value"))))
  (check_for
    ;; Stimulant drug intoxication: dilated pupils, restlessness, paranoia, sweating
    ;; (nausea is a common symptom; pulse and BP are vitals)
    (clinical_finding (snomed_concept "Dilated pupil" "finding"))
    (clinical_finding (snomed_concept "Restlessness" "finding"))
    (clinical_finding (snomed_concept "Paranoid ideation" "finding"))
    (clinical_finding (snomed_concept "Sweating" "finding"))

    ;; Alcohol intoxication: smells of alcohol, slurred speech, incoordination, unsteady gait
    (clinical_finding (snomed_concept "Smell of alcohol on breath" "finding"))
    (clinical_finding (snomed_concept "Slurred speech" "finding"))
    (clinical_finding (snomed_concept "Incoordination" "finding"))
    (clinical_finding (snomed_concept "Unsteady when walking" "finding"))
  )
)
;; Look for withdrawal: "Known alcohol/drug user who has stopped/reduced intake" is the gate
(task
  "Check for stopped or reduced alcohol/drug use in sudden/recent abnormal thoughts or behaviour"
  adult
  (or (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
      (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Recent" "qualifier value")))
      (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Recent" "qualifier value"))))
  (check_for
    (clinical_finding (snomed_concept "Stopped drinking alcohol" "finding"))
    (clinical_finding (snomed_concept "Decreased alcohol consumption" "finding"))
    (clinical_finding (snomed_concept "Abstinent from drug misuse" "finding"))
  )
)
;; "... with tremor, sweating, nausea, severe restlessness/agitation or hallucinations: Alcohol/drug withdrawal likely"
(task
  "Check for alcohol/drug withdrawal"
  adult
  (diagnosis (snomed_concept "Substance withdrawal syndrome" "disorder") possible)
  (check_for
    ;; Nausea is a common symptom
    (clinical_finding (snomed_concept "Tremor" "finding"))
    (clinical_finding (snomed_concept "Sweating" "finding"))
    (clinical_finding (snomed_concept "Restlessness" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Feeling agitated" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
    (clinical_finding (snomed_concept "Hallucinations" "finding"))
  )
  ;; None of these (and no nausea) means withdrawal is improbable
  rules_out_diagnosis
)
;; Not needing urgent attention (no sudden or recent onset): consider dementia
(task
  "Check for dementia in abnormal thoughts or behaviour not needing urgent attention"
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (no (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value"))))
    (no (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value"))))
    (no (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Recent" "qualifier value"))))
    (no (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Recent" "qualifier value")))))
  (check_for
    (clinical_finding (snomed_concept "Memory impairment" "finding"))
    (clinical_finding (snomed_concept "Disorientated" "finding"))
    (clinical_finding (snomed_concept "Language difficulty" "finding"))
    (clinical_finding (snomed_concept "Difficulty coping" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose possible stroke in abnormal thoughts or behaviour"
  (diagnosis (snomed_concept "Cerebrovascular accident" "disorder") possible)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (or (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
        (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value"))))
  )
)
(system_diagnosis_rule
  "Diagnose possible TIA in abnormal thoughts or behaviour"
  (diagnosis (snomed_concept "Transient ischemic attack" "disorder") possible)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (or (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
        (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")) (qualifier (snomed_concept "Asymmetry" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty talking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value"))))
  )
)
(system_diagnosis_rule
  "Diagnose probable delirium in abnormal thoughts or behaviour"
  (diagnosis (snomed_concept "Delirium" "disorder") probable)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (clinical_finding (snomed_concept "Fluctuation of level of consciousness" "finding"))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
  )
)
(system_diagnosis_rule
  "Diagnose probable mania in abnormal thoughts or behaviour"
  (diagnosis (snomed_concept "Mania" "disorder") probable)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (or (clinical_finding (snomed_concept "Elevated mood" "finding"))
        (clinical_finding (snomed_concept "Increased energy" "finding"))
        (clinical_finding (snomed_concept "Pressure of speech" "finding"))
        (clinical_finding (snomed_concept "Feeling irritable" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose possible psychosis from lack of insight"
  (diagnosis (snomed_concept "Psychotic disorder" "disorder") possible)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (clinical_finding (snomed_concept "Lack of insight" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable psychosis in abnormal thoughts or behaviour"
  (diagnosis (snomed_concept "Psychotic disorder" "disorder") probable)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (clinical_finding (snomed_concept "Lack of insight" "finding"))
    (or (clinical_finding (snomed_concept "Hallucinations" "finding"))
        (clinical_finding (snomed_concept "Delusion" "finding"))
        (clinical_finding (snomed_concept "Incoherent speech" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable stimulant drug intoxication in abnormal thoughts or behaviour"
  (diagnosis (snomed_concept "Intoxication caused by stimulant" "disorder") probable)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (or (clinical_finding (snomed_concept "Dilated pupil" "finding"))
        (clinical_finding (snomed_concept "Restlessness" "finding"))
        (clinical_finding (snomed_concept "Paranoid ideation" "finding"))
        (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Sweating" "finding"))
        (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
        (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 140)
        (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 90))
  )
)
(system_diagnosis_rule
  "Diagnose probable alcohol intoxication in abnormal thoughts or behaviour"
  (diagnosis (snomed_concept "Alcohol intoxication" "disorder") probable)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (or (clinical_finding (snomed_concept "Smell of alcohol on breath" "finding"))
        (clinical_finding (snomed_concept "Slurred speech" "finding"))
        (clinical_finding (snomed_concept "Incoordination" "finding"))
        (clinical_finding (snomed_concept "Unsteady when walking" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose possible alcohol/drug withdrawal from stopped or reduced intake"
  (diagnosis (snomed_concept "Substance withdrawal syndrome" "disorder") possible)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (or (clinical_finding (snomed_concept "Stopped drinking alcohol" "finding"))
        (clinical_finding (snomed_concept "Decreased alcohol consumption" "finding"))
        (clinical_finding (snomed_concept "Abstinent from drug misuse" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable alcohol/drug withdrawal in abnormal thoughts or behaviour"
  (diagnosis (snomed_concept "Substance withdrawal syndrome" "disorder") probable)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (or (clinical_finding (snomed_concept "Stopped drinking alcohol" "finding"))
        (clinical_finding (snomed_concept "Decreased alcohol consumption" "finding"))
        (clinical_finding (snomed_concept "Abstinent from drug misuse" "finding")))
    (or (clinical_finding (snomed_concept "Tremor" "finding"))
        (clinical_finding (snomed_concept "Sweating" "finding"))
        (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Restlessness" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
        (clinical_finding (snomed_concept "Feeling agitated" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
        (clinical_finding (snomed_concept "Hallucinations" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable poisoning in abnormal thoughts or behaviour"
  (diagnosis (snomed_concept "Poisoning" "disorder") probable)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (or (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Drug or medicament" "substance"))
        (finding (snomed_concept "Exposure to (contextual qualifier)" "qualifier value") (snomed_concept "Substance" "substance")))
  )
)
(system_diagnosis_rule
  "Diagnose possible dementia in abnormal thoughts or behaviour"
  (diagnosis (snomed_concept "Dementia" "disorder") possible)
  adult
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    ;; "for at least 6 months": the finding, with onset at least 6 months ago
    (or (and (clinical_finding (snomed_concept "Memory impairment" "finding"))
             (>= (onset (clinical_finding (snomed_concept "Memory impairment" "finding"))) (time_ago 6 months)))
        (and (clinical_finding (snomed_concept "Disorientated" "finding"))
             (>= (onset (clinical_finding (snomed_concept "Disorientated" "finding"))) (time_ago 6 months)))
        (and (clinical_finding (snomed_concept "Language difficulty" "finding"))
             (>= (onset (clinical_finding (snomed_concept "Language difficulty" "finding"))) (time_ago 6 months)))
        (and (clinical_finding (snomed_concept "Difficulty coping" "finding"))
             (>= (onset (clinical_finding (snomed_concept "Difficulty coping" "finding"))) (time_ago 6 months))))
  )
)
(system_priority_evaluation
  "Urgent: abnormal thoughts or behaviour of sudden or recent onset"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding"))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding")))
    (or (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
        (clinical_finding (snomed_concept "Abnormal behavior" "finding") (qualifier (snomed_concept "Recent" "qualifier value")))
        (clinical_finding (snomed_concept "Disturbance in thinking" "finding") (qualifier (snomed_concept "Recent" "qualifier value"))))
  )
)
