import { DiagnosisDetails } from '../../../../../../../../../components/consultation/Diagnoses.tsx'
import { BackLink } from '../../../../../../../../../components/consultation/StepHeading.tsx'
import { StepButton } from '../../../../../../../../../components/consultation/StepButton.tsx'
import { diagnoses } from '../../../../../../../../../db/models/diagnoses.ts'
import { OpenEncounterWorkflowGetContext } from '../../../../../../../../../types.ts'
import { assertOr404 } from '../../../../../../../../../util/assertOr.ts'
import { getRequiredUUIDParam } from '../../../../../../../../../util/getParam.ts'
import { OpenEncounterWorkflowPage } from '../../_middleware.tsx'

export default OpenEncounterWorkflowPage(
  async function DiagnosisPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    const { trx, encounter, health_worker_id, organization_id, open_encounter_pathname, this_visit_findings } = ctx.state
    const record_id = getRequiredUUIDParam(ctx, 'record_id')
    const diagnosis = await diagnoses.getWithHistory(trx, { encounter, health_worker_id })
      .then((diagnoses) => diagnoses.find(({ history }) => history.some(({ id }) => id === record_id)))
    assertOr404(diagnosis, `No diagnosis ${record_id} was made during this encounter`)
    const diagnoses_route = `${open_encounter_pathname}/consultation/diagnoses`

    return {
      buttons: <StepButton id='edit-diagnosis' href={`${diagnoses_route}?edit=${diagnosis.current.id}`}>Edit</StepButton>,
      children: (
        <div className='flex flex-col gap-3'>
          <BackLink href={diagnoses_route}>Diagnoses</BackLink>
          <DiagnosisDetails
            diagnosis={diagnosis}
            findings={this_visit_findings.flatMap(({ steps }) => steps.flatMap(({ records }) => records))}
            organization_id={organization_id}
            findings_route={`${open_encounter_pathname}/consultation/findings`}
          />
        </div>
      ),
    }
  },
)
