import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { afterAll, before } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { addTestEmployee, addTestEmployeeWithSession } from '../_helpers/employees.ts'
import { createTestOrganization } from '../_helpers/organizations.ts'
import waitUntilTestServerUp from '../_helpers/waitUntilTestServerUp.ts'
import generateUUID, { isUUID } from '../../util/uuid.ts'
import compact from '../../util/compact.ts'

describeParallel('/app/messaging', () => {
  before(waitUntilTestServerUp)
  afterAll(() => db.destroy())

  itParallel('links to a new message from the + button', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const { fetchCheerio } = await addTestEmployeeWithSession(db, {
      role: 'nurse',
      specialty: 'Primary care',
      organization_id,
    })

    const $ = await fetchCheerio('/app/messaging')
    const href = $('a[title="New message"]').attr('href')
    assert(href, 'expected a New message link')
    const path = compact(href.split('/'))
    assertEquals(path.slice(0, -1), [
      'app',
      'organizations',
      organization_id,
      'messaging',
      'drafts',
    ])
    assert(isUUID(path.at(-1)))
  })

  itParallel(
    'sending a draft to a colleague starts a thread with both of them in it and opens it',
    async () => {
      const { id: organization_id } = await createTestOrganization(db)
      const sender = await addTestEmployeeWithSession(db, {
        role: 'nurse',
        specialty: 'Primary care',
        organization_id,
      })
      const recipient = await addTestEmployee(db, {
        role: 'doctor',
        organization_id,
      })

      const body = new FormData()
      body.set('body', 'Can you review this prescription?')
      body.set('priority', 'Urgent')
      body.set('action', 'send_message')
      body.set(`targets.employee.${recipient.employee_id}`, 'true')

      const response = await sender.fetchOk(
        `/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`,
        { method: 'POST', body },
        { cancel_response_body: true },
      )

      const path = compact(new URL(response.url).pathname.split('/'))
      const thread_id = path.at(-1)
      assert(isUUID(thread_id))
      assertEquals(path, ['app', 'messaging', 'threads', thread_id])

      const thread = await db
        .selectFrom('message_threads')
        .where('id', '=', thread_id)
        .select(['patient_id', 'manual_priority'])
        .executeTakeFirstOrThrow()
      assertEquals(thread, { patient_id: null, manual_priority: 'Urgent' })

      const participants = await db
        .selectFrom('message_thread_participants')
        .where('thread_id', '=', thread_id)
        .select(['table_name', 'row_id'])
        .orderBy('row_id')
        .execute()
      assertEquals(
        participants,
        [
          { table_name: 'employment', row_id: sender.health_worker.employee_id },
          { table_name: 'employment', row_id: recipient.employee_id },
        ].sort((a, b) => a.row_id.localeCompare(b.row_id)),
      )

      const messages = await db
        .selectFrom('messages')
        .where('thread_id', '=', thread_id)
        .select('body')
        .execute()
      assertEquals(messages, [{ body: 'Can you review this prescription?' }])
    },
  )

  itParallel('rejects sending with no recipient', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const sender = await addTestEmployeeWithSession(db, {
      role: 'nurse',
      specialty: 'Primary care',
      organization_id,
    })

    const body = new FormData()
    body.set('body', 'Hello?')
    body.set('priority', 'Non-urgent')
    body.set('action', 'send_message')

    const response = await sender.fetch(
      `/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`,
      { method: 'POST', body },
    )
    await response.body?.cancel()
    assertEquals(response.status, 400)
  })
})
