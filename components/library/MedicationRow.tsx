import { medicationFormIcon, MedicationIcon } from './icons/medication_forms.tsx'
import type { MedicationInFull, MedicationLines } from '../../shared/medications.ts'

/*
  How a medication is shown, wherever one is: the icon of its form, its name, then its strength and
  form and how it is taken on the lines below. Everything shown is given, see medicationInFull and
  medicationLines.
*/
export function MedicationRow({ in_full, lines }: { in_full: MedicationInFull; lines: MedicationLines }) {
  const Icon = medicationFormIcon({ form: in_full.basic_dose_form, route: in_full.intended_site }) ?? MedicationIcon
  return (
    <span className='flex min-w-0 gap-2 items-start text-left'>
      <Icon className='mt-0.5 size-4 shrink-0 text-gray-500' />
      <span className='flex min-w-0 flex-col text-sm leading-5'>
        <span className='medication-title font-semibold text-gray-900'>{lines.title}</span>
        {lines.detail && <span className='medication-detail text-gray-600'>{lines.detail}</span>}
        {lines.schedule.map((line, index) => <span key={index} className='medication-schedule text-gray-600'>{line}</span>)}
      </span>
    </span>
  )
}
