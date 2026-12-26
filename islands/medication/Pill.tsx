import { EnteredMedication, useOptions } from './shared.ts'
import { medicationFormIcon } from '../../components/library/icons/medication_forms.tsx'
import { medicationDisplay } from '../../shared/medications.ts'
import { withImplied } from '../../shared/medication_options.ts'
import compact from '../../util/compact.ts'

// "10mg cetirizine" with the icon of its form, or with its form named when there is no icon for it
export function MedicationPill({ medication: { taking, medicinal_product_name } }: { medication: EnteredMedication }) {
  const options = useOptions(medicinal_product_name, taking.medication.medication_id)
  const in_full = withImplied(taking.medication, options.value ?? [], medicinal_product_name)
  const display = medicationDisplay({ ...taking, medication: in_full })
  const FormIcon = medicationFormIcon({ form: in_full.form?.name ?? null, route: in_full.route?.name ?? null })

  return (
    <span className='flex items-center gap-1' title={display.full}>
      {FormIcon && <FormIcon className='h-4 w-4 shrink-0 text-indigo-700' />}
      {compact([display.strength, display.name, !FormIcon && display.form]).join(' ')}
    </span>
  )
}
