import { DiagnosisList, diagnosisName } from '../../../../../../../../components/consultation/Diagnoses.tsx'
import { StepHeading } from '../../../../../../../../components/consultation/StepHeading.tsx'
import { diagnoses } from '../../../../../../../../db/models/diagnoses.ts'
import AddDiagnosis, { DiagnosisToEnter } from '../../../../../../../../islands/consultation/AddDiagnosis.tsx'
import { evidenceOptions, ownDiagnoses } from '../../../../../../../../shared/consultation/diagnosis_form.ts'
import { patientFirstName } from '../../../../../../../../shared/consultation/patient_first_name.ts'
import { OpenEncounterWorkflowGetContext, OpenEncounterWorkflowPostContext, RenderedDiagnosisWithHistory } from '../../../../../../../../types.ts'
import { assertOr404 } from '../../../../../../../../util/assertOr.ts'
import { completeAndProceedToNextStep, OpenEncounterWorkflowPage } from '../_middleware.tsx'

export const handler = {
  // deno-lint-ignore require-await
  async POST(ctx: OpenEncounterWorkflowPostContext) {
    const completing_step = completeAndProceedToNextStep(ctx)
    return completing_step
  },
}

function asDiagnosisToEnter(diagnosis: RenderedDiagnosisWithHistory, diagnoses_route: string): DiagnosisToEnter {
  return {
    snomed_concept_id: diagnosis.current.specific_snomed_concept_id,
    name: diagnosisName(diagnosis),
    certainty: diagnosis.certainty,
    evidence_record_ids: diagnosis.evidence.map(({ id }) => id),
    remove_route: ownDiagnoses(diagnosis).length ? `${diagnoses_route}/${diagnosis.current.id}/remove` : undefined,
  }
}

function diagnosisBeingEdited(url: URL, diagnoses: RenderedDiagnosisWithHistory[], diagnoses_route: string) {
  const record_id = url.searchParams.get('edit')
  if (!record_id) return null
  const diagnosis = diagnoses.find(({ history }) => history.some(({ id }) => id === record_id))
  assertOr404(diagnosis, `No diagnosis ${record_id} was made during this encounter`)
  return asDiagnosisToEnter(diagnosis, diagnoses_route)
}

export default OpenEncounterWorkflowPage(
  async function DiagnosesPage(
    ctx: OpenEncounterWorkflowGetContext,
  ) {
    const { trx, encounter, health_worker_id, open_encounter_pathname, this_visit_findings, patient_history } = ctx.state
    const this_visit_diagnoses = await diagnoses.getWithHistory(trx, { encounter, health_worker_id })
    const diagnoses_route = `${open_encounter_pathname}/consultation/diagnoses`

    return (
      <div className='flex flex-col gap-3'>
        <StepHeading title='Diagnoses'>
          <AddDiagnosis
            search_route='/app/snomed/finding-like?category=disorder'
            diagnoses_route={diagnoses_route}
            save_route={`${diagnoses_route}/save`}
            patient_first_name={patientFirstName(encounter.patient)}
            evidence_options={evidenceOptions({ this_visit_findings, patient_history, diagnoses: this_visit_diagnoses })}
            diagnosed={this_visit_diagnoses.map((diagnosis) => asDiagnosisToEnter(diagnosis, diagnoses_route))}
            editing={diagnosisBeingEdited(ctx.url, this_visit_diagnoses, diagnoses_route)}
          />
        </StepHeading>
        <DiagnosisList diagnoses={this_visit_diagnoses} diagnoses_route={diagnoses_route} />
      </div>
    )
  },
)

// import { completeAndProceedToNextStep, OpenEncounterWorkflowPage } from '../_middleware.tsx'
// import { DiagnosesCollaboration, Diagnosis } from '../../../../../../../../types.ts'
// import FormSection from '../../../../../../../../components/library/FormSection.tsx'
// import DiagnosesForm from '../../../../../../../../islands/diagnoses/Form.tsx'
// import { diagnoses } from '../../../../../../../../db/models/diagnoses.ts'
// import { parseRequestAsserts } from '../../../../../../../../backend/parseForm.ts'
// import isObjectLike from '../../../../../../../../util/isObjectLike.ts'
// import { assertOr400 } from '../../../../../../../../util/assertOr.ts'
// import { getRequiredUUIDParam } from '../../../../../../../../util/getParam.ts'
// // import { patient_symptoms } from '../../../../../../../../db/models/patient_symptoms.ts'

// type DiagnosisData = {
//   diagnoses: Diagnosis[]
//   diagnoses_collaborations: DiagnosesCollaboration[]
// }

// function assertIsDiagnoses(
//   data: unknown,
// ): asserts data is DiagnosisData {
//   assertOr400(isObjectLike(data), 'Invalid form values')
//   if (data.diagnoses !== undefined) {
//     assertOr400(
//       Array.isArray(data.diagnoses),
//       'diagnoses must be an array',
//     )
//     for (const diagnosis of data.diagnoses) {
//       assertOr400(
//         typeof diagnosis.id === 'string',
//         'Each diagnosis must have an id of type string',
//       )
//     }
//   }
//   if (data.diagnoses_collaborations !== undefined) {
//     assertOr400(
//       Array.isArray(data.diagnoses_collaborations),
//       'diagnoses_collaborations must be an array',
//     )
//     for (const diagnoses_collaboration of data.diagnoses_collaborations) {
//       assertOr400(
//         typeof diagnoses_collaboration.id === 'string',
//         'Each diagnoses_collaboration must have an id of type string',
//       )
//     }
//   }
// }

// export const handler = {
//   async POST(ctx: OpenEncounterWorkflowPostContext) {
//     const req = ctx.req
//     const data = await parseRequestAsserts(
//       req,
//       assertIsDiagnoses,
//     )

//     const patient_diagnoses = (data.diagnoses || []).map((d) => ({
//       condition_id: d.id,
//       start_date: d.start_date,
//     }))

//     const diagnoses_collaborations = (data.diagnoses_collaborations || []).map(
//       (d) => ({
//         diagnosis_id: d.diagnosis_id,
//         is_approved: d.approval === 'agree',
//         disagree_reason: d.disagree_reason || null,
//       }),
//     )

//     const patient_id = getRequiredUUIDParam(ctx, 'patient_id')

//     await diagnoses.upsertForReview(
//       ctx.state.trx,
//       {
//         patient_encounter_id: ctx.state.encounter.patient_encounter_id,
//         patient_id,
//         employment_id: ctx.state.encounter_employee_presence.employee_id,
//         diagnoses: patient_diagnoses,
//         diagnoses_collaborations,
//       },
//     )

//     const completing_step = completeAndProceedToNextStep(ctx)
//     return completing_step
//   },
// }

// export default OpenEncounterWorkflowPage(
//   async function DiagnosisPage(
//     ctx,
//   ) {
//     const patient_diagnoses = await diagnoses.getFromReview(ctx.state.trx, {
//       patient_encounter_id: ctx.state.encounter.patient_encounter_id,
//       employment_id: ctx.state.encounter_employee_presence.employee_id,
//     })
//     // const symptoms = await patient_symptoms.getEncounter(ctx.state.trx, {
//     //   patient_encounter_id: ctx.state.encounter.patient_encounter_id,
//     //   patient_id: ctx.state.encounter.patient.id,
//     // })
//     // const symptom_start_dates = symptoms.map((s) => s.start_date)

//     // let earliest_start_date: string | undefined
//     // if (symptom_start_dates.length > 0) {
//     //   earliest_start_date = symptom_start_dates.reduce((earliest, current) => {
//     //     return current < earliest ? current : earliest
//     //   })
//     // }
//     const earliest_start_date = undefined

//     return (
//       <FormSection header='Diagnoses'>
//         <DiagnosesForm
//           diagnoses={patient_diagnoses}
//           earliestSymptomDate={earliest_start_date}
//         />
//       </FormSection>
//     )
//   },
// )
