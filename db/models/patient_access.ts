import { TrxOrDbOrQueryCreator } from '../../types.ts'
import { literalString } from '../helpers.ts'

/*
  An employee's access to a patient is the union of several sources, grown over time:
  - on_encounter: they were on one of the patient's encounters
  - in_thread: they are a participant (sender or recipient) of a message thread about the patient.
    Being added to a thread grants access, so the sender is the gate for who can start one.
*/
export type PatientAccessSource = 'on_encounter' | 'in_thread'

function accessSources(
  trx: TrxOrDbOrQueryCreator,
  { employment_id, patient_id }: { employment_id: string; patient_id: string },
) {
  const on_encounter = trx.selectFrom('patient_encounter_employees')
    .innerJoin('patient_encounters', 'patient_encounters.id', 'patient_encounter_employees.patient_encounter_id')
    .where('patient_encounter_employees.employment_id', '=', employment_id)
    .where('patient_encounters.patient_id', '=', patient_id)
    .select(literalString('on_encounter').$castTo<PatientAccessSource>().as('source'))

  const in_thread = trx.selectFrom('message_thread_participants')
    .innerJoin('message_threads', 'message_threads.id', 'message_thread_participants.thread_id')
    .where('message_thread_participants.table_name', '=', 'employment')
    .where('message_thread_participants.row_id', '=', employment_id)
    .where('message_threads.patient_id', '=', patient_id)
    .select(literalString('in_thread').$castTo<PatientAccessSource>().as('source'))

  return on_encounter.union(in_thread)
}

export const patient_access = {
  async sources(
    trx: TrxOrDbOrQueryCreator,
    opts: { employment_id: string; patient_id: string },
  ): Promise<PatientAccessSource[]> {
    const rows = await accessSources(trx, opts).execute()
    return rows.map(({ source }) => source)
  },
  async hasAccess(
    trx: TrxOrDbOrQueryCreator,
    opts: { employment_id: string; patient_id: string },
  ): Promise<boolean> {
    const row = await trx.selectFrom(accessSources(trx, opts).as('sources'))
      .select('sources.source')
      .limit(1)
      .executeTakeFirst()
    return !!row
  },
}
