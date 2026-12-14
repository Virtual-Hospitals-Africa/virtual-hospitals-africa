;; Page 60 - Constipation
;; This page also owns "No stools or flatus/wind for past 24 hours" for pages 56 (abdominal pain,
;; "If constipated 60") and 57 (nausea/vomiting): constipation is a recorded common symptom, so these
;; questions open for them too, and the Urgent rule below needs only abdominal pain/distension.
;; It also owns faecal impaction for page 58 (diarrhoea), whose rectal check asks the same finding.
(task
  "Check for urgent constipation conditions"
  adult
  (clinical_finding (snomed_concept "Constipation" "finding"))
  (check_for
    ;; Red box: no stools or flatus/wind in the past 24 hours with abdominal pain/distension
    ;; (abdominal pain is a recorded warning sign)
    (clinical_finding (snomed_concept "Obstipation" "disorder"))
    (clinical_finding (snomed_concept "Unable to break wind" "finding"))
    (clinical_finding (snomed_concept "Distension of abdomen" "finding"))

    ;; Impaction gate: bed-bound/receiving palliative care, or overflow diarrhoea
    ;; (bed-bound also from the mobility assessment, stretcher/immobile, in the vitals)
    (clinical_finding (snomed_concept "Bed-ridden" "finding"))
    (clinical_finding (snomed_concept "Seen by palliative care service" "finding"))
    (clinical_finding (snomed_concept "Chronic constipation with overflow" "disorder"))
  )
)
;; "If > 65 years, bed-bound/receiving palliative care, or overflow diarrhoea (prolonged constipation
;; followed by watery stool), check for solid immobile bulk of stool in rectum". Overflow diarrhoea
;; diagnosed on page 58 opens this too.
(task
  "Check for faecal impaction in constipation"
  adult
  (or (and (clinical_finding (snomed_concept "Constipation" "finding"))
           (or (clinical_finding (snomed_concept "Unable to walk" "finding"))
               (clinical_finding (snomed_concept "Bed-ridden" "finding"))
               (clinical_finding (snomed_concept "Seen by palliative care service" "finding"))
           )
      )
      (active (condition (snomed_concept "Chronic constipation with overflow" "disorder")))
  )
  (check_for
    ;; Solid immobile bulk of stool in rectum (page 58 asks the same)
    (clinical_finding (snomed_concept "Fullness of rectum due to feces" "finding"))
  )
)
;; "Assess the patient with constipation for colorectal cancer": diarrhoea, abdominal pain and fatigue
;; are already recorded (common symptom or warning sign), so not asked
(task
  "Check for colorectal cancer symptoms in constipation"
  adult
  (clinical_finding (snomed_concept "Constipation" "finding"))
  (check_for
    ;; Rectal bleeding or visible blood in stool
    (clinical_finding (snomed_concept "Rectal hemorrhage" "disorder"))
    (clinical_finding (snomed_concept "Hematochezia" "finding"))

    ;; Persistent abdominal discomfort including cramps, gas or pain
    (clinical_finding (snomed_concept "Abdominal discomfort" "finding"))
    (clinical_finding (snomed_concept "Flatulence symptom" "finding"))

    (clinical_finding (snomed_concept "Tenesmus of anus and/or rectum" "finding"))

    ;; Unexplained weight loss/weakness/fatigue
    (clinical_finding (snomed_concept "Unexplained weight loss" "finding"))
    (clinical_finding (snomed_concept "Asthenia" "finding"))
  )
)
;; "If present, impaction likely: refer" (pages 58 and 60): the rectal finding is the evidence;
;; who is examined is decided by the two check tasks' triggers
(system_diagnosis_rule
  "Diagnose probable faecal impaction"
  (diagnosis
    (snomed_concept "Fecal impaction" "disorder")
    probable
  )
  adult
  (clinical_finding (snomed_concept "Fullness of rectum due to feces" "finding"))
)
(system_diagnosis_rule
  "Diagnose possible colorectal cancer in constipation"
  (diagnosis
    (snomed_concept "Malignant neoplasm of cecum and/or colon and/or rectum" "disorder")
    possible
  )
  adult
  (and (clinical_finding (snomed_concept "Constipation" "finding"))
       (or (clinical_finding (snomed_concept "Diarrhea" "finding"))
           (clinical_finding (snomed_concept "Rectal hemorrhage" "disorder"))
           (clinical_finding (snomed_concept "Hematochezia" "finding"))
           (clinical_finding (snomed_concept "Abdominal discomfort" "finding"))
           (clinical_finding (snomed_concept "Flatulence symptom" "finding"))
           ;; Also matches cramps (Abdominal colic)
           (clinical_finding (snomed_concept "Abdominal pain" "finding"))
           (clinical_finding (snomed_concept "Tenesmus of anus and/or rectum" "finding"))
           (clinical_finding (snomed_concept "Unexplained weight loss" "finding"))
           (clinical_finding (snomed_concept "Asthenia" "finding"))
           (clinical_finding (snomed_concept "Fatigue" "finding"))
       )
  )
)
;; "No stools or flatus/wind in the past 24 hours with abdominal pain/distension": neither stools nor
;; flatus, each for at least 24 hours
(system_priority_evaluation
  "Urgent: constipation with no stools or flatus for 24 hours"
  adult
  Urgent
  (and (clinical_finding (snomed_concept "Constipation" "finding"))
       (clinical_finding (snomed_concept "Obstipation" "disorder"))
       (clinical_finding (snomed_concept "Unable to break wind" "finding"))
       (>= (onset (clinical_finding (snomed_concept "Obstipation" "disorder"))) (time_ago 24 hours))
       (>= (onset (clinical_finding (snomed_concept "Unable to break wind" "finding"))) (time_ago 24 hours))
       (or (clinical_finding (snomed_concept "Abdominal pain" "finding"))
           (clinical_finding (snomed_concept "Distension of abdomen" "finding"))
       )
  )
)
