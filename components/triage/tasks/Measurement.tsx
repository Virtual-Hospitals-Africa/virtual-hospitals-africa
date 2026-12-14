import { RenderedTaskToBeDone } from '../../../types.ts'
import { HiddenInput } from '../../library/HiddenInput.tsx'
import VitalsInputRow from '../../vitals/InputRow.tsx'
import MeasurementInput from '../../vitals/MeasurementInput.tsx'
import { uniqueIdentifier } from './uniqueIdentifier.ts'

export function MeasurementTask({ organization_id, task, field_name = 'measurements' }: {
  organization_id: string
  task: RenderedTaskToBeDone & { atom: 'measurement' }
  // The form field the measurements are posted under: the vitals page posts its own measurements as `measurements`
  field_name?: string
}) {
  const name = `${field_name}.${uniqueIdentifier(task)}`
  return (
    <>
      <VitalsInputRow
        required
        name={name}
        most_recent_patient_finding={task.existing_record}
        label={task.snomed_concept.name}
        organization_id={organization_id}
        input_width='w-32'
        input={
          <MeasurementInput
            required
            units={task.units}
            name={name}
            value={task.existing_record?.value.value}
            label=''
          />
        }
      />
      <HiddenInput
        name={`${name}.s_expression`}
        value={task.s_expression}
      />
      <HiddenInput
        name={`${name}.existing_record.id`}
        value={task.existing_record?.id}
      />
      <HiddenInput
        name={`${name}.existing_record.value`}
        value={task.existing_record?.value.value}
      />
    </>
  )
}
