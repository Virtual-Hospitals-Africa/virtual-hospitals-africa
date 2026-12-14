import { afterAll, before } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../../../db/db.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import waitUntilTestServerUp from 'test/_helpers/waitUntilTestServerUp.ts'
import { setupTriageNewPatient } from './triage/_setup.ts'
import asFormData from '../../../../util/asFormData.ts'
import { type TaskGroupsResponse, type TaskGroupsSearch, taskGroupsUrl } from '../../../../shared/task_groups.ts'
import { route } from '../../../_route.ts'

const ITCHING = '(clinical_finding (snomed_concept "Itching" "finding"))'
const ERUPTION_OF_SKIN = '(clinical_finding (snomed_concept "Eruption of skin" "disorder"))'
const SEVERE_DRY_SKIN = '(clinical_finding (snomed_concept "Severe dry skin" "disorder"))'

// Due to itching with no rash
const CHECK_FOR_VERY_DRY_SKIN = 'Check for very dry skin in itch with no rash'
// Due to itching with no rash and no very dry skin, so only raised by answering the task above No
const CHECK_FOR_NEW_MEDICATION = 'Check for new medication in itch with no rash'

type Setup = Awaited<ReturnType<typeof setupItchWithNoRash>>

// Itching checked on the warning signs page and a rash left unchecked, so recorded as No
function setupItchWithNoRash() {
  return setupTriageNewPatient({
    patient_demographics: {},
    warning_signs: {
      warning_signs: {
        itching: { s_expression: ITCHING, existence: 'Yes' },
        eruption_of_skin: { s_expression: ERUPTION_OF_SKIN },
      },
    },
  })
}

async function awaitRulesProcessed({ nurse, openEncounterRoute }: Setup) {
  const response = await nurse.fetch(openEncounterRoute('await_rules_processed'), { headers: { Accept: 'application/json' } })
  await response.body?.cancel()
  assertEquals(response.status, 204)
}

function getTaskGroups({ nurse, openEncounterRoute }: Setup, search: TaskGroupsSearch): Promise<TaskGroupsResponse> {
  return nurse.fetchJSON(taskGroupsUrl(openEncounterRoute('task_groups'), search))
}

function taskIdsOf({ groups }: TaskGroupsResponse): Set<string> {
  return new Set(groups.flatMap((group) => group.findings_to_check_for.flatMap((finding) => finding.task_ids)))
}

async function answerVeryDrySkinNo({ nurse, openEncounterRoute, triageRoute }: Setup) {
  const response = await nurse.fetch(openEncounterRoute('none_of_the_above_findings'), {
    method: 'POST',
    body: asFormData({ task_description: CHECK_FOR_VERY_DRY_SKIN, s_expressions: `(${SEVERE_DRY_SKIN})` }),
    headers: { Accept: 'application/json', Referer: `${route}${triageRoute('additional_tasks_and_investigations')}` },
  })
  const json = await response.json()
  assertEquals(response.status, 200, JSON.stringify(json))
}

describeParallel('/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/task_groups', () => {
  before(waitUntilTestServerUp)
  afterAll(() => db.destroy())

  describeParallel('GET', () => {
    itParallel('responds with the open check_for groups, then with the task a No raised once the rules have run, omitting those known', async () => {
      const setup = await setupItchWithNoRash()
      await awaitRulesProcessed(setup)

      const before_answering = await getTaskGroups(setup, { type: 'check_for', status: 'open' })
      const task_ids_before = taskIdsOf(before_answering)
      assert(task_ids_before.has(CHECK_FOR_VERY_DRY_SKIN), JSON.stringify([...task_ids_before]))
      assert(!task_ids_before.has(CHECK_FOR_NEW_MEDICATION))

      await answerVeryDrySkinNo(setup)
      await awaitRulesProcessed(setup)

      const after_answering = await getTaskGroups(setup, { type: 'check_for', status: 'open', omit: [...task_ids_before] })
      assertEquals([...taskIdsOf(after_answering)], [CHECK_FOR_NEW_MEDICATION])
      for (const group of after_answering.groups) {
        for (const finding of group.findings_to_check_for) assertEquals(finding.existing_record, null)
      }
    })

    itParallel('splits the groups by status, an answered task being closed', async () => {
      const setup = await setupItchWithNoRash()
      await answerVeryDrySkinNo(setup)
      await awaitRulesProcessed(setup)

      const [all, open, closed] = await Promise.all([
        getTaskGroups(setup, { type: 'check_for' }),
        getTaskGroups(setup, { type: 'check_for', status: 'open' }),
        getTaskGroups(setup, { type: 'check_for', status: 'closed' }),
      ])

      assert(taskIdsOf(closed).has(CHECK_FOR_VERY_DRY_SKIN))
      assert(!taskIdsOf(open).has(CHECK_FOR_VERY_DRY_SKIN))
      assert(taskIdsOf(open).has(CHECK_FOR_NEW_MEDICATION))
      assertEquals(all.groups.length, open.groups.length + closed.groups.length)
    })

    itParallel('responds 400 to an unknown type or an omitted task that does not exist', async () => {
      const setup = await setupItchWithNoRash()
      const task_groups = setup.openEncounterRoute('task_groups')

      for (const url of [`${task_groups}?type=measurement`, `${task_groups}?type=check_for&omit=Not%20a%20task`]) {
        const response = await setup.nurse.fetch(url, { headers: { Accept: 'application/json' } })
        await response.body?.cancel()
        assertEquals(response.status, 400, url)
      }
    })
  })
})
