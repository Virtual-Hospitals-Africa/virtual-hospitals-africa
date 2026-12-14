;; Page 16 - The emergency patient
;; See 16-the-emergency-patient-flowchart.md. Management steps (CPR, airway manoeuvres, oxygen,
;; atropine, fluids, intubation, chest decompression, referral) are not modelled.
;; Gate, then follow up: the open task asks only the airway, breathing and bleeding signs that
;; apply to every emergency patient. Questions the page asks only on an earlier answer have their
;; own task, opened by that answer: pulse and breathing (unresponsive), tension pneumothorax signs
;; (sudden breathlessness), "unstable" (pulse < 50), shock features (SBP < 80, pulse >= 100,
;; RR > 30) and GCS (not alert). Level of consciousness comes from the AVPU assessment and chest
;; pain is a warning sign: both already recorded.
(task
  "Check for emergency patient airway, breathing and circulation signs"
  adult
  (or (clinical_finding (snomed_concept "Unresponsive" "finding"))
      (clinical_finding (snomed_concept "Cardiac arrest" "disorder"))
      (clinical_finding (snomed_concept "Respiratory obstruction" "disorder"))
      (clinical_finding (snomed_concept "Difficulty breathing" "finding"))
      (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
      (< (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 50)
      (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
      (< (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 9)
      (> (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
      (< (measurement (snomed_concept "Hemoglobin saturation with oxygen" "observable entity") %) 94)
  )
  (check_for
    ;; Airway obstructed (snoring, gurgling, noisy breathing)
    (clinical_finding (snomed_concept "Snoring" "finding"))
    (clinical_finding (snomed_concept "Gurgling" "finding"))
    (clinical_finding (snomed_concept "Noisy respiration" "finding"))

    ;; Breathing: blue lips/tongue; sudden breathlessness opens the tension pneumothorax questions
    (clinical_finding (snomed_concept "Blue lips" "finding"))
    (clinical_finding (snomed_concept "Blue tongue" "finding"))
    (clinical_finding (snomed_concept "Dyspnea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))

    ;; Circulation: heavy bleeding
    (clinical_finding (snomed_concept "Bleeding" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
;; "Does the patient respond to voice or physical stimulation?" No -> "Feel for carotid pulse"
(task
  "Check for a pulse in the unresponsive emergency patient"
  adult
  (clinical_finding (snomed_concept "Unresponsive" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Absent pulse" "finding"))
  )
)
;; "Pulse felt" -> "Check breathing": gasping or not breathing
(task
  "Check breathing in the unresponsive emergency patient with a pulse"
  adult
  (and (clinical_finding (snomed_concept "Unresponsive" "finding"))
       (no (clinical_finding (snomed_concept "Absent pulse" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Gasping for breath" "finding"))
    (clinical_finding (snomed_concept "Agonal respiration" "finding"))
    (clinical_finding (snomed_concept "Apnea" "finding"))
  )
)
;; "If sudden breathlessness, more resonant/decreased breath sounds/pain on 1 side, deviated
;; trachea, tension pneumothorax likely"
(task
  "Check for tension pneumothorax signs in sudden breathlessness"
  adult
  (clinical_finding (snomed_concept "Dyspnea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  (check_for
    (clinical_finding (snomed_concept "Hyperresonance" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Decreased breath sounds" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Trachea displaced" "disorder"))
  )
)
;; "If pulse < 50 and unstable (BP < 90/60, decreased consciousness, chest pain or acute heart
;; failure³)". BP is a vital, consciousness is the AVPU assessment and chest pain a warning sign.
(task
  "Check for acute heart failure when pulse is below 50"
  adult
  (< (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 50)
  (check_for
    (clinical_finding (snomed_concept "Acute heart failure" "disorder"))
    ;; footnote 3: leg swelling, difficulty breathing which worsens on lying down/with effort
    (clinical_finding (snomed_concept "Swelling of lower limb" "finding"))
    (clinical_finding (snomed_concept "Orthopnea" "finding"))
    (clinical_finding (snomed_concept "Dyspnea on exertion" "finding"))
  )
)
;; Footnote 3 (second): "If SBP < 80, pulse >= 100, respiratory rate > 30, confusion/restlessness,
;; weakness, shock likely". The vitals open the question; "Confused" also comes from AVPU.
(task
  "Check for shock features when SBP < 80, pulse >= 100 and respiratory rate > 30"
  adult
  (and (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
       (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
       (> (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30))
  (check_for
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
    (clinical_finding (snomed_concept "Restlessness" "finding"))
    (clinical_finding (snomed_concept "Asthenia" "finding"))
  )
)
;; Level of consciousness: GCS <= 8 is only possible in a patient who is not alert, so GCS is
;; asked when AVPU is below Alert
(task
  "Check Glasgow coma scale in the emergency patient who is not alert"
  adult
  (or (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
      (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
      (clinical_finding (snomed_concept "Responds to pain" "finding"))
      (clinical_finding (snomed_concept "Unresponsive" "finding"))
      (clinical_finding (snomed_concept "Decreased level of consciousness" "finding"))
  )
  (check_for
    (clinical_finding (snomed_concept "Glasgow coma scale, 3" "finding"))
    (clinical_finding (snomed_concept "Glasgow coma scale, 4" "finding"))
    (clinical_finding (snomed_concept "Glasgow coma scale, 5" "finding"))
    (clinical_finding (snomed_concept "Glasgow coma scale, 6" "finding"))
    (clinical_finding (snomed_concept "Glasgow coma scale, 7" "finding"))
    (clinical_finding (snomed_concept "Glasgow coma scale, 8" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable tension pneumothorax (emergency patient)"
  (diagnosis
    (snomed_concept "Tension pneumothorax" "disorder")
    probable
  )
  adult
  ;; "sudden breathlessness, more resonant/decreased breath sounds/pain on 1 side, deviated trachea"
  (and (clinical_finding (snomed_concept "Dyspnea" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
       (or (clinical_finding (snomed_concept "Hyperresonance" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
           (clinical_finding (snomed_concept "Decreased breath sounds" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
           (clinical_finding (snomed_concept "Chest pain" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
       )
       (clinical_finding (snomed_concept "Trachea displaced" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose probable shock (emergency patient)"
  (diagnosis
    (snomed_concept "Shock" "disorder")
    probable
  )
  adult
  ;; Footnote 3: "If SBP < 80, pulse >= 100, respiratory rate > 30, confusion/restlessness, weakness, shock likely."
  (and (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
       (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
       (> (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
       (or (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
           (clinical_finding (snomed_concept "Acute confusion" "finding"))
           (clinical_finding (snomed_concept "Restlessness" "finding"))
       )
       (clinical_finding (snomed_concept "Asthenia" "finding"))
  )
)
(system_priority_evaluation
  "Emergency: emergency patient unresponsive, pulseless or not breathing"
  adult
  Emergency
  (or (clinical_finding (snomed_concept "Unresponsive" "finding"))
      (clinical_finding (snomed_concept "Absent pulse" "finding"))
      (clinical_finding (snomed_concept "Cardiac arrest" "disorder"))
      (clinical_finding (snomed_concept "Gasping for breath" "finding"))
      (clinical_finding (snomed_concept "Agonal respiration" "finding"))
      (clinical_finding (snomed_concept "Apnea" "finding"))
  )
)
(system_priority_evaluation
  "Emergency: emergency patient with airway obstructed (snoring, gurgling, noisy breathing)"
  adult
  Emergency
  (or
    (clinical_finding (snomed_concept "Respiratory obstruction" "disorder"))
    (clinical_finding (snomed_concept "Snoring" "finding"))
    (clinical_finding (snomed_concept "Gurgling" "finding"))
    (clinical_finding (snomed_concept "Noisy respiration" "finding"))
  )
)

(system_priority_evaluation
  "Emergency: emergency patient with breathing compromise"
  adult
  Emergency
  (or
    ;; Breathing: "RR < 9 or blue lips/tongue → bag-valve-mask", or tension pneumothorax.
    ;; "Difficulty breathing or oxygen saturation < 94% → oxygen" is a treatment trigger, not compromise.
    (< (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 9)
    (clinical_finding (snomed_concept "Blue lips" "finding"))
    (clinical_finding (snomed_concept "Blue tongue" "finding"))
    (active (condition (snomed_concept "Tension pneumothorax" "disorder")))
  )
)

;; Circulation: pulse < 50 and unstable
(system_priority_evaluation
  "Emergency: emergency patient with pulse < 50 and unstable"
  adult
  Emergency
  (and
    (< (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 50)
    (or
      (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 90)
      (< (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 60)
      ;; decreased consciousness: AVPU below Alert (Confused is left out, as on page 18)
      (clinical_finding (snomed_concept "Impairment of mental alertness" "finding"))
      (clinical_finding (snomed_concept "Responds to pain" "finding"))
      (clinical_finding (snomed_concept "Unresponsive" "finding"))
      (clinical_finding (snomed_concept "Chest pain" "finding"))
      ;; acute heart failure, or its footnote 3 features (leg swelling with breathlessness worse lying down/with effort)
      (clinical_finding (snomed_concept "Acute heart failure" "disorder"))
      (and (clinical_finding (snomed_concept "Swelling of lower limb" "finding"))
           (or (clinical_finding (snomed_concept "Orthopnea" "finding"))
               (clinical_finding (snomed_concept "Dyspnea on exertion" "finding"))
           )
      )
    )
  )
)

;; Circulation: shock/SBP < 80, pulse >= 100 or heavy bleeding
(system_priority_evaluation
  "Emergency: emergency patient with shock, SBP < 80, pulse >= 100 or severe bleeding"
  adult
  Emergency
  (or
    (active (condition (snomed_concept "Shock" "disorder")))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
    (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
    (clinical_finding (snomed_concept "Bleeding" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

;; Level of consciousness: GCS <= 8
(system_priority_evaluation
  "Emergency: emergency patient with Glasgow coma scale 8 or less"
  adult
  Emergency
  (or
    (clinical_finding (snomed_concept "Glasgow coma scale, 3" "finding"))
    (clinical_finding (snomed_concept "Glasgow coma scale, 4" "finding"))
    (clinical_finding (snomed_concept "Glasgow coma scale, 5" "finding"))
    (clinical_finding (snomed_concept "Glasgow coma scale, 6" "finding"))
    (clinical_finding (snomed_concept "Glasgow coma scale, 7" "finding"))
    (clinical_finding (snomed_concept "Glasgow coma scale, 8" "finding"))
  )
)
