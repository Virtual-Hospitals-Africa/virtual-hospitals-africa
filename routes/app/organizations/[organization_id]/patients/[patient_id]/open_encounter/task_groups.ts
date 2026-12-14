import { z } from 'zod'
import type { OpenEncounterContext } from '../../../../../../../types.ts'
import { additional_tasks } from '../../../../../../../db/models/additional_tasks.ts'
import { task_description_validator } from '../../../../../../../shared/tasks.ts'
import type { TaskGroupsResponse } from '../../../../../../../shared/task_groups.ts'
import { assertOr400 } from '../../../../../../../util/assertOr.ts'
import { json } from '../../../../../../../util/responses.ts'

export const TaskGroupsSearchSchema = z.object({
  type: z.enum(['check_for']),
  status: z.enum(['all', 'open', 'closed']).default('all'),
  omit: task_description_validator.array(),
})

function parseSearchParams(search_params: URLSearchParams) {
  const parsed = TaskGroupsSearchSchema.safeParse({
    type: search_params.get('type') ?? undefined,
    status: search_params.get('status') ?? undefined,
    omit: search_params.getAll('omit'),
  })
  assertOr400(parsed.success, `Invalid search params: ${parsed.error?.message}`)
  return parsed.data
}

/*
  GET ?type=check_for&status=all|open|closed&omit=<task id>&omit=<task id>

  Responds with the open encounter's check_for tasks as the follow up groups the triage pages
  render, as they stand now. It doesn't wait on the rule listeners: a caller wanting what they
  make of a submission calls await_rules_processed first. `omit` names the tasks the caller
  already shows, so that only the ones it doesn't know of come back.
*/
export const handler = {
  async GET(ctx: OpenEncounterContext) {
    const { trx, health_worker_id, encounter } = ctx.state
    const { status, omit } = parseSearchParams(ctx.url.searchParams)

    const groups = await additional_tasks.followUpGroups(trx, { health_worker_id, encounter, status, omit_task_ids: omit })

    return json({ groups } satisfies TaskGroupsResponse)
  },
}
