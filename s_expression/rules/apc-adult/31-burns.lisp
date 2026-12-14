;; Page 31 - Burns
;; Red box: "Give urgent attention to the patient with burn/s and any of: ...". Each bullet is a
;; stand-alone urgent sign, so the burn opens short themed lists rather than one long one:
;;   urgent features (below), burn sites, inhalation injury signs, and burn extent (asked only for a
;;   partial thickness burn, the only bullet that needs % TBSA).
;; Already recorded, so not asked here: Burn of face and Chemical burn (adult warning signs),
;; Dyspnea (common symptom), SpO2, temperature and SBP (vitals). Shock comes from page 30's
;; "Diagnose probable shock in the injured patient" (Burn is a Traumatic injury).
(task
  "Check for urgent burn features"
  adult
  (clinical_finding (snomed_concept "Burn" "disorder"))
  (check_for
    ;; Drowsy or confused
    (clinical_finding (snomed_concept "Drowsy" "finding"))
    (clinical_finding (snomed_concept "Clouded consciousness" "finding"))

    ;; Electrical burn (chemical burn is a warning sign)
    (clinical_finding (snomed_concept "Electrical burn" "disorder"))

    ;; Depth: full thickness burn; partial thickness burn opens the % TBSA question
    (clinical_finding (snomed_concept "Full thickness burn" "disorder"))
    (clinical_finding (snomed_concept "Partial thickness burn" "disorder"))

    ;; Other injury (Burn is_a Traumatic injury, so burn records are excluded)
    (clinical_finding (snomed_concept "Traumatic injury" "disorder") (excluding (clinical_finding (snomed_concept "Burn" "disorder"))))

    ;; Approach box: cigarette burns, consider abuse 33 and self-harm 34
    (clinical_finding (snomed_concept "Cigarette burn" "disorder"))
  )
)
(task
  "Check burn sites"
  adult
  (clinical_finding (snomed_concept "Burn" "disorder"))
  (check_for
    ;; Circumferential burn of chest/limbs
    (clinical_finding (snomed_concept "Burn of chest wall" "disorder") (qualifier (snomed_concept "Circumferential" "qualifier value")))
    (clinical_finding (snomed_concept "Burn of upper limb" "disorder") (qualifier (snomed_concept "Circumferential" "qualifier value")))
    (clinical_finding (snomed_concept "Burn of lower limb" "disorder") (qualifier (snomed_concept "Circumferential" "qualifier value")))

    ;; Burn to (face,) hand/foot, genitals, joint. Face burn is a warning sign.
    (clinical_finding (snomed_concept "Burn of hand" "disorder"))
    (clinical_finding (snomed_concept "Burn of foot" "disorder"))
    (clinical_finding (snomed_concept "Burn of genitalia" "disorder"))
    (clinical_finding (snomed_concept "Burn" "disorder") (finding_site (snomed_concept "Joint structure" "body structure")))
  )
)
(task
  "Check for inhalation injury in burns"
  adult
  (clinical_finding (snomed_concept "Burn" "disorder"))
  (check_for
    ;; Inhalation injury likely (burns to face/neck, difficulty breathing, hoarse voice, stridor or
    ;; black sputum). Face burn is a warning sign and difficulty breathing a common symptom.
    (clinical_finding (snomed_concept "Burn of neck" "disorder"))
    (clinical_finding (snomed_concept "Hoarse" "finding"))
    (clinical_finding (snomed_concept "Stridor" "finding"))
    (clinical_finding (snomed_concept "Finding of color of sputum" "finding") (qualifier (snomed_concept "Black color" "qualifier value")))
  )
)
(task
  "Check burn extent in partial thickness burn"
  adult
  (clinical_finding (snomed_concept "Partial thickness burn" "disorder"))
  (check_for
    ;; Partial thickness burn > 10% TBSA (SNOMED bands of 10% or more)
    (clinical_finding (snomed_concept "Burn any degree involving 10-19 percent of body surface" "disorder"))
    (clinical_finding (snomed_concept "Burn any degree involving 20-29 percent of body surface" "disorder"))
    (clinical_finding (snomed_concept "Burn any degree involving 30-39 percent of body surface" "disorder"))
    (clinical_finding (snomed_concept "Burn any degree involving 40-49 percent of body surface" "disorder"))
    (clinical_finding (snomed_concept "Burn any degree involving 50-59 percent of body surface" "disorder"))
    (clinical_finding (snomed_concept "Burn any degree involving 60-69 percent of body surface" "disorder"))
    (clinical_finding (snomed_concept "Burn any degree involving 70-79 percent of body surface" "disorder"))
    (clinical_finding (snomed_concept "Burn any degree involving 80-89 percent of body surface" "disorder"))
    (clinical_finding (snomed_concept "Burn any degree involving 90 percent OR more of body surface" "disorder"))
  )
)
(system_diagnosis_rule
  "Diagnose probable inhalation injury in patient with burns"
  (diagnosis
    (snomed_concept "Injury to respiratory system due to inhaled substance" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (or (clinical_finding (snomed_concept "Burn of face" "disorder"))
        (clinical_finding (snomed_concept "Burn of neck" "disorder"))
        (clinical_finding (snomed_concept "Dyspnea" "finding"))
        (clinical_finding (snomed_concept "Hoarse" "finding"))
        (clinical_finding (snomed_concept "Stridor" "finding"))
        (clinical_finding (snomed_concept "Finding of color of sputum" "finding") (qualifier (snomed_concept "Black color" "qualifier value")))
    )
  )
)
(system_diagnosis_rule
  "Consider abuse in patient with cigarette burns"
  (diagnosis
    (snomed_concept "Victim of abuse" "finding")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Cigarette burn" "disorder"))
)
(system_diagnosis_rule
  "Consider self-harm in patient with cigarette burns"
  (diagnosis
    (snomed_concept "Self-injurious behavior" "finding")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Cigarette burn" "disorder"))
)

(system_priority_evaluation
  "Urgent: burns with drowsy"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Drowsy" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: burns with clouded consciousness"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: burns with electrical burn"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Electrical burn" "disorder"))
  )
)

;; Chemical burn is the adult "Burn Chemical" warning sign, recorded at triage
(system_priority_evaluation
  "Urgent: burns with chemical burn"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Chemical burn" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: burns with full thickness burn"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Full thickness burn" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: burns with partial thickness burn over 10% TBSA"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Partial thickness burn" "disorder"))
    (or (clinical_finding (snomed_concept "Burn any degree involving 10-19 percent of body surface" "disorder"))
        (clinical_finding (snomed_concept "Burn any degree involving 20-29 percent of body surface" "disorder"))
        (clinical_finding (snomed_concept "Burn any degree involving 30-39 percent of body surface" "disorder"))
        (clinical_finding (snomed_concept "Burn any degree involving 40-49 percent of body surface" "disorder"))
        (clinical_finding (snomed_concept "Burn any degree involving 50-59 percent of body surface" "disorder"))
        (clinical_finding (snomed_concept "Burn any degree involving 60-69 percent of body surface" "disorder"))
        (clinical_finding (snomed_concept "Burn any degree involving 70-79 percent of body surface" "disorder"))
        (clinical_finding (snomed_concept "Burn any degree involving 80-89 percent of body surface" "disorder"))
        (clinical_finding (snomed_concept "Burn any degree involving 90 percent OR more of body surface" "disorder"))
    )
  )
)

(system_priority_evaluation
  "Urgent: burns with injury to respiratory system due to inhaled substance"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (active (condition (snomed_concept "Injury to respiratory system due to inhaled substance" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: burns with burn of chest wall (circumferential)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Burn of chest wall" "disorder") (qualifier (snomed_concept "Circumferential" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: burns with burn of upper limb (circumferential)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Burn of upper limb" "disorder") (qualifier (snomed_concept "Circumferential" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: burns with burn of lower limb (circumferential)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Burn of lower limb" "disorder") (qualifier (snomed_concept "Circumferential" "qualifier value")))
  )
)

;; Burn of face is the adult "Burn Facial" warning sign, recorded at triage
(system_priority_evaluation
  "Urgent: burns with burn of face"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Burn of face" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: burns with burn of hand"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Burn of hand" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: burns with burn of foot"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Burn of foot" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: burns with burn of genitalia"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Burn of genitalia" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: burns with burn (site: joint structure)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Burn" "disorder") (finding_site (snomed_concept "Joint structure" "body structure")))
  )
)

(system_priority_evaluation
  "Urgent: burns with hemoglobin saturation with oxygen < 94 %"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (< (measurement (snomed_concept "Hemoglobin saturation with oxygen" "observable entity") %) 94)
  )
)

(system_priority_evaluation
  "Urgent: burns with body temperature ≥ 38 °C"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (>= (measurement (snomed_concept "Body temperature" "observable entity") °C) 38)
  )
)

;; Shock (footnote 1): page 30 diagnoses probable shock in any injured patient, burns included
(system_priority_evaluation
  "Urgent: burns with shock"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (active (condition (snomed_concept "Shock" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: burns with systolic blood pressure < 80 mmHg"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
  )
)

(system_priority_evaluation
  "Urgent: burns with traumatic injury"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Burn" "disorder"))
    (clinical_finding (snomed_concept "Traumatic injury" "disorder") (excluding (clinical_finding (snomed_concept "Burn" "disorder"))))
  )
)
