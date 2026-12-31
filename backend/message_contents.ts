import { TrxOrDbOrQueryCreator } from '../types.ts'
import { patient_findings } from '../db/models/patient_findings.ts'
import { patient_record_providers } from '../db/models/patient_record_providers.ts'
import { patient_access } from '../db/models/patient_access.ts'
import { LinkedRecord, linkedRecordIds, MessageContents } from '../shared/message_contents.ts'
import { assertOr400, assertOr403 } from '../util/assertOr.ts'

/**
 * The records the given messages link to, by id, as the reader sees them now: still valid or why not,
 * and nothing of the record when the reader has no access to its patient.
 * Invalid findings are included so the chip can say why; a No is a finding too.
 */
export async function linkedRecords(
  trx: TrxOrDbOrQueryCreator,
  { contents_of_messages, employment_id, health_worker_id }: {
    contents_of_messages: MessageContents[]
    employment_id: string
    health_worker_id: string
  },
): Promise<Record<string, LinkedRecord>> {
  const ids = [...new Set(contents_of_messages.flatMap(linkedRecordIds))]
  if (!ids.length) return {}
  const findings = await patient_findings.getByIds(trx, ids, { include_invalid: true, include_negative: true })

  const patient_ids = [...new Set(findings.map(({ patient_id }) => patient_id))]
  const accessible = await Promise.all(patient_ids.map((patient_id) => patient_access.hasAccess(trx, { employment_id, patient_id })))
  const accessible_patient_ids = new Set(patient_ids.filter((_, i) => accessible.at(i)))

  const visible = await patient_record_providers.hydrateIntermediateRecords(trx, {
    records: findings.filter(({ patient_id }) => accessible_patient_ids.has(patient_id)),
    health_worker_id,
  })

  return {
    ...Object.fromEntries(findings.map(({ id }): [string, LinkedRecord] => [id, { visible: false }])),
    ...Object.fromEntries(visible.map((record): [string, LinkedRecord] => [
      record.id,
      { visible: true, label: record.displays.full, invalid_reason: record.invalid_reason, record },
    ])),
  }
}

/**
 * Before a message is saved: the sender may write about the thread's patient, and every record the message links to
 * is one of that patient's findings. A thread about no patient links no records. Throws a 403 or 400 otherwise.
 * Being added to a thread gives access to its patient, so starting one is the gate (see patient_access).
 */
export async function assertSenderMayWrite(
  trx: TrxOrDbOrQueryCreator,
  { contents, patient_id, employment_id }: { contents: MessageContents; patient_id: string | null; employment_id: string },
): Promise<void> {
  if (patient_id) {
    assertOr403(await patient_access.hasAccess(trx, { employment_id, patient_id }), 'You do not have access to this patient')
  }

  const ids = [...new Set(linkedRecordIds(contents))]
  if (!ids.length) return
  assertOr400(patient_id, 'Only a message about a patient can link their records')

  // Records entered in error or altered still exist, and show as such wherever they're linked
  const findings = await patient_findings.getByIds(trx, ids, { include_invalid: true, include_negative: true })
  assertOr400(findings.length === ids.length, 'A linked record was not found')
  assertOr400(findings.every((finding) => finding.patient_id === patient_id), "Linked records must be the thread's patient's")
}
