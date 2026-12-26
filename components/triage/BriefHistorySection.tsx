// =============================================================================
// FILE: /components/triage/BriefHistorySection.tsx
// Brief history section - displays common conditions in a yes/no grid
// =============================================================================

import { AdditionalChronicConditionsMultiSelect } from '../../islands/triage/AdditionalChronicConditionsMultiSelect.tsx'
import { YesNoGrid } from '../../islands/form/inputs/yes_no.tsx'
import { MostRecentRecord } from '../../islands/MostRecentRecord.tsx'
import { AllergiesMultiSelect } from '../../islands/triage/AllergiesMultiSelect.tsx'
import { CommonConditionQuestion } from '../../islands/triage/CommonConditionQuestion.tsx'
import { MedicationsSelfReported } from '../../islands/triage/MedicationsSelfReported.tsx'
import { COMMON_CONDITIONS, CommonCondition } from '../../shared/brief_history.ts'
import type {
  ActiveBriefHistoryRecords,
  ActiveConditionRecord,
  Existence,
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

export function CommonConditionRow(
  { condition, most_recent_finding, sex, organization_id, earlier_active_records, findings_route }: {
    condition: CommonCondition
    most_recent_finding: Maybe<RenderedBriefHistoryRelativeToHealthWorker>
    sex: Sex
    organization_id: string
    earlier_active_records: ActiveConditionRecord[]
    findings_route: string | null
  },
) {
  const value: Existence | undefined = !most_recent_finding && condition.key === 'pregnancy' && sex === 'male' ? 'No' : most_recent_finding?.existence

  return (
    <CommonConditionQuestion
      name={`common_conditions.${condition.key}.existence`}
      required={condition.required}
      value={value}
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
  return (
    <div class='flex flex-col gap-3'>
      <YesNoGrid title='Chronic condition' id='brief-history' stack_on_mobile>
        {COMMON_CONDITIONS.map((condition) => (
          <CommonConditionRow
            key={condition.key}
            condition={condition}
            sex={sex}
            organization_id={organization_id}
            most_recent_finding={most_recent_findings[condition.key]}
            earlier_active_records={resolving?.active_records[condition.key].filter((record) =>
              record.patient_encounter_id !== resolving.patient_encounter_id
            ) ?? []}
            findings_route={resolving?.findings_route ?? null}
          />
        ))}
      </YesNoGrid>
      <AdditionalChronicConditionsMultiSelect existing_conditions={additional_chronic_conditions} organization_id={organization_id} />
      <AllergiesMultiSelect
        existing_allergies={existing_allergies}
        organization_id={organization_id}
      />
      <MedicationsSelfReported
        existing_medications={existing_medications}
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
      />
    </div>
  )
}
