import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react'
import { MedicationRow } from '../components/library/MedicationRow.tsx'
import { RecordPanelInContext } from '../components/messaging/MessagingRecordPanel.tsx'
import { RenderedPatientMedication } from '../types.ts'

// A medication on record, in a list of them. Clicking it shows its record, as a record chip does.
export function MedicationListItem(
  { medication, organization_id }: { medication: RenderedPatientMedication; organization_id: string },
) {
  return (
    <Popover className='relative w-full' id={'medication-' + medication.id}>
      <PopoverButton className='flex w-full rounded-md px-1 py-0.5 outline-none hover:bg-gray-100 focus-visible:bg-gray-100'>
        <MedicationRow in_full={medication.in_full} lines={medication.lines} />
      </PopoverButton>
      <PopoverPanel anchor={{ to: 'bottom start', gap: 8, padding: 8 }} className='panel z-50 transition duration-100 ease-out'>
        <RecordPanelInContext record={medication} organization_id={organization_id} />
      </PopoverPanel>
    </Popover>
  )
}
