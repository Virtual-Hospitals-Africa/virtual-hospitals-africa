import type { OpenEncounterContext } from '../../../../../../../types.ts'
import { events } from '../../../../../../../db/models/events.ts'

/*
  GET

  Responds 204 once every event of the open encounter has been processed, so that the rules
  have done whatever they will with what was submitted before this request: a submission's
  transaction commits before it responds, so its events are already there to wait on. Fails if
  a listener errored or the wait times out, as the pages that wait on the listeners do.
*/
export const handler = {
  async GET(ctx: OpenEncounterContext) {
    const { trx, patient_encounter_id } = ctx.state
    await events.allProcessedForEncounter(trx, { patient_encounter_id })
    return new Response(null, { status: 204 })
  },
}
