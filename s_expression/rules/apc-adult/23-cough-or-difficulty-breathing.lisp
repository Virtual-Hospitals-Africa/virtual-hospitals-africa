;; Page 23 - Cough or difficulty breathing
;; Red box: stand-alone signs are asked straight from the complaint. "Heart failure likely" and
;; "tension pneumothorax likely" are gated: the key finding (breathless lying flat; sudden
;; breathlessness) makes the diagnosis possible, and the follow-up below asks the rest. This page
;; owns both follow-ups: pages 22, 24 and 26 ask the same key findings and hand off here.
;; "Difficulty breathing" covers the common symptom Dyspnea by descent.
(task
  "Check for urgent cough or difficulty breathing conditions"
  adult
  (or (clinical_finding (snomed_concept "Cough" "finding"))
      (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
  (check_for
    ;; cyanosed (oxygen saturation is a vital)
    (clinical_finding (snomed_concept "Cyanosis" "finding"))

    ;; wheeze/tight chest -> page 22 (its Urgent rule covers every wheeze/tight chest)
    (clinical_finding (snomed_concept "Wheezing" "finding"))
    (clinical_finding (snomed_concept "Tight chest" "finding"))

    ;; confused, agitated or reduced consciousness
    (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
    (clinical_finding (snomed_concept "Feeling agitated" "finding"))
    (clinical_finding (snomed_concept "Decreased level of consciousness" "finding"))

    ;; shock (systolic BP < 80 is a vital)
    (clinical_finding (snomed_concept "Shock" "disorder"))

    ;; swelling and pain in one calf: pain is asked once the swelling is confirmed (below).
    ;; Coughing blood is the "Coughing blood" warning sign (Hemoptysis), already recorded.
    (clinical_finding (snomed_concept "Swollen calf" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
  )
)
(task
  "Check for urgent breathlessness signs"
  adult
  (clinical_finding (snomed_concept "Difficulty breathing" "finding"))
  (check_for
    ;; Difficulty breathing worse on lying flat: heart failure possible (follow-up below)
    (clinical_finding (snomed_concept "Orthopnea" "finding"))
    ;; Sudden breathlessness: tension pneumothorax possible (follow-up below)
    (clinical_finding (snomed_concept "Dyspnea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    ;; Breathless at rest or while talking
    (clinical_finding (snomed_concept "Dyspnea at rest" "finding"))
    (clinical_finding (snomed_concept "Unable to complete a sentence in one breath" "finding"))
  )
)
(task
  "Check for calf pain with one swollen calf"
  adult
  (and (or (clinical_finding (snomed_concept "Cough" "finding"))
           (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
       (clinical_finding (snomed_concept "Swollen calf" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value"))))
  (check_for
    (clinical_finding (snomed_concept "Pain in calf" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
  )
)
;; Red box: "Difficulty breathing worse on lying flat and leg swelling, heart failure likely".
;; Shared by pages 22, 23 and 26, which all ask for Orthopnea.
(task
  "Check for heart failure"
  adult
  (diagnosis (snomed_concept "Heart failure" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Leg swelling symptom" "finding"))
  )
)
;; Red box: "Sudden breathlessness, more resonant/decreased breath sounds/pain on 1 side, deviated
;; trachea, BP < 90/60, tension pneumothorax likely". Shared with page 24.
(task
  "Check for tension pneumothorax"
  adult
  (diagnosis (snomed_concept "Tension pneumothorax" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Hyperresonance" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Decreased breath sounds" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Trachea displaced" "disorder"))
  )
  ;; No one-sided sign and no deviated trachea: tension pneumothorax is improbable
  rules_out_diagnosis
)
;; Approach: "Ask about duration and recurrence of cough or difficulty breathing". Duration comes
;; from the onset recorded with the complaint; recurrence is asked here, and splits the page into
;; its two branches below.
(task
  "Ask about recurrence of cough or difficulty breathing"
  adult
  (or (clinical_finding (snomed_concept "Cough" "finding"))
      (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty breathing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
  )
)
;; Branch "Cough < 2 weeks and not recurrent"
(task
  "Check for causes of cough under 2 weeks"
  adult
  (and (<= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
       (no (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))))
  (check_for
    ;; Crackles or bronchial breathing on auscultation?
    (clinical_finding (snomed_concept "Respiratory crackles" "finding"))
    (clinical_finding (snomed_concept "Bronchial breathing" "finding"))
    ;; Recent cold and now tight/sore chest or coughing sputum: acute bronchitis. Tight chest is
    ;; asked in the first task; chest pain is a warning sign
    (clinical_finding (snomed_concept "Common cold" "disorder"))
    (clinical_finding (snomed_concept "Productive cough" "finding"))
  )
)
;; Branch "Cough/difficulty breathing >= 2 weeks or recurrent episodes". HIV status and weight loss
;; are asked only where the page uses them (below)
(task
  "Check for causes of long or recurrent cough or difficulty breathing"
  adult
  (or (>= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
      (>= (onset (clinical_finding (snomed_concept "Difficulty breathing" "finding"))) (time_ago 2 weeks))
      (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
      (clinical_finding (snomed_concept "Difficulty breathing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
  (check_for
    ;; itchy/blocked nose or frequent throat clearing: nose problems 51
    (clinical_finding (snomed_concept "Itching" "finding") (finding_site (snomed_concept "Nasal structure" "body structure")))
    (clinical_finding (snomed_concept "Nasal congestion" "finding"))
    (clinical_finding (snomed_concept "Clearing throat - hawking" "finding"))
    ;; persistent snoring or poor sleep: obstructive sleep apnoea
    (clinical_finding (snomed_concept "Habitual snoring" "finding"))
    (clinical_finding (snomed_concept "Poor sleep pattern" "finding"))
    ;; recent upper respiratory tract infection: post-infectious cough
    (clinical_finding (snomed_concept "Upper respiratory infection" "disorder"))
    ;; smoker or recently stopped: lung cancer (with weight loss), COPD
    (clinical_finding (snomed_concept "Smoker" "finding"))
    (clinical_finding (snomed_concept "Ex-smoker" "finding"))
  )
)
(task
  "Check for PJP in HIV with long or recurrent cough"
  adult
  (and
    (or (>= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
        (>= (onset (clinical_finding (snomed_concept "Difficulty breathing" "finding"))) (time_ago 2 weeks))
        (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
    ;; "HIV with CD4 < 200": known HIV, from the patient's record
    (active (condition (snomed_concept "Human immunodeficiency virus infection" "disorder"))))
  (check_for
    (clinical_finding (snomed_concept "Dry cough" "finding"))
  )
)
(task
  "Check for weight loss in smoker with long or recurrent cough"
  adult
  (and
    (or (>= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
        (>= (onset (clinical_finding (snomed_concept "Difficulty breathing" "finding"))) (time_ago 2 weeks))
        (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
    (or (clinical_finding (snomed_concept "Smoker" "finding"))
        (clinical_finding (snomed_concept "Ex-smoker" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Weight decreased" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose possible heart failure from breathlessness lying flat"
  (diagnosis
    (snomed_concept "Heart failure" "disorder")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Orthopnea" "finding"))
)
(system_diagnosis_rule
  "Diagnose probable heart failure from breathlessness lying flat and leg swelling"
  (diagnosis
    (snomed_concept "Heart failure" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Orthopnea" "finding"))
       (clinical_finding (snomed_concept "Leg swelling symptom" "finding")))
)
(system_diagnosis_rule
  "Diagnose possible tension pneumothorax from sudden breathlessness"
  (diagnosis
    (snomed_concept "Tension pneumothorax" "disorder")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Dyspnea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
)
(system_diagnosis_rule
  "Diagnose probable tension pneumothorax"
  (diagnosis
    (snomed_concept "Tension pneumothorax" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Dyspnea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (or (clinical_finding (snomed_concept "Hyperresonance" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
        (clinical_finding (snomed_concept "Decreased breath sounds" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
        (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value"))))
    (clinical_finding (snomed_concept "Trachea displaced" "disorder"))
    ;; Page 23 adds BP < 90/60; page 24 (chest pain worse on breathing) does not
    (or (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
        (< (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60)
        (clinical_finding (snomed_concept "Chest pain" "finding")))
  )
)
;; Cough < 2 weeks and not recurrent, no crackles or bronchial breathing (see 23-cough-or-difficulty-breathing-flowchart.md)
(system_diagnosis_rule
  "Diagnose probable acute viral infection (short cough, no crackles)"
  (diagnosis
    (snomed_concept "Acute viral disease" "disorder")
    probable
  )
  adult
  (and
    (<= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
    (no (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
    (no (clinical_finding (snomed_concept "Respiratory crackles" "finding")))
    (no (clinical_finding (snomed_concept "Bronchial breathing" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable acute bronchitis (short cough, recent cold)"
  (diagnosis
    (snomed_concept "Acute bronchitis" "disorder")
    probable
  )
  adult
  (and
    (<= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
    (no (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
    (no (clinical_finding (snomed_concept "Respiratory crackles" "finding")))
    (no (clinical_finding (snomed_concept "Bronchial breathing" "finding")))
    (clinical_finding (snomed_concept "Common cold" "disorder"))
    (or (clinical_finding (snomed_concept "Tight chest" "finding"))
        (clinical_finding (snomed_concept "Chest pain" "finding"))
        (clinical_finding (snomed_concept "Productive cough" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable pneumonia (short cough with crackles/bronchial breathing)"
  (diagnosis
    (snomed_concept "Pneumonia" "disorder")
    probable
  )
  adult
  (and
    (<= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
    (no (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
    (or (clinical_finding (snomed_concept "Respiratory crackles" "finding"))
        (clinical_finding (snomed_concept "Bronchial breathing" "finding")))
  )
)
;; Cough/difficulty breathing >= 2 weeks or recurrent episodes
(system_diagnosis_rule
  "Diagnose possible nose disorder (chronic or recurrent cough)"
  (diagnosis
    (snomed_concept "Disorder of the nose" "disorder")
    possible
  )
  adult
  (and
    (or (>= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
        (>= (onset (clinical_finding (snomed_concept "Difficulty breathing" "finding"))) (time_ago 2 weeks))
        (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
    (or (clinical_finding (snomed_concept "Itching" "finding") (finding_site (snomed_concept "Nasal structure" "body structure")))
        (clinical_finding (snomed_concept "Nasal congestion" "finding"))
        (clinical_finding (snomed_concept "Clearing throat - hawking" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose possible asthma (chronic or recurrent cough/difficulty breathing)"
  (diagnosis
    (snomed_concept "Asthma" "disorder")
    possible
  )
  adult
  (or (>= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
      (>= (onset (clinical_finding (snomed_concept "Difficulty breathing" "finding"))) (time_ago 2 weeks))
      (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
      (clinical_finding (snomed_concept "Difficulty breathing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose possible COPD (chronic or recurrent cough/difficulty breathing)"
  (diagnosis
    (snomed_concept "Chronic obstructive pulmonary disease" "disorder")
    possible
  )
  adult
  (or (>= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
      (>= (onset (clinical_finding (snomed_concept "Difficulty breathing" "finding"))) (time_ago 2 weeks))
      (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
      (clinical_finding (snomed_concept "Difficulty breathing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
)
(system_diagnosis_rule
  "Diagnose probable PJP (chronic cough with HIV)"
  (diagnosis
    (snomed_concept "Pneumocystosis jirovecii pneumonia" "disorder")
    probable
  )
  adult
  (and
    (or (>= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
        (>= (onset (clinical_finding (snomed_concept "Difficulty breathing" "finding"))) (time_ago 2 weeks))
        (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
    (active (condition (snomed_concept "Human immunodeficiency virus infection" "disorder")))
    (clinical_finding (snomed_concept "Dry cough" "finding"))
    (clinical_finding (snomed_concept "Dyspnea" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable obstructive sleep apnoea (chronic cough page)"
  (diagnosis
    (snomed_concept "Obstructive sleep apnea syndrome" "disorder")
    probable
  )
  adult
  (and
    (or (>= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
        (>= (onset (clinical_finding (snomed_concept "Difficulty breathing" "finding"))) (time_ago 2 weeks))
        (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
    (or (clinical_finding (snomed_concept "Habitual snoring" "finding"))
        (clinical_finding (snomed_concept "Poor sleep pattern" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose probable post-infectious cough"
  (diagnosis
    (snomed_concept "Persistent cough after viral respiratory infection" "disorder")
    probable
  )
  adult
  (and
    (or (>= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
        (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
    (clinical_finding (snomed_concept "Upper respiratory infection" "disorder"))
    (no (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
  )
)
(system_diagnosis_rule
  "Diagnose possible lung cancer (smoker with chronic cough and weight loss)"
  (diagnosis
    (snomed_concept "Malignant neoplasm of lung" "disorder")
    possible
  )
  adult
  (and
    (or (>= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 weeks))
        (>= (onset (clinical_finding (snomed_concept "Difficulty breathing" "finding"))) (time_ago 2 weeks))
        (clinical_finding (snomed_concept "Cough" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value")))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding") (qualifier (snomed_concept "Recurrent" "qualifier value"))))
    (or (clinical_finding (snomed_concept "Smoker" "finding"))
        (clinical_finding (snomed_concept "Ex-smoker" "finding")))
    (clinical_finding (snomed_concept "Weight decreased" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable COPD (smoker with cough for 2 years or more)"
  (diagnosis
    (snomed_concept "Chronic obstructive pulmonary disease" "disorder")
    probable
  )
  adult
  (and
    (or (clinical_finding (snomed_concept "Smoker" "finding"))
        (clinical_finding (snomed_concept "Ex-smoker" "finding")))
    (>= (onset (clinical_finding (snomed_concept "Cough" "finding"))) (time_ago 2 years))
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with heart failure"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (active (condition (snomed_concept "Heart failure" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with cyanosis"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (clinical_finding (snomed_concept "Cyanosis" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with hemoglobin saturation with oxygen < 92 %"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (< (measurement (snomed_concept "Hemoglobin saturation with oxygen" "observable entity") %) 92)
  )
)

;; Also covers page 24's "tension pneumothorax likely" (chest pain is already Very urgent there)
(system_priority_evaluation
  "Urgent: tension pneumothorax"
  adult
  Urgent
  (active (condition (snomed_concept "Tension pneumothorax" "disorder")))
)
;; "Wheeze/tight chest -> 22": page 22's "Urgent: wheeze/tight chest" covers every patient with
;; either, so this page has no rule of its own for them.

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with clouded consciousness"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with feeling agitated"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (clinical_finding (snomed_concept "Feeling agitated" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with decreased level of consciousness"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (clinical_finding (snomed_concept "Decreased level of consciousness" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with dyspnea at rest"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (clinical_finding (snomed_concept "Dyspnea at rest" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with unable to complete a sentence in one breath"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (clinical_finding (snomed_concept "Unable to complete a sentence in one breath" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with respiratory rate ≥ 30 bpm"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (>= (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with shock"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (clinical_finding (snomed_concept "Shock" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with pulse, function > 120 bpm"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (> (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 120)
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with hemoptysis"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (clinical_finding (snomed_concept "Hemoptysis" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: cough or difficulty breathing with swollen calf (unilateral) and pain in calf (unilateral)"
  adult
  Urgent
  (and
    (or (clinical_finding (snomed_concept "Cough" "finding"))
        (clinical_finding (snomed_concept "Difficulty breathing" "finding")))
    (clinical_finding (snomed_concept "Swollen calf" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Pain in calf" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
  )
)
