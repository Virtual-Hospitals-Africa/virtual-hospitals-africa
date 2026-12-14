# Page 78 – Back pain: flowchart

Source: APC 2026 page 78 (`static/medical-resources/pack-2026/adult/pages/78.png`): red box, then
"Approach to patient with back pain not needing urgent attention".

The first task asks only the red box's stand-alone signs and key findings (12 items). Flank pain
opens the dipstick; its results open the complicated-pyelonephritis factors or the kidney-stone
features. The approach's Q2 and Q3 are each asked only on the previous question's No.

```mermaid
flowchart TD
    START["Patient with back pain (common symptom)"] --> RB["First task: bladder/bowel disturbance, numbness of buttocks/perineum/legs,<br/>leg weakness/difficulty walking, recent injury, sudden severe upper abdominal pain,<br/>flank pain, pulsatile abdominal mass, known cancer"]
    RB -- "any stand-alone sign" --> URG["Give urgent attention. Manage and refer urgently"]
    RB -- "upper abdominal pain + nausea/vomiting (common symptoms)" --> PAN["Pancreatitis likely. Urgent"]
    RB -- "pulsatile mass" --> AAA["AAA likely. Urgent"]
    RB -- "flank pain" --> DIP["Dipstick task: leucocytes, nitrites, blood"]
    DIP -- "leucocytes/nitrites" --> PYEU["Uncomplicated pyelonephritis likely"]
    DIP -- "leucocytes/nitrites" --> CPF{"Task: confusion, diabetes, male, pregnant, post menopause<br/>(vomiting, sepsis vitals already recorded)"}
    CPF -- any --> CPY["Complicated pyelonephritis likely. Urgent"]
    DIP -- "blood" --> KSF{"Task: sudden severe one-sided flank pain?<br/>radiating to groin?"}
    KSF -- both --> KS["Kidney stone likely. Urgent"]
    START --> MPX["Unexplained rash/lesions + backache: page 82's mpox rule → 40"]
    START --> Q1{"Q1 task: weight loss, night sweats<br/>(cough, fever: common symptoms)"}
    Q1 -- Yes --> TB["Check for TB → 102 and doctor: back x-ray, discuss/refer"]
    Q1 -- No --> Q2{"Q2 task: pain progressive or > 6 weeks (onset), previous cancer or back surgery,<br/>osteoporosis, oral steroid use, HIV, IV drug use or deformity? (> 50 years not modelled)"}
    Q2 -- Yes --> XR["Doctor to: do back x-ray; discuss results with specialist/refer"]
    Q2 -- No --> Q3{"Q3 task: sleep disturbed by pain, pain better with exercise,<br/>morning stiffness? (< 40 years, not better with rest not modelled)"}
    Q3 -- No --> MECH["Mechanical back pain likely"]
    Q3 -- Yes --> INFL["Inflammatory back pain likely (not encoded)"]
    Q3 -- Unsure --> IBU["Give ibuprofen; refer to doctor"]
    INFL --> IBU
```

## Decision nodes → rules

| Node                                                          | Modelled as                                                                                                              | Rule                                                                                |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Red box stand-alone signs and key findings                    | `check_for` triggered by Backache (12 items)                                                                             | `Check for urgent back pain conditions`                                             |
| "If flank pain, check urine dipstick"                         | Backache **and** flank pain                                                                                              | `Check urine dipstick in back pain with flank pain`                                 |
| Complicated pyelonephritis factors                            | Backache **and** flank pain **and** leucocytes or nitrites opens confusion, diabetes, male, pregnant, post menopause     | `Check for complicated pyelonephritis in back pain`                                 |
| Kidney stone features                                         | Backache **and** flank pain **and** blood in urine opens sudden severe one-sided flank pain, radiating to groin           | `Check for kidney stone in back pain`                                               |
| Sudden onset severe upper abdominal pain with nausea/vomiting | `probable` Acute pancreatitis (nausea/vomiting are common symptoms)                                                      | `Diagnose probable pancreatitis in back pain`                                       |
| Complicated pyelonephritis likely                             | `probable` Acute pyelonephritis; urgency written from the criteria themselves                                            | `Diagnose probable complicated pyelonephritis in back pain`                         |
| Kidney stone likely                                           | `probable` Kidney stone                                                                                                  | `Diagnose probable kidney stone in back pain`                                       |
| Pulsatile abdominal mass                                      | `probable` Abdominal aortic aneurysm                                                                                     | `Diagnose probable abdominal aortic aneurysm in back pain`                          |
| Red box = Yes                                                 | Backache **and** any red-box item                                                                                        | `Urgent: back pain with <bullet>`                                                   |
| Uncomplicated pyelonephritis                                  | `probable` Acute pyelonephritis from flank pain and leucocytes/nitrites                                                  | `Diagnose probable uncomplicated pyelonephritis in back pain`                       |
| Consider mpox                                                 | Page 82's `Diagnose possible mpox from skin symptoms` (rash/lesion **and** backache or another feature)                  | none on this page                                                                   |
| Q1                                                            | Weight loss, night sweats asked; cough and fever are common symptoms                                                     | `Check for TB symptoms in back pain`                                                |
| Q1 = Yes → Check for TB                                       | `possible` Tuberculosis; page 102 follows up                                                                             | `Diagnose possible TB in back pain`                                                 |
| Q1 = No → Q2                                                  | Backache **and** No to cough, weight loss, night sweats, fever                                                           | `Check for back pain needing an x-ray`                                              |
| Q2 = Yes → doctor x-ray                                       | No diagnosis named on the page; not a rule                                                                               | (none)                                                                              |
| Q2 = No → Q3                                                  | Q2 trigger **and** No to every Q2 item **and** backache onset ≤ 6 weeks ago                                              | `Check for inflammatory back pain`                                                  |
| Q3 = No → Mechanical back pain likely                         | `probable` Mechanical low back pain, every Q1–Q3 item recorded as No                                                     | `Diagnose probable mechanical back pain`                                            |
| Q3 = Yes → Inflammatory back pain likely                      | Not modelled: no SNOMED concept for inflammatory back pain                                                               | (none; see remaining questions)                                                     |
| Q3 = Unsure                                                   | Management only                                                                                                          | (none)                                                                              |

## Notes

- Age criteria (> 50 years, < 40 years) cannot be expressed in the language; see remaining questions.
- "For > 6 weeks" is written as onset of backache at least 6 weeks ago; the No branch as onset
  within the last 6 weeks (`<=`), since only `>=`/`<=` are accepted in onset comparisons.
