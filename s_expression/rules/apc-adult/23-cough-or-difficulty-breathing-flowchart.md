# Page 23 – Cough or difficulty breathing: flowchart

Source: `inputs/2026/p23.png` (APC 2026, page 23). The red box is the urgent screen; the panel below
it ("Approach to the patient with cough or difficulty breathing not needing urgent attention") is a
two-branch algorithm on duration/recurrence.

```mermaid
flowchart TD
    START["Cough or difficulty breathing"] --> RB{"Red box: any of the urgent signs?"}
    RB -- Yes --> URG["Give urgent attention; manage and refer urgently<br/>(heart failure likely / tension pneumothorax likely sub-pictures)"]
    RB -- No --> APPROACH["Test for HIV, TB NAAT, smoking advice.<br/>Ask about duration and recurrence"]
    APPROACH --> SHORT["Cough &lt; 2 weeks <i>and</i> not recurrent"]
    APPROACH --> LONG["Cough/difficulty breathing ≥ 2 weeks or recurrent episodes"]
    SHORT --> AUSC{"Crackles or bronchial breathing on auscultation?"}
    AUSC -- No --> VIRAL["Acute viral infection likely"]
    VIRAL --> BRONCH["If recent cold and now tight/sore chest or coughing sputum:<br/>acute bronchitis likely"]
    AUSC -- Yes --> PNEU["Pneumonia likely"]
    PNEU --> RISK{"Any of: HIV, &gt; 65 years, lung/heart/liver/kidney disease,<br/>diabetes or alcohol misuse?"}
    RISK -- Yes --> AMOXCLAV["amoxicillin/clavulanic acid"]
    RISK -- No --> AMOX["amoxicillin"]
    LONG --> NOSE["Itchy/blocked nose or frequent throat clearing:<br/>consider underlying nose problems → 51"]
    LONG --> ASTHMA["Also consider asthma and COPD → 138, and other cause:"]
    ASTHMA --> PJP["HIV with CD4 &lt; 200 and dry cough, shortness of breath:<br/>PJP likely"]
    ASTHMA --> OSA["Persistent snoring or poor sleep:<br/>obstructive sleep apnoea likely"]
    ASTHMA --> PIC["Recent URTI, no difficulty breathing:<br/>post-infectious cough likely"]
    ASTHMA --> SMOK["Smoker or recently stopped"]
    SMOK --> LCA["If weight loss: consider lung cancer → 37"]
    SMOK --> COPD["Cough most days of 3 months for ≥ 2 years:<br/>COPD likely → 138"]
```

## Decision nodes → rules

| Node | Modelled as | Rule |
|---|---|---|
| Presenting complaint | `Cough` or `Difficulty breathing` (descendants include the recorded common symptom `Dyspnea`) | `due_to` of the open tasks |
| Red box, stand-alone signs | Cough or difficulty breathing: cyanosis, wheeze, tight chest, confused, agitated, reduced consciousness, shock, one swollen calf (8). Difficulty breathing only: breathless at rest, breathless while talking | `Check for urgent cough or difficulty breathing conditions`, `Check for urgent breathlessness signs`; `Urgent: cough or difficulty breathing with <bullet>` |
| Swelling and pain in one calf | One swollen calf opens the calf-pain question | `Check for calf pain with one swollen calf`; Urgent rule needs both |
| Coughing blood | `Hemoptysis` is the "Coughing blood" warning sign, already recorded | `Urgent: cough or difficulty breathing with hemoptysis` |
| Wheeze/tight chest → 22 | Asked here; page 22's `Urgent: wheeze/tight chest` gives the priority | page 22 |
| Heart failure gate | `Orthopnea` (breathless lying flat) → possible heart failure | `Diagnose possible heart failure from breathlessness lying flat` |
| Heart failure follow-up | `(diagnosis Heart failure possible)` → leg swelling; shared with pages 22 and 26 | `Check for heart failure` |
| Heart failure likely | Orthopnea **and** `Leg swelling symptom` | `Diagnose probable heart failure from breathlessness lying flat and leg swelling` → `Urgent: cough or difficulty breathing with heart failure` |
| Tension pneumothorax gate | Sudden-onset dyspnoea → possible tension pneumothorax (page 24 asks the same) | `Diagnose possible tension pneumothorax from sudden breathlessness` |
| Tension pneumothorax follow-up | `(diagnosis Tension pneumothorax possible)` → one-sided hyperresonance / decreased breath sounds / chest pain, deviated trachea; `rules_out_diagnosis` | `Check for tension pneumothorax` |
| Tension pneumothorax likely | Sudden-onset dyspnoea **and** a one-sided sign **and** displaced trachea **and** (BP < 90/60, or chest pain for page 24) | `Diagnose probable tension pneumothorax` → `Urgent: tension pneumothorax` |
| Rapid deep breathing → glucose | not modelled: glucose is a routine vital (no `measure` task); "If > 11.1 → 19" is a cross-reference | — |
| Ask about duration and recurrence | Duration from the complaint's onset; recurrent cough / difficulty breathing asked | `Ask about recurrence of cough or difficulty breathing` |
| Cough < 2 weeks and not recurrent | `(<= (onset Cough) (time_ago 2 weeks))` **and** `(no Cough + Recurrent)` opens crackles, bronchial breathing, recent cold, sputum | `Check for causes of cough under 2 weeks`; used inside the three short-cough rules |
| Crackles/bronchial breathing = No | `(no Respiratory crackles)` and `(no Bronchial breathing)` | `Diagnose probable acute viral infection (short cough, no crackles)` |
| Acute bronchitis likely | short-cough No-branch **and** common cold **and** (tight chest or chest pain or productive cough) | `Diagnose probable acute bronchitis (short cough, recent cold)` |
| Crackles/bronchial breathing = Yes | short-cough gate **and** (crackles or bronchial breathing) | `Diagnose probable pneumonia (short cough with crackles/bronchial breathing)` |
| Pneumonia risk question (antibiotic choice) | not modelled (management) | — |
| Cough/DB ≥ 2 weeks or recurrent | `or` of `(>= (onset Cough) (time_ago 2 weeks))`, `(>= (onset Difficulty breathing) (time_ago 2 weeks))`, recurrent cough, recurrent difficulty breathing; opens nose, sleep, recent URTI and smoking questions | `Check for causes of long or recurrent cough or difficulty breathing`; used inside every long-branch rule |
| PJP question | long gate **and** known HIV opens dry cough | `Check for PJP in HIV with long or recurrent cough` |
| Weight loss question | long gate **and** smoker/ex-smoker opens weight loss | `Check for weight loss in smoker with long or recurrent cough` |
| Consider nose problems | long gate **and** (itching of nose, nasal congestion, throat clearing) | `Diagnose possible nose disorder (chronic or recurrent cough)` |
| Consider asthma and COPD | long gate | `Diagnose possible asthma (chronic or recurrent cough/difficulty breathing)`, `Diagnose possible COPD (chronic or recurrent cough/difficulty breathing)` |
| PJP likely | long gate **and** known HIV **and** dry cough **and** dyspnoea (CD4 < 200 not representable) | `Diagnose probable PJP (chronic cough with HIV)` |
| OSA likely | long gate **and** (habitual snoring or poor sleep pattern) | `Diagnose probable obstructive sleep apnoea (chronic cough page)` |
| Post-infectious cough likely | long gate **and** upper respiratory infection **and** `(no Difficulty breathing)` | `Diagnose probable post-infectious cough` |
| Consider lung cancer | long gate **and** (smoker or ex-smoker) **and** weight decreased | `Diagnose possible lung cancer (smoker with chronic cough and weight loss)` |
| COPD likely | (smoker or ex-smoker) **and** `(>= (onset Cough) (time_ago 2 years))` | `Diagnose probable COPD (smoker with cough for 2 years or more)` |

## Notes

- "< 2 weeks" is written `<=` and "≥ 2 weeks" `>=`, because onset comparisons accept only `>=`/`<=`;
  a cough of exactly 2 weeks therefore satisfies both gates.
- "Recent" (recent cold, recent URTI) is not modelled as a time comparison.
- Treatment boxes (antibiotics, paracetamol, co-trimoxazole, review/refer) are management and are not modelled.
