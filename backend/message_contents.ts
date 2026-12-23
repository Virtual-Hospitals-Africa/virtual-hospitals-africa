import { TrxOrDbOrQueryCreator } from '../types.ts'
import { patient_findings } from '../db/models/patient_findings.ts'
import { patient_access } from '../db/models/patient_access.ts'
import { LinkedRecord, linkedRecordIds, MessageContents } from '../shared/message_contents.ts'

/**
 * The records the given messages link to, by id, as the reader sees them now: still valid or why not,
 * and nothing of the record when the reader has no access to its patient.
 * Invalid findings are included so the chip can say why; a No is a finding too.
 */
export async function linkedRecords(
  trx: TrxOrDbOrQueryCreator,
  { contents_of_messages, employment_id }: { contents_of_messages: MessageContents[]; employment_id: string },
): Promise<Record<string, LinkedRecord>> {
  const ids = [...new Set(contents_of_messages.flatMap(linkedRecordIds))]
  if (!ids.length) return {}
  const findings = await patient_findings.getByIds(trx, ids, { include_invalid: true, include_negative: true })

  const patient_ids = [...new Set(findings.map(({ patient_id }) => patient_id))]
  const accessible = await Promise.all(patient_ids.map((patient_id) => patient_access.hasAccess(trx, { employment_id, patient_id })))
  const accessible_patient_ids = new Set(patient_ids.filter((_, i) => accessible.at(i)))

  return Object.fromEntries(findings.map(({ id, patient_id, displays, invalid_reason }): [string, LinkedRecord] => [
    id,
    accessible_patient_ids.has(patient_id) ? { visible: true, label: displays.full, invalid_reason } : { visible: false },
  ]))
}
