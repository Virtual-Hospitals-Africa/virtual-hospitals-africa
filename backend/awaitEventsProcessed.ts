import { Method } from 'fresh'
import { workflowStepPath } from '../shared/workflow.ts'
import { Dict } from '../types.ts'

/*
  Pages that show what the event listeners make of the findings submitted before them, so
  wait for those listeners to finish. A wait that times out, or meets a listener that errored,
  fails the request.
*/
const REQUIRE_EVENTS_ALL_PROCESSED_FOR_PATHS: Dict<Set<Method>> = {
  [workflowStepPath('triage', 'additional_tasks_and_investigations')]: new Set(['GET', 'POST']),
  [workflowStepPath('triage', 'assign_priority')]: new Set(['GET', 'POST']),
  [workflowStepPath('triage', 'measure_vitals')]: new Set(['GET']),
}

export function awaitEventsProcessedBeforeRendering(
  { pathname, method, wait }: {
    pathname: string
    method: Method
    wait(): Promise<void>
  },
): Promise<void> {
  for (const [path, methods] of Object.entries(REQUIRE_EVENTS_ALL_PROCESSED_FOR_PATHS)) {
    if (methods.has(method) && pathname.endsWith(path)) {
      return wait()
    }
  }
  return Promise.resolve()
}
