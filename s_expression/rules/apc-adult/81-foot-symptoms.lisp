;; Page 81 - Foot symptoms
;; Red box: handed to page 80. Every foot finding is also a lower-limb finding (`Finding of foot
;; region` is a descendant of `Finding of lower limb`), so a foot complaint opens page 80's red-box
;; task, which asks the same three items in leg terms: unable to weight-bear after injury (fracture),
;; sudden severe pain at rest (acute limb ischaemia possible -> page 80's follow-up) and muscle pain
;; on exercise (critical limb ischaemia possible -> page 80's follow-up). Foot pain, foot injury,
;; foot ulcer and gangrene of foot are descendants of page 80's leg concepts, so page 80's probable
;; and Urgent rules fire for them. No red-box rules are repeated here.
;; Approach: the first task asks the tinea pedis signs and which kind of foot pain; each kind opens
;; its own column's questions.
(task
  "Check for causes of foot symptoms not needing urgent attention"
  adult
  (or
    (clinical_finding (snomed_concept "Finding of foot region" "finding"))
    (clinical_finding (finding_site (snomed_concept "Foot structure" "body structure")))
  )
  (check_for
    ;; Tinea pedis: cracks/peeling/scaly lesions between toes, or thickened scaly skin on soles/heels/sides of feet
    (clinical_finding (snomed_concept "Fissure in skin" "disorder") (finding_site (snomed_concept "Structure of interdigital space of foot" "body structure")))
    (clinical_finding (snomed_concept "Peeling of skin" "finding") (finding_site (snomed_concept "Structure of interdigital space of foot" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Structure of interdigital space of foot" "body structure")))
    (clinical_finding (snomed_concept "Thick skin" "finding") (finding_site (snomed_concept "Skin structure of foot" "body structure")))
    (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Skin structure of foot" "body structure")))

    ;; Generalised foot pain (opens the neuropathy and PVD questions)
    (clinical_finding (snomed_concept "Foot pain" "finding") (qualifier (snomed_concept "Generalized" "qualifier value")))

    ;; Localised pain: heel pain (plantar fasciitis), foot deformity (bunion)
    (clinical_finding (snomed_concept "Heel pain" "finding"))
    (clinical_finding (snomed_concept "Deformity of foot" "finding"))
  )
)
;; Generalised foot pain: "Constant burning pain, pins/needles or numbness of feet worse at night"
;; (peripheral neuropathy likely) or "Foot pain with muscle pain in legs or buttocks" (PVD likely)
(task
  "Check for causes of generalised foot pain"
  adult
  (clinical_finding (snomed_concept "Foot pain" "finding") (qualifier (snomed_concept "Generalized" "qualifier value")))
  (check_for
    (clinical_finding (snomed_concept "Burning feet" "finding"))
    (clinical_finding (snomed_concept "Paresthesia of foot" "finding"))
    (clinical_finding (snomed_concept "Numbness of foot" "finding"))
    (clinical_finding (snomed_concept "Muscle pain" "finding") (finding_site (snomed_concept "Lower limb structure" "body structure")))
    (clinical_finding (snomed_concept "Muscle pain" "finding") (finding_site (snomed_concept "Buttock structure" "body structure")))
  )
)
;; Localised pain: "Heel pain, worse on starting walking": plantar fasciitis likely
(task
  "Check for plantar fasciitis in heel pain"
  adult
  (clinical_finding (snomed_concept "Heel pain" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Pain aggravated by walking" "finding"))
  )
)
;; Localised pain: "Foot deformity. Bony lump at base of big toe": bunion likely
(task
  "Check for bunion in foot deformity"
  adult
  (clinical_finding (snomed_concept "Deformity of foot" "finding"))
  (check_for
    (clinical_finding (snomed_concept "Bony swelling of toe joint" "finding") (finding_site (snomed_concept "First metatarsophalangeal joint structure" "body structure")))
  )
)
(system_diagnosis_rule
  "Diagnose probable tinea pedis from foot skin changes"
  (diagnosis
    (snomed_concept "Tinea pedis" "disorder")
    probable
  )
  adult
  (or (clinical_finding (snomed_concept "Fissure in skin" "disorder") (finding_site (snomed_concept "Structure of interdigital space of foot" "body structure")))
      (clinical_finding (snomed_concept "Peeling of skin" "finding") (finding_site (snomed_concept "Structure of interdigital space of foot" "body structure")))
      (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Structure of interdigital space of foot" "body structure")))
      (and (clinical_finding (snomed_concept "Thick skin" "finding") (finding_site (snomed_concept "Skin structure of foot" "body structure")))
           (clinical_finding (snomed_concept "Scaly skin" "finding") (finding_site (snomed_concept "Skin structure of foot" "body structure")))))
)
(system_diagnosis_rule
  "Diagnose probable peripheral neuropathy from foot symptoms"
  (diagnosis
    (snomed_concept "Peripheral nerve disease" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Foot pain" "finding") (qualifier (snomed_concept "Generalized" "qualifier value")))
       (or (clinical_finding (snomed_concept "Burning feet" "finding"))
           (clinical_finding (snomed_concept "Paresthesia of foot" "finding"))
           (clinical_finding (snomed_concept "Numbness of foot" "finding"))))
)
(system_diagnosis_rule
  "Diagnose probable peripheral vascular disease from foot symptoms"
  (diagnosis
    (snomed_concept "Peripheral vascular disease" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Foot pain" "finding") (qualifier (snomed_concept "Generalized" "qualifier value")))
       (or (clinical_finding (snomed_concept "Muscle pain" "finding") (finding_site (snomed_concept "Lower limb structure" "body structure")))
           (clinical_finding (snomed_concept "Muscle pain" "finding") (finding_site (snomed_concept "Buttock structure" "body structure")))))
)
(system_diagnosis_rule
  "Diagnose probable plantar fasciitis from heel pain"
  (diagnosis
    (snomed_concept "Plantar fasciitis" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Heel pain" "finding"))
       (clinical_finding (snomed_concept "Pain aggravated by walking" "finding")))
)
(system_diagnosis_rule
  "Diagnose probable bunion from foot deformity"
  (diagnosis
    (snomed_concept "Hallux valgus AND bunion" "disorder")
    probable
  )
  adult
  (and (clinical_finding (snomed_concept "Deformity of foot" "finding"))
       (clinical_finding (snomed_concept "Bony swelling of toe joint" "finding") (finding_site (snomed_concept "First metatarsophalangeal joint structure" "body structure"))))
)
