import {
  RenderedFindingRelativeToHealthWorker,
  VitalAssessmentFormInputDefition,
  VitalAssessmentPreset,
  VitalMeasurementFormInputDefition,
} from '../../types.ts'
import VitalsMeasurementsInput from './VitalsMeasurementsInput.tsx'
import DatabaseDrivenCategoricalInput from './DatabaseDrivenCategoricalInput.tsx'
import { isAssessmentFor, VitalAssessment } from '../../shared/vitals.ts'
import { assert } from 'std/assert/assert.ts'
import { RenderedTaskToBeDone } from '../../types.ts'
import { MeasurementTask } from '../triage/tasks/Measurement.tsx'
import { uniqueIdentifier } from '../triage/tasks/uniqueIdentifier.ts'
import { HiddenInput } from '../library/HiddenInput.tsx'

export function VitalsMeasurementsForm({
  vital_measurements_for_this_encounter,
  triage_assessments,
  most_recent_patient_vitals,
  assessment_presets = {},
  measure_tasks,
  organization_id,
  id,
}: {
  // Measurements tasks ask for, recorded with the vitals and marking those tasks done
  measure_tasks?: { tasks: (RenderedTaskToBeDone & { atom: 'measurement' })[]; evaluation_ids: string[] }
  vital_measurements_for_this_encounter: VitalMeasurementFormInputDefition[]
  triage_assessments: VitalAssessmentFormInputDefition[]
  most_recent_patient_vitals: RenderedFindingRelativeToHealthWorker[]
  // What this encounter already answered for each assessment, which the page selects and shows
  assessment_presets?: Partial<Record<VitalAssessment, VitalAssessmentPreset>>
  organization_id: string
  id?: string
}) {
  assert(vital_measurements_for_this_encounter.length)

  return (
    <div className='grid grid-cols-1 gap-8 xl:grid-cols-2' id={id}>
      {!!triage_assessments.length && (
        <div className='flex flex-col gap-4'>
          <h2 className='text-lg font-semibold text-gray-900'>
            Assessments
          </h2>
          {triage_assessments.map((assessment) => (
            <DatabaseDrivenCategoricalInput
              key={assessment.evaluation_snomed_concept_id}
              assessment={assessment}
              preset={assessment_presets[assessment.vital]}
              most_recent_patient_finding={most_recent_patient_vitals.find(
                (patient_vital) =>
                  isAssessmentFor(
                    patient_vital,
                    assessment.evaluation_snomed_concept_id,
                  ),
              )}
              organization_id={organization_id}
            />
          ))}
        </div>
      )}

      <div className='flex flex-col gap-4'>
        <h2 className='text-lg font-semibold text-gray-900'>
          Measurements
        </h2>
        {vital_measurements_for_this_encounter.map((vital) => (
          <VitalsMeasurementsInput
            key={vital.vital}
            vital={vital}
            most_recent_patient_finding={most_recent_patient_vitals.find(
              (patient_vital) =>
                patient_vital.specific_snomed_concept_id ===
                  vital.snomed_concept_id,
            )}
            organization_id={organization_id}
          />
        ))}
        {!!measure_tasks?.tasks.length && (
          <>
            <h2 className='text-lg font-semibold text-gray-900 pt-4'>
              Additional measurements
            </h2>
            {measure_tasks.tasks.map((task) => (
              <MeasurementTask
                key={uniqueIdentifier(task)}
                task={task}
                field_name='task_measurements'
                organization_id={organization_id}
              />
            ))}
            <HiddenInput name='task_evaluation_ids' value={measure_tasks.evaluation_ids} />
          </>
        )}
      </div>
    </div>
  )
}
