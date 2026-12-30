import { useSignal } from '@preact/signals'
import { StepButton } from '../../components/consultation/StepButton.tsx'
import { RemoveConfirmModal } from '../ConfirmModal.tsx'
import { useSave } from './useSave.ts'

// Removes a finding that is not the health worker's to edit, from the page about it
export default function RemoveFinding({ removing, recorded_by, remove_route, findings_route }: {
  removing: string
  recorded_by?: string
  remove_route: string
  findings_route: string
}) {
  const confirming = useSignal(false)
  const save = useSave({
    then_visit: findings_route,
    onFailure() {
      confirming.value = false
    },
  })
  return (
    <>
      <StepButton id='remove-finding' type='button' variant='semidestructive' onClick={() => confirming.value = true}>Remove</StepButton>
      <RemoveConfirmModal
        open={confirming.value}
        removing={removing}
        recorded_by={recorded_by}
        onConfirm={() => save(remove_route, {})}
        onCancel={() => confirming.value = false}
      />
    </>
  )
}
