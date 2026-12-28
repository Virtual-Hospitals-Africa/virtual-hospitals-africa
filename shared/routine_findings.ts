import { RenderedFindingRelativeToHealthWorker, RenderedSidebarWorkflowStep } from '../types.ts'

export type FindingRecord = RenderedSidebarWorkflowStep['records'][number]

function isFinding(record: FindingRecord): record is RenderedFindingRelativeToHealthWorker {
  return record.type === 'finding'
}

function isRoutine(record: FindingRecord): boolean {
  if (!isFinding(record)) return false
  const is_measurement = record.value?.type === 'measurement'
  if (is_measurement) return record.score === null || record.score === 0
  return record.score === 0
}

export function divideRoutineFindings(records: FindingRecord[]) {
  const routine_measurements: FindingRecord[] = []
  const routine_assessments: FindingRecord[] = []
  const other_records: FindingRecord[] = []

  for (const record of records) {
    if (!isRoutine(record)) {
      other_records.push(record)
    } else if (isFinding(record) && record.value?.type === 'measurement') {
      routine_measurements.push(record)
    } else {
      routine_assessments.push(record)
    }
  }
  return { routine_measurements, routine_assessments, other_records }
}
