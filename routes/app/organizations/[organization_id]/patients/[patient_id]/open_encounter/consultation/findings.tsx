import { FindingGroups } from '../../../../../../../../components/consultation/FindingGroups.tsx'
import { StepHeading } from '../../../../../../../../components/consultation/StepHeading.tsx'
import { brief_history } from '../../../../../../../../db/models/brief_history.ts'
import { consultation_findings } from '../../../../../../../../db/models/consultation_findings.ts'
import { snomed_warning_signs } from '../../../../../../../../db/models/snomed_warning_signs.ts'
import AddFinding, { FindingBeingEdited } from '../../../../../../../../islands/consultation/AddFinding.tsx'
import { COMMON_CONDITIONS } from '../../../../../../../../shared/brief_history.ts'
import { CONSULTATION_MEASUREMENTS } from '../../../../../../../../shared/consultation/measurements.ts'
import { asNormalFormSExpression } from '../../../../../../../../shared/patient_records.ts'
import { vitalMeasurementFromSnomedConceptId } from '../../../../../../../../shared/vitals.ts'
import { OpenEncounterWorkflowGetContext, OpenEncounterWorkflowPostContext, RenderedFindingRelativeToHealthWorker } from '../../../../../../../../types.ts'
import { assertOr404 } from '../../../../../../../../util/assertOr.ts'
import { exists } from '../../../../../../../../util/exists.ts'
import { promiseProps } from '../../../../../../../../util/promiseProps.ts'
import { completeAndProceedToNextStep, OpenEncounterWorkflowPage } from '../_middleware.tsx'

export const handler = {
  // deno-lint-ignore require-await
  async POST(ctx: OpenEncounterWorkflowPostContext) {
    const completing_step = completeAndProceedToNextStep(ctx)
    return completing_step
  },
}

async function isPregnant({ state: { trx, patient_id, encounter, health_worker_id } }: OpenEncounterWorkflowGetContext) {
  const { pregnancy } = await brief_history.renderedMostRecentRecords(trx, {
    patient_id,
    encounter,
    health_worker_id,
    conditions: COMMON_CONDITIONS.filter((condition) => condition.key === 'pregnancy'),
  })
  return pregnancy?.existence === 'Yes'
}

function measuredValue(finding: RenderedFindingRelativeToHealthWorker | null) {
  return finding?.value?.type === 'measurement' ? String(finding.value.value) : undefined
}

async function findingBeingEdited(
  { url, state: { trx, encounter, health_worker_id, patient_age_determination } }: OpenEncounterWorkflowGetContext,
  { pregnancy }: { pregnancy: boolean },
): Promise<FindingBeingEdited | null> {
  const record_id = url.searchParams.get('edit')
  if (!record_id) return null
  const { finding, diastolic } = await consultation_findings.getEditable(trx, { encounter, health_worker_id, record_id })

  if (finding.value?.type === 'measurement') {
    const vital = diastolic ? 'blood_pressure' : vitalMeasurementFromSnomedConceptId(finding.specific_snomed_concept_id)
    const measurement = exists(CONSULTATION_MEASUREMENTS.find((measurement) => measurement.vital === vital))
    return {
      type: 'measurement',
      record_id,
      vital: measurement.vital,
      name: measurement.name,
      ...(diastolic ? { systolic: measuredValue(finding), diastolic: measuredValue(diastolic) } : { value: measuredValue(finding) }),
    }
  }

  const sign = await snomed_warning_signs.findFirstOptional(trx, {
    snomed_concept_id: finding.specific_snomed_concept_id,
    age_determination: exists(patient_age_determination),
    pregnancy,
  })
  assertOr404(sign, `${finding.specific_snomed_concept_name} can not be edited`)
  return {
    type: 'finding',
    record_id,
    sign,
    entered: {
      s_expression: asNormalFormSExpression({ ...finding, value: null }),
      display: finding.displays.full,
      priority: finding.priority,
    },
  }
}

export default OpenEncounterWorkflowPage(
  async function FindingsPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    const { trx, encounter, health_worker_id, open_encounter_pathname, patient_age_determination, this_visit_findings } = ctx.state
    const { pregnancy, negatives } = await promiseProps({
      pregnancy: isPregnant(ctx),
      negatives: consultation_findings.negatives(trx, { encounter, health_worker_id }),
    })
    const editing = await findingBeingEdited(ctx, { pregnancy })
    const search_params = new URLSearchParams({
      age_determination: exists(patient_age_determination),
      pregnancy: String(pregnancy),
    })
    const findings_route = `${open_encounter_pathname}/consultation/findings`

    return (
      <div className='flex flex-col gap-3'>
        <StepHeading title='Findings'>
          <AddFinding
            search_route={`/app/snomed/consultation-findings?${search_params}`}
            findings_route={findings_route}
            clinical_finding_route={`${open_encounter_pathname}/clinical_finding`}
            measurement_route={`${findings_route}/measurement`}
            editing={editing}
          />
        </StepHeading>
        <FindingGroups this_visit_findings={this_visit_findings} negatives={negatives} findings_route={findings_route} />
      </div>
    )
  },
)
