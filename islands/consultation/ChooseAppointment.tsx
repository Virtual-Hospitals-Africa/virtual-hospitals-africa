import { useSignal } from '@preact/signals'
import { useRef } from 'preact/hooks'
import { StepButton } from '../../components/consultation/StepButton.tsx'
import { Sheet, SheetOption } from './Sheet.tsx'

// Completes the page's form by asking whether to book an appointment
export default function ChooseAppointment() {
  const open = useSignal(false)
  const input = useRef<HTMLInputElement>(null)

  function submitWith(appointment: 'book' | 'without') {
    if (!input.current?.form) return
    input.current.value = appointment
    open.value = false
    input.current.form.requestSubmit()
  }

  return (
    <>
      <input ref={input} type='hidden' name='appointment' />
      <StepButton
        id='choose-appointment'
        type='submit'
        onClick={(event) => {
          event.preventDefault()
          if (input.current?.form?.reportValidity()) open.value = true
        }}
      >
        Next →
      </StepButton>
      <Sheet open={open.value} title='Appointment' onClose={() => open.value = false}>
        <SheetOption id='appointment-book' title='Book an appointment' onSelect={() => submitWith('book')} />
        <SheetOption id='appointment-without' title='Send without an appointment' onSelect={() => submitWith('without')} />
      </Sheet>
    </>
  )
}
