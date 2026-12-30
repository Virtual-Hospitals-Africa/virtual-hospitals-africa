import { BackLink } from '../../../../../../../../../components/consultation/StepHeading.tsx'
import { StepButton } from '../../../../../../../../../components/consultation/StepButton.tsx'
import { RecordPanel } from '../../../../../../../../../components/library/RecordPanel.tsx'
import { canEditDuringConsultation, canRemoveDuringConsultation, consultation_findings } from '../../../../../../../../../db/models/consultation_findings.ts'
import RemoveFinding from '../../../../../../../../../islands/consultation/RemoveFinding.tsx'
import { OpenEncounterWorkflowGetContext } from '../../../../../../../../../types.ts'
import { getRequiredUUIDParam } from '../../../../../../../../../util/getParam.ts'
import { employeeDisplay } from '../../../../../../../../../util/healthWorkerDisplay.ts'
import { OpenEncounterWorkflowPage } from '../../_middleware.tsx'

export default OpenEncounterWorkflowPage(
  async function FindingPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    const { trx, encounter, health_worker_id, organization_id, open_encounter_pathname, this_visit_findings } = ctx.state
    const record_id = getRequiredUUIDParam(ctx, 'record_id')
    const finding = await consultation_findings.get(trx, { encounter, health_worker_id, record_id })

    // As the findings page shows it, a blood pressure being the two halves of one
    const shown = this_visit_findings.flatMap(({ steps }) => steps.flatMap(({ records }) => records)).find(({ id }) => id === record_id)
    const findings_route = `${open_encounter_pathname}/consultation/findings`

    function buttons() {
      // Removed from there too
      if (canEditDuringConsultation(finding, encounter)) {
        return <StepButton id='edit-finding' href={`${findings_route}?edit=${record_id}`}>Edit</StepButton>
      }
      if (!canRemoveDuringConsultation(finding, encounter)) return null
      return (
        <RemoveFinding
          removing={(shown ?? finding).displays.full}
          recorded_by={finding.provider.is_me ? undefined : employeeDisplay(finding.provider).display}
          remove_route={`${findings_route}/${record_id}/remove`}
          findings_route={findings_route}
        />
      )
    }

    return {
      buttons: buttons(),
      children: (
        <div className='flex flex-col gap-3'>
          <BackLink href={findings_route}>Findings</BackLink>
          <RecordPanel record={shown ?? finding} organization_id={organization_id} in_page />
        </div>
      ),
    }
  },
)
