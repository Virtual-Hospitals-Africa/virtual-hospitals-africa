import { Button } from '../library/Button.tsx'
import { PaperAirplaneIcon } from '../library/icons/heroicons/outline.tsx'

// The footer of a form in a modal
export function CancelSave({ save_id, save_text = 'Save', onCancel }: { save_id: string; save_text?: string; onCancel(): void }) {
  return (
    <>
      <Button variant='tertiary' className='flex-1' type='button' onClick={onCancel}>Cancel</Button>
      <Button id={save_id} className='flex-1' type='submit' left_icon={<PaperAirplaneIcon className='h-4 w-4' />}>{save_text}</Button>
    </>
  )
}
