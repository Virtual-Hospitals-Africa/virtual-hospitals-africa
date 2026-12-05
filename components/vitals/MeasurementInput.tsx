import { Maybe, VitalMeasurementFormInputDefition } from '../../types.ts'
import { HiddenInput } from '../../components/library/HiddenInput.tsx'
import { TextInput } from '../../islands/form/inputs/text.tsx'

type MeasurementInputProps = Omit<VitalMeasurementFormInputDefition, 'vital' | 'snomed_concept_id'> & {
  name: string
  s_expression?: string
  label?: Maybe<string>
  value?: Maybe<string>
}

const INTEGER_ONLY_UNITS = new Set(['bpm', 'mmHg', '%'])

export default function MeasurementInput(
  { name, label, units, value, s_expression, required }: MeasurementInputProps,
) {
  return (
    <>
      <TextInput
        inputmode={INTEGER_ONLY_UNITS.has(units) ? 'numeric' : 'decimal'}
        required={required}
        id={name}
        name={`${name}.value`}
        label={label}
        value={value}
        className='justify-end'
        min={0}
        suffix={units}
      />
      <HiddenInput
        name={`${name}.units`}
        value={units}
      />
      <HiddenInput
        name={`${name}.s_expression`}
        value={s_expression}
      />
    </>
  )
}
