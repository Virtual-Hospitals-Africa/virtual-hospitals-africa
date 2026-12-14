# Page 43 – Weakness or tiredness: flowchart

Source: APC 2026 page 43 (`static/medical-resources/pack-2026/adult/pages/43.png`). The red box is a
flat "any of" list; the lower half of the page is a Yes/No and duration algorithm for the patient
**not** needing urgent attention.

Page 43 asks only the red-box findings that are not already recorded (8 items). The heart-failure
questions (orthopnoea, leg swelling) are asked once difficulty breathing is recorded.

```mermaid
flowchart TD
    C["Patient with weakness or tiredness"] --> G["p43 asks: sudden asymmetric weakness or numbness,<br/>difficulty speaking, visual disturbance, worsening leg weakness,<br/>thirst, dry mouth, poor skin turgor"]
    REC["Already recorded: chest pain (warning sign), Dyspnea (common symptom),<br/>glucose, RR, BP, temperature (vitals), fever, known diabetes"] --> RB
    C --> DB{"Difficulty breathing recorded?"}
    DB -- Yes --> HFQ["p43 asks: worse lying flat (orthopnoea), leg swelling"]
    HFQ -- both --> HF["Heart failure likely (151)"]
    G --> RB{"Any red-box finding?<br/>stroke/TIA signs (consider stroke or TIA 152) · glucose &lt; 3 (&lt; 4 if diabetes) or ≥ 11.1 ·<br/>chest pain · difficulty breathing or RR ≥ 30 · Hb &lt; 6 · heart failure likely ·<br/>worsening weakness of leg/s · dehydration likely · temp ≥ 38°C now or in past 3 days"}
    HF --> RB
    RB -- Yes --> URG["Urgent"]
    RB -- No --> APP["Approach: check symptoms, medications,<br/>mental health, long-term conditions (cross-references)"]
    APP --> MW{"Is there muscle weakness on examination²?"}
    MW -- Yes --> DOC["Doctor to confirm weakness; check K, Na, Ca, PO₄, TSH;<br/>discuss/refer to specialist. If no doctor, refer."]
    MW -- No --> DUR{"Duration of tiredness?"}
    DUR -- "&lt; 1 month" --> SHORT["Reassure if other symptoms managed;<br/>return if no better in 1 month"]
    DUR -- "≥ 1 month" --> LONG["Check FBC, diff count, Na, Ca, creatinine, ALT;<br/>review / discuss / refer"]
```

² If unsure how to examine for muscle weakness, discuss with doctor.

## Decision nodes → rules

| Node | Modelled as | Rule |
| --- | --- | --- |
| Presenting complaint | `Fatigue` or `Asthenia` (weakness) as clinical findings | `Check for urgent weakness or tiredness conditions` (trigger) |
| Red box: stroke/TIA signs | `Muscle weakness` and `Numbness`, each `Sudden onset` + `Asymmetry` (the face/arm/leg concepts are their descendants); `Difficulty talking`, `Visual disturbance` (no onset qualifier) | `Urgent: weakness or tiredness with <bullet>`; `Diagnose possible stroke (weakness or tiredness page)`; `Diagnose possible TIA (weakness or tiredness page)` |
| Red box: glucose | Glucose < 3, or < 4 with `(active_condition Diabetes mellitus)`, or ≥ 11.1 mmol/L | `Urgent: weakness or tiredness with <bullet>` |
| Red box: chest pain; difficulty breathing or RR ≥ 30 | `Chest pain` warning sign; `Difficulty breathing` (matches the recorded common symptom `Dyspnea`, a descendant); RR vital | `Urgent: weakness or tiredness with <bullet>` |
| Red box: Hb < 6 | Not representable (no Hb observable/unit) | — |
| Heart failure follow-up | `(and complaint (clinical_finding Difficulty breathing))` → orthopnoea, leg swelling | `Check for heart failure in weakness or tiredness with difficulty breathing` |
| Red box: heart failure likely | Orthopnoea **and** leg swelling → probable heart failure | `Diagnose probable heart failure (weakness or tiredness page)` → `(active_condition Heart failure)` in the urgent rule |
| Red box: worsening weakness of leg/s | Lower-limb muscle weakness with `Worsening` | `Urgent: weakness or tiredness with <bullet>` |
| Red box: dehydration likely | Any of thirst, dry mouth, decreased skin turgor, BP < 90/60 → probable dehydration | `Diagnose probable dehydration (weakness or tiredness page)` → `(active_condition Dehydration)` in the urgent rule |
| Red box: temperature | Temp ≥ 38 °C, or active fever | `Urgent: weakness or tiredness with <bullet>` |
| Muscle weakness on examination? Duration? | Routing to doctor/investigations/reassurance only | Not encoded (management) |

## Notes

- Every diagnosis rule also requires the complaint (Fatigue or Asthenia), because the red box
  applies to "the patient with weakness or tiredness".
- The non-urgent half of the page names no "likely" diagnosis the language can express (the only
  one, "anaemia likely" from Hb < 12/13, needs a haemoglobin value).
