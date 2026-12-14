;; Page 30 - The injured patient
;; Red box: "Give urgent attention to the injured patient:" with four groups
;; (Bruising and blood in urine / Wound and any of / Fracture and any of / Head injury and any of).
;; Footnote 1 (shock likely) and the lower "Head injury" box (concussion likely) give the
;; diagnosis rules. Management (fluids, morphine, splinting, collar, referral, monitoring) is not encoded.
;; Every red-box sign is a stand-alone urgent sign for its group, so nothing is gated on a possible
;; diagnosis: each group's signs are asked once its injury is recorded, split into short themed lists.
;; Already recorded, so not asked here: Seizure and Fracture, open (adult warning signs),
;; Finding of vomiting and Dizziness (common symptoms).

(task
  "Check for urgent injured patient conditions"
  adult
  (clinical_finding (snomed_concept "Traumatic injury" "disorder"))
  (check_for
    ;; Which kind of injury (each opens its own red-box group)
    (clinical_finding (snomed_concept "Wound" "disorder"))
    (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
    (clinical_finding (snomed_concept "Injury of head" "disorder"))

    ;; Bruising and blood in urine
    (clinical_finding (snomed_concept "Contusion" "disorder"))
    (clinical_finding (snomed_concept "Blood in urine" "finding"))

    ;; Footnote 1: shock likely (SBP, pulse and RR come from vitals)
    (clinical_finding (snomed_concept "Acute confusion" "finding"))
    (clinical_finding (snomed_concept "Restlessness" "finding"))
    (clinical_finding (snomed_concept "Asthenia" "finding"))
  )
)
(task
  "Check for urgent wound conditions in the injured patient"
  adult
  (clinical_finding (snomed_concept "Wound" "disorder"))
  (check_for
    ;; Poor perfusion (cold, pale, numb, no pulse) below injury
    (clinical_finding (snomed_concept "Impairment of peripheral tissue perfusion" "finding"))

    ;; Excessive or pulsatile bleeding
    (clinical_finding (snomed_concept "Bleeding" "finding") (qualifier (snomed_concept "Excessive" "qualifier value")))
    (clinical_finding (snomed_concept "Bleeding" "finding") (qualifier (snomed_concept "Pulsatile" "qualifier value")))

    ;; Penetrating wound to head/neck/chest/abdomen
    (clinical_finding (snomed_concept "Penetrating wound" "disorder") (finding_site (snomed_concept "Head structure" "body structure")))
    (clinical_finding (snomed_concept "Penetrating wound of neck" "disorder"))
    (clinical_finding (snomed_concept "Penetrating wound" "disorder") (finding_site (snomed_concept "Thoracic structure" "body structure")))
    (clinical_finding (snomed_concept "Penetrating wound of abdomen" "disorder"))
  )
)
(task
  "Check circulation and nerves below the fracture"
  adult
  (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
  (check_for
    ;; Poor perfusion (cold, pale, numb, no pulse) below fracture
    (clinical_finding (snomed_concept "Impairment of peripheral tissue perfusion" "finding"))

    ;; Increasing pain, muscle tightness, numbness in limb / Weak/numb below fracture
    (clinical_finding (snomed_concept "Pain in limb" "finding") (qualifier (snomed_concept "Increasing" "qualifier value")))
    (clinical_finding (snomed_concept "Numbness of limbs" "finding"))
    (clinical_finding (snomed_concept "Muscle weakness of limb" "finding"))
  )
)
(task
  "Check for serious fracture types in the injured patient"
  adult
  (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
  (check_for
    ;; Suspected femur, pelvis or spine fracture
    (clinical_finding (snomed_concept "Fracture of femur" "disorder"))
    (clinical_finding (snomed_concept "Fracture of pelvis" "disorder"))
    (clinical_finding (snomed_concept "Fracture of vertebral column" "disorder"))

    ;; Any rib fracture: a Yes asks how many (> 2 rib fractures)
    (clinical_finding (snomed_concept "Fracture of rib" "disorder"))

    ;; Severe deformity (open fracture is an adult warning sign, recorded at triage)
    (clinical_finding (snomed_concept "Deformity" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)
(task
  "Check for more than 2 rib fractures"
  adult
  (clinical_finding (snomed_concept "Fracture of rib" "disorder"))
  (check_for
    ;; > 2 rib fractures (Fracture of multiple ribs would include two)
    (clinical_finding (snomed_concept "Fracture of three ribs" "disorder"))
    (clinical_finding (snomed_concept "Fracture of four ribs" "disorder"))
    (clinical_finding (snomed_concept "Fracture of five ribs" "disorder"))
    (clinical_finding (snomed_concept "Fracture of six ribs" "disorder"))
    (clinical_finding (snomed_concept "Fracture of seven ribs" "disorder"))
    (clinical_finding (snomed_concept "Fracture of eight OR more ribs" "disorder"))
  )
)
(task
  "Check consciousness and neurology after head injury"
  adult
  (clinical_finding (snomed_concept "Injury of head" "disorder"))
  (check_for
    ;; Any loss of consciousness, amnesia, severe headache (seizure is a warning sign)
    (clinical_finding (snomed_concept "Loss of consciousness" "finding"))
    (clinical_finding (snomed_concept "Amnesia" "finding"))
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))

    ;; Pupils unequal or respond poorly to light
    (clinical_finding (snomed_concept "Anisocoria" "disorder"))
    (clinical_finding (snomed_concept "Sluggish pupil movement" "finding"))
    (clinical_finding (snomed_concept "No pupillary reaction to light" "finding"))

    ;; Weak/numb limb/s
    (clinical_finding (snomed_concept "Muscle weakness of limb" "finding"))
    (clinical_finding (snomed_concept "Numbness of limbs" "finding"))
  )
)
(task
  "Check for skull fracture signs after head injury"
  adult
  (clinical_finding (snomed_concept "Injury of head" "disorder"))
  (check_for
    ;; Suspected skull fracture, bruising around eyes or behind ears, blood behind eardrum
    (clinical_finding (snomed_concept "Fracture of skull" "disorder"))
    (clinical_finding (snomed_concept "Ecchymosis of periorbital region" "disorder"))
    (clinical_finding (snomed_concept "Ecchymosis of postauricular region" "finding"))
    (clinical_finding (snomed_concept "Hematotympanum" "disorder"))

    ;; Blood/clear fluid leaking from nose/ear
    (clinical_finding (snomed_concept "Bleeding from nose" "finding"))
    (clinical_finding (snomed_concept "Bleeding from ear" "disorder"))
    (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Clear" "qualifier value")))
    (clinical_finding (snomed_concept "Ear discharge" "finding") (qualifier (snomed_concept "Clear" "qualifier value")))
  )
)
(task
  "Check for other injuries, intoxication and concussion after head injury"
  adult
  (clinical_finding (snomed_concept "Injury of head" "disorder"))
  (check_for
    ;; >= 1 other injury, drug/alcohol intoxication (vomiting is a common symptom)
    (clinical_finding (snomed_concept "Multiple injuries" "disorder"))
    (clinical_finding (snomed_concept "Intoxication" "disorder"))

    ;; Lower "Head injury" box: mild headache, dizziness (common symptom) or mental fogginess, concussion likely
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Mild" "qualifier value")))
    (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
  )
)
(system_diagnosis_rule
  "Diagnose probable shock in the injured patient"
  (diagnosis
    (snomed_concept "Shock" "disorder")
    probable
  )
  adult
  ;; Footnote 1: "If SBP < 80, pulse >= 100, respiratory rate > 30, confusion/restlessness, weakness, shock likely."
  (and
    (or (clinical_finding (snomed_concept "Traumatic injury" "disorder"))
        (clinical_finding (snomed_concept "Wound" "disorder"))
        (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
        (clinical_finding (snomed_concept "Injury of head" "disorder"))
    )
    (or (< (measurement (snomed_concept "Systolic blood pressure" "observable entity") mmHg) 80)
        (>= (measurement (snomed_concept "Pulse, function" "observable entity") bpm) 100)
        (> (measurement (snomed_concept "Respiratory rate" "observable entity") bpm) 30)
        (clinical_finding (snomed_concept "Acute confusion" "finding"))
        (clinical_finding (snomed_concept "Restlessness" "finding"))
        (clinical_finding (snomed_concept "Asthenia" "finding"))
    )
  )
)
(system_diagnosis_rule
  "Diagnose probable concussion after head injury"
  (diagnosis
    (snomed_concept "Concussion injury of brain" "disorder")
    probable
  )
  adult
  ;; Lower "Head injury" box: "If mild headache, dizziness or mental fogginess, concussion likely"
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (or (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Mild" "qualifier value")))
        (clinical_finding (snomed_concept "Dizziness" "finding"))
        (clinical_finding (snomed_concept "Clouded consciousness" "finding"))
    )
  )
)

(system_priority_evaluation
  "Urgent: injured patient with bruising and blood in urine"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Contusion" "disorder"))
    (clinical_finding (snomed_concept "Blood in urine" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with wound danger signs: poor perfusion below injury"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Wound" "disorder"))
    (clinical_finding (snomed_concept "Impairment of peripheral tissue perfusion" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with wound danger signs: bleeding (excessive)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Wound" "disorder"))
    (clinical_finding (snomed_concept "Bleeding" "finding") (qualifier (snomed_concept "Excessive" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with wound danger signs: bleeding (pulsatile)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Wound" "disorder"))
    (clinical_finding (snomed_concept "Bleeding" "finding") (qualifier (snomed_concept "Pulsatile" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with wound danger signs: penetrating wound (site: head structure)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Wound" "disorder"))
    (clinical_finding (snomed_concept "Penetrating wound" "disorder") (finding_site (snomed_concept "Head structure" "body structure")))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with wound danger signs: penetrating wound of neck"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Wound" "disorder"))
    (clinical_finding (snomed_concept "Penetrating wound of neck" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with wound danger signs: penetrating wound (site: thoracic structure)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Wound" "disorder"))
    (clinical_finding (snomed_concept "Penetrating wound" "disorder") (finding_site (snomed_concept "Thoracic structure" "body structure")))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with wound danger signs: penetrating wound of abdomen"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Wound" "disorder"))
    (clinical_finding (snomed_concept "Penetrating wound of abdomen" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with fracture danger signs: poor perfusion below fracture"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
    (clinical_finding (snomed_concept "Impairment of peripheral tissue perfusion" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with fracture danger signs: pain in limb (increasing)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
    (clinical_finding (snomed_concept "Pain in limb" "finding") (qualifier (snomed_concept "Increasing" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with fracture danger signs: numbness of limbs"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
    (clinical_finding (snomed_concept "Numbness of limbs" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with fracture danger signs: muscle weakness of limb"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
    (clinical_finding (snomed_concept "Muscle weakness of limb" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with fracture danger signs: fracture of femur"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
    (clinical_finding (snomed_concept "Fracture of femur" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with fracture danger signs: fracture of pelvis"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
    (clinical_finding (snomed_concept "Fracture of pelvis" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with fracture danger signs: fracture of vertebral column"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
    (clinical_finding (snomed_concept "Fracture of vertebral column" "disorder"))
  )
)

;; Open fracture: "Fracture, open" is the adult "Compound Fracture" warning sign, recorded at triage
(system_priority_evaluation
  "Urgent: injured patient with fracture danger signs: fracture, open"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
    (clinical_finding (snomed_concept "Fracture, open" "morphologic abnormality"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with fracture danger signs: more than 2 rib fractures"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
    (or (clinical_finding (snomed_concept "Fracture of three ribs" "disorder"))
        (clinical_finding (snomed_concept "Fracture of four ribs" "disorder"))
        (clinical_finding (snomed_concept "Fracture of five ribs" "disorder"))
        (clinical_finding (snomed_concept "Fracture of six ribs" "disorder"))
        (clinical_finding (snomed_concept "Fracture of seven ribs" "disorder"))
        (clinical_finding (snomed_concept "Fracture of eight OR more ribs" "disorder"))
    )
  )
)

(system_priority_evaluation
  "Urgent: injured patient with fracture danger signs: deformity (severe)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Fracture of bone" "disorder"))
    (clinical_finding (snomed_concept "Deformity" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: loss of consciousness"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Loss of consciousness" "finding"))
  )
)

;; Seizure is an adult warning sign, recorded at triage
(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: seizure"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Seizure" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: headache (severe)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Headache" "finding") (qualifier (snomed_concept "Severe (severity modifier)" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: amnesia"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Amnesia" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: fracture of skull"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Fracture of skull" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: ecchymosis of periorbital region"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Ecchymosis of periorbital region" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: ecchymosis of postauricular region"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Ecchymosis of postauricular region" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: hematotympanum"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Hematotympanum" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: bleeding from nose"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Bleeding from nose" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: bleeding from ear"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Bleeding from ear" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: nasal discharge (clear)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Nasal discharge" "finding") (qualifier (snomed_concept "Clear" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: ear discharge (clear)"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Ear discharge" "finding") (qualifier (snomed_concept "Clear" "qualifier value")))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: anisocoria"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Anisocoria" "disorder"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: sluggish pupil movement"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Sluggish pupil movement" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: no pupillary reaction to light"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "No pupillary reaction to light" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: muscle weakness of limb"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Muscle weakness of limb" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: numbness of limbs"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Numbness of limbs" "finding"))
  )
)

;; "Vomiting >= 2 times": the count cannot be expressed; any vomiting (a common symptom) is used
(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: finding of vomiting"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Finding of vomiting" "finding"))
  )
)

(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: multiple injuries"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Multiple injuries" "disorder"))
  )
)

;; Drug/alcohol intoxication: Alcohol intoxication is a descendant of Intoxication, so one rule covers both
(system_priority_evaluation
  "Urgent: injured patient with head injury danger signs: intoxication"
  adult
  Urgent
  (and
    (clinical_finding (snomed_concept "Injury of head" "disorder"))
    (clinical_finding (snomed_concept "Intoxication" "disorder"))
  )
)
