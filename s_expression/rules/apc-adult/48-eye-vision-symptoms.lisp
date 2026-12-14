;; Page 48 - Eye/vision symptoms
;; Red box: "Give urgent attention to the patient with eye or vision symptoms and any of:"
;; Stand-alone red-box signs are asked in the first task. Where the red box needs a key finding plus
;; more ("whole eyelid swollen, red and painful", "painful eye with redness, blurred vision ..."),
;; only the key finding is asked here and the rest follows from it:
;;   excessive discharge -> gonococcal conjunctivitis possible -> recent STI?, sudden redness?
;;   swollen eyelid -> red? painful? (orbital cellulitis)
;;   one painful eye -> red? watery? (and, with a red eye, the acute glaucoma features)
;;   eye injury -> which injury; shingles -> involving eye or nose?
;;   BP >= 140/90 -> pregnant? postpartum?
;; Chemical burn is a warning sign, already recorded.
(task
  "Check for urgent eye/vision conditions"
  adult
  (or
    (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
    (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
  )
  (check_for
    ;; New sudden asymmetric weakness or numbness of face, arm or leg; difficulty speaking or visual
    ;; disturbance: stroke or TIA likely (same wording as page 47, so a headache patient is asked once)
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty talking" "finding"))

    ;; Sudden loss or change in vision/movement of eye (Sudden visual loss is a descendant of Visual disturbance)
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Disorder of eye movements" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))

    ;; Sudden bulging of eye, sudden drooping of eyelid
    (clinical_finding (snomed_concept "Exophthalmos" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Ptosis of eyelid" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))

    ;; Excessive eye discharge: gonococcal conjunctivitis possible
    (clinical_finding (snomed_concept "Discharge from eye" "finding") (qualifier (snomed_concept "Excessive" "qualifier value")))

    ;; Whole eyelid swollen (a Yes asks red and painful: orbital cellulitis)
    (clinical_finding (snomed_concept "Swelling of eyelid" "finding"))

    ;; One painful red/watery eye (a Yes asks red or watery)
    (clinical_finding (snomed_concept "Pain in eye" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))

    ;; Penetrating injury, eyelid laceration (a Yes asks which), metallic foreign body
    (clinical_finding (snomed_concept "Injury of eye region" "disorder"))
    (clinical_finding (snomed_concept "Metal foreign body in eye region" "disorder"))

    ;; Shingles (a Yes asks whether it involves the eye or nose)
    (clinical_finding (snomed_concept "Herpes zoster" "disorder"))

    ;; Corneal ulcer, hazy cornea
    (clinical_finding (snomed_concept "Corneal ulcer" "disorder"))
    (clinical_finding (snomed_concept "Corneal haze" "disorder"))

    ;; Yellow eyes: jaundice likely (-> 94)
    (clinical_finding (snomed_concept "Scleral icterus" "finding"))
  )
)
;; Red box bullet: "If sudden redness and excessive eye discharge with recent STI symptoms: gonococcal conjunctivitis likely"
(task
  "Check for gonococcal conjunctivitis"
  adult
  (diagnosis (snomed_concept "Gonococcal conjunctivitis" "disorder") possible)
  (check_for
    (clinical_finding (snomed_concept "Red eye" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Sexually transmitted infectious disease" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
  ;; Neither sudden redness nor recent STI symptoms: gonococcal conjunctivitis improbable
  rules_out_diagnosis
)
;; Red box bullet: "Whole eyelid swollen, red and painful: orbital cellulitis likely"
(task
  "Check for orbital cellulitis in swollen eyelid"
  adult
  (clinical_finding (snomed_concept "Swelling of eyelid" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Erythema" "finding") (finding_site (snomed_concept "Eyelid structure" "body structure")))
    (clinical_finding (snomed_concept "Pain" "finding") (finding_site (snomed_concept "Eyelid structure" "body structure")))
  )
)
;; Red box bullet: "One painful red/watery eye"
(task
  "Check for red or watery eye in one painful eye"
  adult
  (clinical_finding (snomed_concept "Pain in eye" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
  (check_for
    (clinical_finding (snomed_concept "Red eye" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (clinical_finding (snomed_concept "Watery eye" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
  )
)
;; Red box, "Manage and refer urgently": "If painful eye with redness, blurred vision, haloes around
;; light, dilated unreactive pupil, headache/nausea/vomiting, acute glaucoma likely".
;; Headache, nausea and vomiting are common symptoms, not asked.
(task
  "Check for acute glaucoma in painful red eye"
  adult
  (and (clinical_finding (snomed_concept "Pain in eye" "finding"))
       (clinical_finding (snomed_concept "Red eye" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Blurring of visual image" "finding"))
    (clinical_finding (snomed_concept "Sees haloes around lights" "finding"))
    (clinical_finding (snomed_concept "Fixed dilatation of pupil" "finding"))
  )
)
;; Red box bullets: "Penetrating injury", "Penetrating or metallic foreign body", "Eyelid laceration"
(task
  "Check for penetrating eye injury or eyelid laceration"
  adult
  (clinical_finding (snomed_concept "Injury of eye region" "disorder"))
  (check_for
    (clinical_finding (snomed_concept "Penetrating wound of eye" "disorder"))
    (clinical_finding (snomed_concept "Penetrating wound of eyeball with foreign body" "disorder"))
    (clinical_finding (snomed_concept "Laceration of eyelid" "disorder"))
  )
)
;; Red box bullet: "Shingles involving eye or nose"
(task
  "Check for shingles involving eye or nose"
  adult
  (clinical_finding (snomed_concept "Herpes zoster" "disorder"))
  (check_for
    (clinical_finding (snomed_concept "Herpes zoster ophthalmicus" "disorder"))
    (clinical_finding (snomed_concept "Herpes zoster" "disorder") (finding_site (snomed_concept "Nasal structure" "body structure")))
  )
)
;; Red box bullet: "Pregnant or up to 1 week post-partum, and BP >= 140/90: treat as severe pre-eclampsia"
;; Only asked once BP is >= 140/90
(task
  "Check for pregnancy in eye/vision symptoms with raised blood pressure"
  adult
  (and (or (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
           (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure"))))
       (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 140)
           (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 90)))
  (check_for
    (clinical_finding (snomed_concept "Pregnancy" "finding"))
    (clinical_finding (snomed_concept "Postpartum state" "finding"))
  )
)

;; Page 48 - "Approach to patient with eye/vision symptoms not needing urgent attention".
;; Each question is asked only on the answer its arrow leads from.
(task
  "Check for discharging or watery eyes and eyelid lumps"
  adult
  (or
    (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
    (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
  )
  (check_for
    ;; Eyes discharging or watery
    (clinical_finding (snomed_concept "Discharge from eye" "finding"))
    (clinical_finding (snomed_concept "Watery eye" "finding"))

    ;; Eyelid problems: painful lump on eyelid
    (clinical_finding (snomed_concept "Lump in eyelid" "finding"))
  )
)
;; Eyes discharging or watery -> is there a prominent itch?
(task
  "Check for itch in discharging or watery eyes"
  adult
  (or (clinical_finding (snomed_concept "Discharge from eye" "finding"))
      (clinical_finding (snomed_concept "Watery eye" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Itching of eye" "finding"))
  )
)
;; Itch = Yes -> both eyes involved, or eczema, hayfever or asthma?
(task
  "Check for allergic conjunctivitis in itchy discharging or watery eyes"
  adult
  (and (or (clinical_finding (snomed_concept "Discharge from eye" "finding"))
           (clinical_finding (snomed_concept "Watery eye" "finding")))
       (clinical_finding (snomed_concept "Itching of eye" "finding")))
  (check_for
    (clinical_finding (snomed_concept "Discharge from eye" "finding") (qualifier (snomed_concept "Right and left" "qualifier value")))
    (clinical_finding (snomed_concept "Watery eye" "finding") (qualifier (snomed_concept "Right and left" "qualifier value")))
    (clinical_finding (snomed_concept "Eczema" "disorder"))
    (clinical_finding (snomed_concept "Allergic rhinitis caused by pollen" "disorder"))
    (clinical_finding (snomed_concept "Asthma" "disorder"))
  )
)
;; Itch = No -> is the discharge clear or pus? (fever and sore throat are already recorded)
(task
  "Check discharge type in discharging or watery eyes without itch"
  adult
  (and (or (clinical_finding (snomed_concept "Discharge from eye" "finding"))
           (clinical_finding (snomed_concept "Watery eye" "finding")))
       (no (clinical_finding (snomed_concept "Itching of eye" "finding"))))
  (check_for
    (clinical_finding (snomed_concept "Serous conjunctival discharge" "finding"))
    (clinical_finding (snomed_concept "Localized enlarged lymph nodes" "disorder"))
    (clinical_finding (snomed_concept "Purulent conjunctival discharge" "finding"))
  )
)
;; Eyelid problems: "If painful lump on eyelid, stye likely"
(task
  "Check for pain in eyelid lump"
  adult
  (clinical_finding (snomed_concept "Lump in eyelid" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Pain" "finding") (finding_site (snomed_concept "Eyelid structure" "body structure")))
  )
)

;; Page 48 - Red box: "... difficulty speaking or visual disturbance: stroke or TIA likely"
(system_diagnosis_rule
  "Diagnose probable stroke or TIA in a patient with eye/vision symptoms"
  (diagnosis
    (snomed_concept "Cerebrovascular accident" "disorder")
    probable
  )
  adult
  (or
    (clinical_finding (snomed_concept "Muscle weakness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Difficulty talking" "finding"))
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

;; Page 48 - Red box: "If sudden redness and excessive eye discharge with recent STI symptoms: gonococcal conjunctivitis likely"
;; Excessive discharge alone makes it possible; the follow-up asks the rest
(system_diagnosis_rule
  "Diagnose possible gonococcal conjunctivitis from excessive eye discharge"
  (diagnosis
    (snomed_concept "Gonococcal conjunctivitis" "disorder")
    possible
  )
  adult
  (clinical_finding (snomed_concept "Discharge from eye" "finding") (qualifier (snomed_concept "Excessive" "qualifier value")))
)
(system_diagnosis_rule
  "Diagnose probable gonococcal conjunctivitis"
  (diagnosis
    (snomed_concept "Gonococcal conjunctivitis" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Red eye" "finding") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
    (clinical_finding (snomed_concept "Discharge from eye" "finding") (qualifier (snomed_concept "Excessive" "qualifier value")))
    (clinical_finding (snomed_concept "Sexually transmitted infectious disease" "disorder") (qualifier (snomed_concept "Recent" "qualifier value")))
  )
)

;; Page 48 - Red box: "Whole eyelid swollen, red and painful: orbital cellulitis likely"
(system_diagnosis_rule
  "Diagnose probable orbital cellulitis"
  (diagnosis
    (snomed_concept "Orbital cellulitis" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Swelling of eyelid" "finding"))
    (clinical_finding (snomed_concept "Erythema" "finding") (finding_site (snomed_concept "Eyelid structure" "body structure")))
    (clinical_finding (snomed_concept "Pain" "finding") (finding_site (snomed_concept "Eyelid structure" "body structure")))
  )
)

;; Page 48 - Red box, "Manage and refer urgently": "If painful eye with redness, blurred vision, haloes around light,
;; dilated unreactive pupil, headache/nausea/vomiting, acute glaucoma likely"
(system_diagnosis_rule
  "Diagnose probable acute glaucoma in a patient with eye/vision symptoms"
  (diagnosis
    (snomed_concept "Acute angle closure" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Pain in eye" "finding"))
    (clinical_finding (snomed_concept "Red eye" "finding"))
    (clinical_finding (snomed_concept "Blurring of visual image" "finding"))
    (clinical_finding (snomed_concept "Sees haloes around lights" "finding"))
    (clinical_finding (snomed_concept "Fixed dilatation of pupil" "finding"))
    (or (clinical_finding (snomed_concept "Headache" "finding"))
        (clinical_finding (snomed_concept "Nausea" "finding"))
        (clinical_finding (snomed_concept "Finding of vomiting" "finding")))
  )
)

;; Page 48 - Red box: "Yellow eyes: jaundice likely"
(system_diagnosis_rule
  "Diagnose probable jaundice from yellow eyes"
  (diagnosis
    (snomed_concept "Jaundice" "finding")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Scleral icterus" "finding"))
)

;; Page 48 - Approach: prominent itch = Yes, "If both eyes involved or patient has eczema, hayfever or asthma,
;; allergic conjunctivitis likely"
(system_diagnosis_rule
  "Diagnose probable allergic conjunctivitis"
  (diagnosis
    (snomed_concept "Allergic conjunctivitis" "disorder")
    probable
  )
  adult
  (and
    (or (clinical_finding (snomed_concept "Discharge from eye" "finding"))
        (clinical_finding (snomed_concept "Watery eye" "finding")))
    (clinical_finding (snomed_concept "Itching of eye" "finding"))
    (or (clinical_finding (snomed_concept "Discharge from eye" "finding") (qualifier (snomed_concept "Right and left" "qualifier value")))
        (clinical_finding (snomed_concept "Watery eye" "finding") (qualifier (snomed_concept "Right and left" "qualifier value")))
        (clinical_finding (snomed_concept "Eczema" "disorder"))
        (clinical_finding (snomed_concept "Allergic rhinitis caused by pollen" "disorder"))
        (clinical_finding (snomed_concept "Asthma" "disorder")))
  )
)

;; Page 48 - Approach: prominent itch = No, "Clear watery discharge, fever, sore throat, enlarged lymph nodes":
;; viral conjunctivitis likely
(system_diagnosis_rule
  "Diagnose probable viral conjunctivitis"
  (diagnosis
    (snomed_concept "Viral conjunctivitis" "disorder")
    probable
  )
  adult
  (and
    (no (clinical_finding (snomed_concept "Itching of eye" "finding")))
    (clinical_finding (snomed_concept "Serous conjunctival discharge" "finding"))
    (or (active (condition (snomed_concept "Fever" "finding")))
        (clinical_finding (snomed_concept "Sore throat" "finding"))
        (clinical_finding (snomed_concept "Localized enlarged lymph nodes" "disorder")))
  )
)

;; Page 48 - Approach: prominent itch = No, discharge is pus: bacterial conjunctivitis likely
(system_diagnosis_rule
  "Diagnose probable bacterial conjunctivitis"
  (diagnosis
    (snomed_concept "Bacterial conjunctivitis" "disorder")
    probable
  )
  adult
  (and
    (no (clinical_finding (snomed_concept "Itching of eye" "finding")))
    (clinical_finding (snomed_concept "Purulent conjunctival discharge" "finding"))
  )
)

;; Page 48 - Eyelid problems: "If painful lump on eyelid, stye likely"
(system_diagnosis_rule
  "Diagnose probable stye"
  (diagnosis
    (snomed_concept "Hordeolum" "disorder")
    probable
  )
  adult
  (and
    (clinical_finding (snomed_concept "Lump in eyelid" "finding"))
    (clinical_finding (snomed_concept "Pain" "finding") (finding_site (snomed_concept "Eyelid structure" "body structure")))
  )
)

;; Page 48 - Red box: "Give urgent attention to the patient with eye or vision symptoms and any of:"
(system_priority_evaluation
  "Urgent: eye/vision symptoms with cerebrovascular accident"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (active (condition (snomed_concept "Cerebrovascular accident" "disorder")))
  )
)

;; BP >= 180/110 and not pregnant. The pregnancy question opens once BP >= 140/90, so the No is
;; recorded; a pregnant patient with BP >= 180/110 meets the pre-eclampsia line below instead.
;; test/models/rules_negative_evidence.test.ts uses this rule as its real (no X) example.
(system_priority_evaluation
  "Urgent: eye/vision symptoms with systolic blood pressure ≥ 180 mmHg or diastolic blood pressure ≥ 110 mmHg and no pregnancy"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 180)
        (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 110))
    (no (clinical_finding (snomed_concept "Pregnancy" "finding")))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with pain in eye (unilateral) and red eye (unilateral) or watery eye (unilateral)"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Pain in eye" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
    (or (clinical_finding (snomed_concept "Red eye" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value")))
        (clinical_finding (snomed_concept "Watery eye" "finding") (qualifier (snomed_concept "Unilateral" "qualifier value"))))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with gonococcal conjunctivitis"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (active (condition (snomed_concept "Gonococcal conjunctivitis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with herpes zoster ophthalmicus"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Herpes zoster ophthalmicus" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with herpes zoster (site: nasal structure)"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Herpes zoster" "disorder") (finding_site (snomed_concept "Nasal structure" "body structure")))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with orbital cellulitis"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (active (condition (snomed_concept "Orbital cellulitis" "disorder")))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with exophthalmos (sudden onset)"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Exophthalmos" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with visual disturbance (sudden onset)"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Visual disturbance" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with disorder of eye movements (sudden onset)"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Disorder of eye movements" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with penetrating wound of eye"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Penetrating wound of eye" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with pregnancy or onset of postpartum state ≤ 1 weeks ago and systolic blood pressure ≥ 140 mmHg …"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (or (clinical_finding (snomed_concept "Pregnancy" "finding"))
        (<= (onset (clinical_finding (snomed_concept "Postpartum state" "finding"))) (time_ago 1 weeks)))
    (or (>= (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 140)
        (>= (measurement (snomed_concept "Diastolic blood pressure" "observable entity") mmHg) 90))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with laceration of eyelid"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Laceration of eyelid" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with penetrating wound of eyeball with foreign body"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Penetrating wound of eyeball with foreign body" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with metal foreign body in eye region"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Metal foreign body in eye region" "disorder"))
  )
)

;; Chemical burn is a warning sign, already recorded
(system_priority_evaluation
  "Urgent: eye/vision symptoms with chemical burn"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Chemical burn" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with corneal ulcer"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Corneal ulcer" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with corneal haze"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Corneal haze" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with ptosis of eyelid (sudden onset)"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (clinical_finding (snomed_concept "Ptosis of eyelid" "disorder") (qualifier (snomed_concept "Sudden onset" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with jaundice"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (active (condition (snomed_concept "Jaundice" "finding")))
  )
)

(system_priority_evaluation
  "Urgent: eye/vision symptoms with acute angle closure"
  adult
  Urgent
  (and
    (or
      (clinical_finding (snomed_concept "Eye / vision finding" "finding"))
      (clinical_finding (finding_site (snomed_concept "Structure of eye proper" "body structure")))
    )
    (active (condition (snomed_concept "Acute angle closure" "disorder")))
  )
)
