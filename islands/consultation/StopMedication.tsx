import { DialogTitle } from '@headlessui/react'
import { useSignal } from '@preact/signals'
import { StepButton } from '../../components/consultation/StepButton.tsx'
import { Button } from '../../components/library/Button.tsx'
import { StandardModal } from '../StandardModal.tsx'
import { useSave } from './useSave.ts'

export default function StopMedication({ patient_medication_id, title, patient_first_name, stop_route, prescriptions_route }: {
  patient_medication_id: string
  title: string
  patient_first_name: string
  stop_route: string
  prescriptions_route: string
}) {
  const confirming = useSignal(false)
  const save = useSave({
    then_visit: prescriptions_route,
    onFailure() {
      confirming.value = false
    },
  })
  return (
    <>
      <StepButton id='stop-medication' type='button' variant='tertiary' onClick={() => confirming.value = true}>Stop</StepButton>
      <StandardModal open={confirming.value}>
        <div className='flex flex-col gap-4 p-6'>
          <DialogTitle className='text-base font-semibold leading-[22px] text-gray-800'>Stop {title}?</DialogTitle>
          <p className='text-sm leading-5 text-gray-600'>{patient_first_name} will be told to stop taking it.</p>
          <div className='flex gap-2'>
            <Button type='button' variant='tertiary' className='flex-1' onClick={() => confirming.value = false}>Cancel</Button>
            <Button
              id='confirm-stop-medication'
              type='button'
              variant='destructive'
              className='flex-1'
              onClick={() => save(stop_route, { patient_medication_id })}
            >
              Stop medication
            </Button>
          </div>
        </div>
      </StandardModal>
    </>
  )
}
