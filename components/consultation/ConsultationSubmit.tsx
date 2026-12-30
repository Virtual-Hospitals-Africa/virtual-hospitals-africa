import type { ButtonVariant } from '../library/Button.tsx'
import { StepButton } from '../library/StepButton.tsx'

// Submits the step, where the workflow's own Next button is replaced
export function ConsultationSubmit({ variant, children = 'Next →' }: { variant?: ButtonVariant; children?: string }) {
  return <StepButton id='consultation-submit' type='submit' variant={variant}>{children}</StepButton>
}
