import { RenderedPatient } from '../../types.ts'

// What to call the patient mid-sentence, as in "Thandiwe goes to see them"
export function patientFirstName({ names }: Pick<RenderedPatient, 'names'>): string {
  return names?.preferred_name || names?.first_names || 'the patient'
}
