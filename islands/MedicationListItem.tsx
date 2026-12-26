import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react'
import { RecordPanel } from '../components/library/RecordPanel.tsx'
import { medicationFormIcon, MedicationIcon } from '../components/library/icons/medication_forms.tsx'
import { RenderedPatientMedication } from '../types.ts'

/*
  A medication in a list of them: the icon of its form, its name, then its strength and form and
  how it is taken on the lines below. Clicking it shows its record, as a record chip does.
*/
export function MedicationListItem(
  { medication, organization_id }: { medication: RenderedPatientMedication; organization_id: string },
) {
  const { in_full, lines } = medication
  const Icon = medicationFormIcon({ form: in_full.basic_dose_form, route: in_full.intended_site }) ?? MedicationIcon
  return (
    <Popover className='relative w-full' id={'medication-' + medication.id}>
      <PopoverButton className='flex w-full gap-2 items-start rounded-md px-1 py-0.5 text-left outline-none hover:bg-gray-100 focus-visible:bg-gray-100'>
        <Icon className='mt-0.5 size-4 shrink-0 text-gray-500' />
        <span className='flex flex-col text-sm leading-5'>
          <span className='medication-title font-semibold text-gray-900'>{lines.title}</span>
          {lines.detail && <span className='medication-detail text-gray-600'>{lines.detail}</span>}
          {lines.schedule && <span className='medication-schedule text-gray-600'>{lines.schedule}</span>}
        </span>
      </PopoverButton>
      <PopoverPanel anchor={{ to: 'bottom start', gap: 8, padding: 8 }} className='panel z-50 transition duration-100 ease-out'>
        <RecordPanel record={medication} organization_id={organization_id} />
      </PopoverPanel>
    </Popover>
  )
}
