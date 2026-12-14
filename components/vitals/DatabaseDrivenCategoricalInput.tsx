import { SelectWithOptions } from '../../islands/form/inputs/select_with_options.tsx'
import { Maybe, RenderedFindingRelativeToHealthWorker, VitalAssessmentFormInputDefition, VitalAssessmentPreset } from '../../types.ts'
import VitalsInputRow from './InputRow.tsx'

/*
  An assessment's options. With a preset, what this encounter already recorded is selected and shown,
  the option it answers taking the record's s-expression as its value, so that keeping it gives that
  record the score rather than recording the option afresh.
*/
export default function DatabaseDrivenCategoricalInput(
  { assessment, preset, most_recent_patient_finding, organization_id }: {
    assessment: VitalAssessmentFormInputDefition
    preset?: VitalAssessmentPreset
    most_recent_patient_finding: Maybe<RenderedFindingRelativeToHealthWorker>
    organization_id: string
  },
) {
  const name = `assessments.${assessment.vital}`

  return (
    <VitalsInputRow
      name={name}
      required={assessment.required}
      most_recent_patient_finding={preset?.record ?? most_recent_patient_finding}
      label={assessment.vital}
      organization_id={organization_id}
      input_width='w-60'
      input={
        <>
          <SelectWithOptions
            id={name}
            name={`${name}.s_expression`}
            label={null}
            required={assessment.required}
            value={preset?.s_expression}
            options={assessment.options.map((
              { label, s_expression },
            ) => ({
              label,
              value: s_expression === preset?.option_s_expression ? preset.s_expression : s_expression,
            }))}
            blank_option='Select...'
          />
        </>
      }
    />
  )
}
