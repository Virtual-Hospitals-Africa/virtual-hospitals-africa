import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assertRejects } from 'std/assert/assert_rejects.ts'
import { awaitEventsProcessedBeforeRendering } from '../../backend/awaitEventsProcessed.ts'
import { TimeoutError } from '../../util/timeout.ts'

const OPEN_ENCOUNTER = '/app/organizations/o/patients/p/open_encounter'

function waitCalls(outcome: () => Promise<void>) {
  const calls: string[] = []
  return {
    calls,
    wait() {
      calls.push('waited')
      return outcome()
    },
  }
}

describe('backend/awaitEventsProcessed.ts', () => {
  it('waits on the additional tasks page and lets a timeout through, as before', async () => {
    const { calls, wait } = waitCalls(() => Promise.reject(new TimeoutError(10000)))
    await assertRejects(
      () => awaitEventsProcessedBeforeRendering({ pathname: `${OPEN_ENCOUNTER}/triage/additional_tasks_and_investigations`, method: 'GET', wait }),
      TimeoutError,
    )
    assertEquals(calls, ['waited'])
  })

  it.skip('renders the vitals page anyway when the wait times out, as the measure tasks it would add still show on additional tasks', async () => {
    const { calls, wait } = waitCalls(() => Promise.reject(new TimeoutError(10000)))
    await awaitEventsProcessedBeforeRendering({ pathname: `${OPEN_ENCOUNTER}/triage/measure_vitals`, method: 'GET', wait })
    assertEquals(calls, ['waited'])
  })

  it.skip('renders the vitals page anyway when an event listener has errored', async () => {
    const { wait } = waitCalls(() => Promise.reject(new AggregateError(['boom'], '[listener] boom')))
    await awaitEventsProcessedBeforeRendering({ pathname: `${OPEN_ENCOUNTER}/triage/measure_vitals`, method: 'GET', wait })
  })

  it('does not wait to accept the vitals, which do not depend on the events', async () => {
    const { calls, wait } = waitCalls(() => Promise.resolve())
    await awaitEventsProcessedBeforeRendering({ pathname: `${OPEN_ENCOUNTER}/triage/measure_vitals`, method: 'POST', wait })
    assertEquals(calls, [])
  })

  it('does not wait on other pages', async () => {
    const { calls, wait } = waitCalls(() => Promise.resolve())
    await awaitEventsProcessedBeforeRendering({ pathname: `${OPEN_ENCOUNTER}/triage/warning_signs`, method: 'GET', wait })
    assertEquals(calls, [])
  })
})
