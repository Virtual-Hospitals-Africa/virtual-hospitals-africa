// =============================================================================
// FILE: /components/triage/BriefHistorySection.tsx
// Brief history section - displays common conditions in a yes/no grid
// =============================================================================

import { type Signal, useSignal } from '@preact/signals'
import { AdditionalChronicConditionsMultiSelect, type SelectedCondition } from '../../islands/triage/AdditionalChronicConditionsMultiSelect.tsx'
import { YesNoGrid } from '../../islands/form/inputs/yes_no.tsx'
import { MostRecentRecord } from '../../islands/MostRecentRecord.tsx'
import { AllergiesMultiSelect } from '../../islands/triage/AllergiesMultiSelect.tsx'
import { CommonConditionQuestion } from '../../islands/triage/CommonConditionQuestion.tsx'
import { MedicationsSelfReported } from '../../islands/medication/SelfReported.tsx'
import { COMMON_CONDITIONS, CommonCondition } from '../../shared/brief_history.ts'
import type {
  ActiveBriefHistoryRecords,
  ActiveConditionRecord,
  CommonConditionAnswers,
  Maybe,
  MostRecentBriefHistoryFindings,
  RenderedBriefHistoryRelativeToHealthWorker,
  RenderedFindingRelativeToHealthWorker,
  RenderedPatientMedication,
  Sex,
} from '../../types.ts'

// Where a No resolving a condition from an earlier encounter is posted. Absent outside an encounter (the tutorial)
export type BriefHistoryResolving = {
  patient_encounter_id: string
  findings_route: string // .../open_encounter/findings, under which [finding_id]/resolved marks one resolved
  active_records: ActiveBriefHistoryRecords
}

function initialAnswers(most_recent_findings: MostRecentBriefHistoryFindings, sex: Sex): CommonConditionAnswers {
  const answers: CommonConditionAnswers = Object.fromEntries(
    COMMON_CONDITIONS.map(({ key }) => [key, most_recent_findings[key]?.existence]),
  )
  return sex === 'male' && !most_recent_findings.pregnancy ? { ...answers, pregnancy: 'No' } : answers
}

export function CommonConditionRow(
  { condition, answers, most_recent_finding, organization_id, earlier_active_records, findings_route }: {
    condition: CommonCondition
    answers: Signal<CommonConditionAnswers>
    most_recent_finding: Maybe<RenderedBriefHistoryRelativeToHealthWorker>
    organization_id: string
    earlier_active_records: ActiveConditionRecord[]
    findings_route: string | null
  },
) {
  return (
    <CommonConditionQuestion
      condition_key={condition.key}
      answers={answers}
      required={condition.required}
      label={condition.label}
      stack_on_mobile
      earlier_active_records={earlier_active_records}
      findings_route={findings_route}
      most_recent_finding={
        <MostRecentRecord
          record={most_recent_finding}
          organization_id={organization_id}
        />
      }
    />
  )
}

export function BriefHistorySection(
  { most_recent_findings, additional_chronic_conditions, existing_allergies, existing_medications, sex, organization_id, resolving }: {
    most_recent_findings: MostRecentBriefHistoryFindings
    additional_chronic_conditions: RenderedFindingRelativeToHealthWorker[]
    existing_allergies: RenderedFindingRelativeToHealthWorker[]
    existing_medications: RenderedPatientMedication[]
    sex: Sex
    organization_id: string
    resolving?: BriefHistoryResolving
  },
) {
  // Shared between the islands: what is answered and selected in some is what a medication can be taken for in another
  const common_condition_answers = useSignal(initialAnswers(most_recent_findings, sex))
  const selected_conditions = useSignal<SelectedCondition[]>([])

  return (
    <div class='flex flex-col gap-3'>
      <YesNoGrid title='Chronic condition' id='brief-history' stack_on_mobile>
        {COMMON_CONDITIONS.map((condition) => (
          <CommonConditionRow
            key={condition.key}
            condition={condition}
            answers={common_condition_answers}
            organization_id={organization_id}
            most_recent_finding={most_recent_findings[condition.key]}
            earlier_active_records={resolving?.active_records[condition.key].filter((record) =>
              record.patient_encounter_id !== resolving.patient_encounter_id
            ) ?? []}
            findings_route={resolving?.findings_route ?? null}
          />
        ))}
      </YesNoGrid>
      <AdditionalChronicConditionsMultiSelect
        selected={selected_conditions}
        existing_conditions={additional_chronic_conditions}
        organization_id={organization_id}
      />
      <AllergiesMultiSelect
        existing_allergies={existing_allergies}
        organization_id={organization_id}
      />
      <MedicationsSelfReported
        existing_medications={existing_medications}
        common_condition_answers={common_condition_answers}
        selected_conditions={selected_conditions}
        existing_conditions={additional_chronic_conditions.map((condition) => ({
          name: condition.specific_snomed_concept_name,
          category: condition.specific_snomed_concept_category,
          record_id: condition.id,
        }))}
        common_condition_record_ids={Object.fromEntries(
          COMMON_CONDITIONS.flatMap(({ key }) => {
            const finding = most_recent_findings[key]
            return finding?.existence === 'Yes' ? [[key, finding.id]] : []
          }),
        )}
        organization_id={organization_id}
        patient_encounter_id={resolving?.patient_encounter_id ?? null}
      />
    </div>
  )
}
