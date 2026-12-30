import type { ConsultationMedication } from '../../shared/consultation/prescriptions.ts'
import { longDate } from '../../shared/consultation/dates.ts'
import compact from '../../util/compact.ts'
import Badge from '../library/Badge.tsx'
import { EmptyState } from '../library/EmptyState.tsx'
import { RecordPanel } from '../library/RecordPanel.tsx'
import { DetailLines, DetailsPanel } from '../library/DetailsPanel.tsx'
import { RecordRow, RecordRows } from '../library/RecordRow.tsx'

export function medicationSummary({ stopped_at, schedule, self_reported }: ConsultationMedication) {
  return compact([stopped_at ? 'Stopped today' : schedule, self_reported ? 'Self-reported' : 'Prescribed today']).join(' · ')
}

export function MedicationList({ medications, prescriptions_route }: { medications: ConsultationMedication[]; prescriptions_route: string }) {
  if (!medications.length) return <EmptyState header='No prescriptions yet' />
  return (
    <RecordRows>
      {medications.map((medication) => (
        <RecordRow
          key={medication.id}
          href={`${prescriptions_route}/${medication.id}`}
          title={medication.title}
          subtitle={medicationSummary(medication)}
          aside={medication.stopped_at && <Badge content='Stopped' />}
        />
      ))}
    </RecordRows>
  )
}

export function MedicationDetails({ medication, organization_id }: { medication: ConsultationMedication; organization_id: string }) {
  const { title, schedule, taken_for, notes, started, prescribed, self_reported } = medication
  const lines = [
    { label: 'Schedule', value: schedule },
    { label: 'Taken for', value: taken_for },
    { label: 'Started', value: started && longDate(started) },
    { label: 'Notes', value: notes },
  ]
  if (self_reported) {
    return (
      <RecordPanel record={self_reported} organization_id={organization_id} title={title} in_page>
        <DetailLines lines={[...lines, { label: 'Source', value: 'Self-reported by the patient' }]} />
      </RecordPanel>
    )
  }
  if (!prescribed) return null
  return (
    <DetailsPanel title={title} done='Prescribed' during='Prescriptions' {...prescribed} in_page>
      <DetailLines lines={lines} />
    </DetailsPanel>
  )
}
