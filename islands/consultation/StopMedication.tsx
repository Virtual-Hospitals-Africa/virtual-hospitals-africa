import { useSignal } from '@preact/signals'
import { StepButton } from '../../components/consultation/StepButton.tsx'
import { ConfirmModal } from '../ConfirmModal.tsx'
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
      <ConfirmModal
        open={confirming.value}
        title={`Stop ${title}?`}
        confirm_id='confirm-stop-medication'
        confirm_text='Stop medication'
        onConfirm={() => save(stop_route, { patient_medication_id })}
        onCancel={() => confirming.value = false}
      >
        {patient_first_name} will be told to stop taking it.
      </ConfirmModal>
    </>
  )
}
