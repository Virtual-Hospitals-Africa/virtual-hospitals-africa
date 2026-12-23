import { TrxOrDbOrQueryCreator } from '../types.ts'
import { patient_findings } from '../db/models/patient_findings.ts'
import { LinkedRecord, linkedRecordIds, MessageContents } from '../shared/message_contents.ts'

/**
 * The records the given messages link to, by id, looked up now so a chip shows the record as it stands.
 * Invalid findings are included so the chip can say why; a No is a finding too.
 */
export async function linkedRecords(
  trx: TrxOrDbOrQueryCreator,
  contents_of_messages: MessageContents[],
): Promise<Record<string, LinkedRecord>> {
  const ids = [...new Set(contents_of_messages.flatMap(linkedRecordIds))]
  if (!ids.length) return {}
  const findings = await patient_findings.getByIds(trx, ids, { include_invalid: true, include_negative: true })
  return Object.fromEntries(findings.map(({ id, displays, invalid_reason }) => [id, { label: displays.full, invalid_reason }]))
}
