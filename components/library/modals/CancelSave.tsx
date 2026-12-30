import { useSignal } from '@preact/signals'
import { RemoveConfirmModal } from '../../../islands/ConfirmModal.tsx'
import { Button } from '../Button.tsx'
import { PaperAirplaneIcon, PencilIcon } from '../icons/heroicons/outline.tsx'

type CancelSaveProps =
  & { save_id: string }
  & ({
    // Entering something new
    onCancel(): void
    save_text?: string
    onRemove?: never
    removing?: never
  } | {
    // Editing something saved before, which the modal's X leaves as it was
    onCancel?: never
    save_text?: never
    // Called once confirmed
    onRemove(): void
    // What is removed, as the confirmation names it
    removing: string
  })

function RemoveButton({ removing, onRemove }: { removing: string; onRemove(): void }) {
  const confirming = useSignal(false)
  return (
    <>
      <Button id='modal-remove' variant='semidestructive' className='flex-1' type='button' onClick={() => confirming.value = true}>Remove</Button>
      <RemoveConfirmModal
        open={confirming.value}
        removing={removing}
        onConfirm={() => {
          confirming.value = false
          onRemove()
        }}
        onCancel={() => confirming.value = false}
      />
    </>
  )
}

// The footer of every modal that saves what is entered in it
export function CancelSave({ save_id, save_text = 'Save', onCancel, onRemove, removing }: CancelSaveProps) {
  if (onRemove) {
    return (
      <>
        <RemoveButton removing={removing} onRemove={onRemove} />
        <Button id={save_id} className='flex-1' type='submit' left_icon={<PencilIcon className='h-4 w-4' />}>Edit</Button>
      </>
    )
  }
  return (
    <>
      <Button variant='tertiary' className='flex-1' type='button' onClick={onCancel}>Cancel</Button>
      <Button id={save_id} className='flex-1' type='submit' left_icon={<PaperAirplaneIcon className='h-4 w-4' />}>{save_text}</Button>
    </>
  )
}
