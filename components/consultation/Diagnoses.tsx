import { LocalTime } from '../../islands/LocalTime.tsx'
import { certaintyOf } from '../../shared/diagnosis.ts'
import { FindingRecord } from '../../shared/routine_findings.ts'
import { RenderedDiagnosisWithHistory, RenderedEvaluationRelativeToHealthWorker } from '../../types.ts'
import { exists } from '../../util/exists.ts'
import { employeeDisplay } from '../../util/healthWorkerDisplay.ts'
import last from '../../util/last.ts'
import { recordChipClassName } from '../drawer-v4/recordChipClassName.ts'
import { EmptyState } from '../library/EmptyState.tsx'
import { RecordPanel } from '../library/RecordPanel.tsx'
import { CertaintyPill } from './CertaintyPill.tsx'
import { RecordRow, RecordRows } from './RecordRow.tsx'

function madeBy({ provider }: RenderedEvaluationRelativeToHealthWorker, { me }: { me: 'you' | 'You' }) {
  if (!provider) return me === 'You' ? 'System' : 'the system'
  return provider.is_me ? me : employeeDisplay(provider).display
}

function DiagnosisMeta({ current, history }: RenderedDiagnosisWithHistory) {
  if (history.length === 1 && !current.provider) return <>From the system</>
  return (
    <>
      {history.length === 1 ? 'Added' : 'Changed'} by {madeBy(current, { me: 'you' })} · <LocalTime timestamp={current.created_at} expected_time_range='any' />
    </>
  )
}

export function diagnosisName({ current }: RenderedDiagnosisWithHistory) {
  return current.specific_snomed_concept_name
}

export function evidenceSummary({ evidence }: RenderedDiagnosisWithHistory) {
  return evidence.map(({ displays }) => displays.full).join(', ')
}

export function DiagnosisCertaintyChange({ certainty, previous_certainty }: RenderedDiagnosisWithHistory) {
  return (
    <>
      {previous_certainty && (
        <>
          <CertaintyPill certainty={previous_certainty} superseded />
          <span className='text-sm text-gray-600'>→</span>
        </>
      )}
      <CertaintyPill certainty={certainty} />
    </>
  )
}

export function DiagnosisList({ diagnoses, diagnoses_route }: { diagnoses: RenderedDiagnosisWithHistory[]; diagnoses_route: string }) {
  if (!diagnoses.length) return <EmptyState header='No diagnoses yet' explanation='' />
  return (
    <RecordRows>
      {diagnoses.map((diagnosis) => (
        <RecordRow
          key={diagnosis.current.specific_snomed_concept_id}
          href={`${diagnoses_route}/${diagnosis.current.id}`}
          title={diagnosisName(diagnosis)}
          subtitle={evidenceSummary(diagnosis)}
          meta={<DiagnosisMeta {...diagnosis} />}
        >
          <DiagnosisCertaintyChange {...diagnosis} />
        </RecordRow>
      ))}
    </RecordRows>
  )
}

// The certainties the concept was diagnosed at over time, without repeating one that only had its evidence changed
function certaintyChanges({ history }: RenderedDiagnosisWithHistory) {
  return history.toReversed().filter((diagnosis, index, oldest_first) => {
    const before = oldest_first.at(index - 1)
    return index === 0 || !before || certaintyOf(before) !== certaintyOf(diagnosis)
  })
}

export function DiagnosisDetails({ diagnosis, findings, organization_id, findings_route }: {
  diagnosis: RenderedDiagnosisWithHistory
  // The findings of this encounter, which are shown as they are elsewhere where they are evidence
  findings: FindingRecord[]
  organization_id: string
  findings_route: string
}) {
  const changes = certaintyChanges(diagnosis)
  const latest_change = last(changes)
  return (
    <RecordPanel
      record={exists(last(diagnosis.history))}
      organization_id={organization_id}
      title={diagnosisName(diagnosis)}
      in_page
    >
      <hr className='border-gray-200' />
      <p className='text-xs text-gray-400'>Certainty</p>
      <ul id='diagnosis-certainty' className='flex flex-col gap-2'>
        {changes.map((change) => (
          <li key={change.id} className='flex items-center gap-2'>
            <CertaintyPill certainty={certaintyOf(change)} superseded={change !== latest_change} />
            <span className='text-xs text-gray-600'>
              {madeBy(change, { me: 'You' })} · <LocalTime timestamp={change.created_at} expected_time_range='any' />
            </span>
          </li>
        ))}
      </ul>
      {!!diagnosis.evidence.length && (
        <>
          <p className='text-xs text-gray-400'>Evidence</p>
          <div id='diagnosis-evidence' className='flex flex-wrap gap-1.5'>
            {diagnosis.evidence.map((evidence) => {
              const finding = findings.find(({ id }) => id === evidence.id)
              return finding
                ? (
                  <a key={evidence.id} href={`${findings_route}/${finding.id}`} className={recordChipClassName(finding)}>
                    {finding.displays.full}
                  </a>
                )
                : (
                  <span key={evidence.id} className='rounded-[60px] bg-gray-100 px-4 py-0.5 text-sm text-gray-600'>
                    {evidence.displays.full}
                  </span>
                )
            })}
          </div>
        </>
      )}
    </RecordPanel>
  )
}
