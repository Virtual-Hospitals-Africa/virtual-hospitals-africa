import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { afterAll, before } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { triageOn } from '../_helpers/triage.ts'
import db from '../../db/db.ts'
import { addTestEmployee, addTestEmployeeWithSession } from '../_helpers/employees.ts'
import { createTestOrganization } from '../_helpers/organizations.ts'
import waitUntilTestServerUp from '../_helpers/waitUntilTestServerUp.ts'
import generateUUID, { isUUID } from '../../util/uuid.ts'
import compact from '../../util/compact.ts'
import { addEmployeeToEncounterForTest, insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from '../_helpers/workflows.ts'
import { message_threads } from '../../db/models/message_threads.ts'
import { patient_encounters } from '../../db/models/patient_encounters.ts'
import { markFindingEnteredInError } from '../../db/models/patient_records_base.ts'
import assertLength from '../../util/assertLength.ts'
import { messageBodyFromText } from '../../shared/message_body.ts'
import { messageContentsFromText } from '../../shared/message_contents.ts'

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

  itParallel('offers colleagues but not yourself as recipients', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const sender = await addTestEmployeeWithSession(db, { role: 'nurse', organization_id })
    const colleague = await addTestEmployee(db, { role: 'doctor', organization_id })

    async function recipientsNamed(name: string): Promise<string[]> {
      const response = await sender.fetchOk(
        `/app/messaging/targets?message_target_category=health_workers&search=${encodeURIComponent(name)}`,
        { headers: { accept: 'application/json' } },
      )
      const { results } = await response.json()
      return results.map((target: { id: string }) => target.id)
    }

    assert((await recipientsNamed(colleague.name)).includes(colleague.employee_id))
    assert(!(await recipientsNamed(sender.health_worker.name)).includes(sender.health_worker.employee_id))
  })

  itParallel('highlights Messages in the phone footer on a draft', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const { fetchCheerio } = await addTestEmployeeWithSession(db, { role: 'nurse', organization_id })
    const $ = await fetchCheerio(`/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`)
    assertEquals($('a[aria-current="page"]').text().trim(), 'Messages')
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

      // Pick the recipient as the Recipients search does
      const search = await sender.fetchOk(
        `/app/messaging/targets?message_target_category=health_workers&search=${encodeURIComponent(recipient.name)}`,
        { headers: { accept: 'application/json' } },
      )
      const { results } = await search.json()
      const picked = results.filter((target: { id: string }) => target.id === recipient.employee_id)
      assertLength(picked, 1)

      // A facility picked too doesn't stop the message going to the recipient
      const { name: organization_name } = await db.selectFrom('organizations')
        .where('id', '=', organization_id)
        .select('name')
        .executeTakeFirstOrThrow()
      const facility_search = await sender.fetchOk(
        `/app/messaging/targets?message_target_category=organizations&search=${encodeURIComponent(organization_name)}`,
        { headers: { accept: 'application/json' } },
      )
      const facilities = (await facility_search.json()).results.filter((target: { id: string }) => target.id === organization_id)
      assertLength(facilities, 1)

      // Save the draft, then send it with the targets as its page submits them
      const draft_url = `/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`
      const draft = new FormData()
      draft.set('body', JSON.stringify(messageBodyFromText('Can you review this prescription?')))
      draft.set('priority', 'Urgent')
      draft.set('action', 'save_draft')
      draft.set('targets.health_workers', JSON.stringify(picked))
      draft.set('targets.organizations', JSON.stringify(facilities))
      const $draft = await sender.fetchCheerio(draft_url, { method: 'POST', body: draft })
      const saved_recipients = $draft('input[name="targets.health_workers"]').val()
      const saved_facilities = $draft('input[name="targets.organizations"]').val()
      assert(typeof saved_recipients === 'string')
      assert(typeof saved_facilities === 'string')

      const body = new FormData()
      body.set('body', JSON.stringify(messageBodyFromText('Can you review this prescription?')))
      body.set('priority', 'Urgent')
      body.set('action', 'send_message')
      body.set('targets.health_workers', saved_recipients)
      body.set('targets.organizations', saved_facilities)

      const response = await sender.fetchOk(
        draft_url,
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
        .select('body_text')
        .execute()
      assertEquals(messages, [{ body_text: 'Can you review this prescription?' }])

      const $ = await sender.fetchCheerio('/app/messaging')
      assertEquals($(`a[href="/app/messaging/threads/${thread_id}"]`).text().includes('Urgent'), true)
    },
  )

  itParallel(
    'lists threads newest first, each named for the people you talk with and the patient it is about',
    async () => {
      const { id: organization_id } = await createTestOrganization(db)
      const sender = await addTestEmployeeWithSession(db, { role: 'nurse', specialty: 'Primary care', organization_id })
      const recipient = await addTestEmployee(db, { role: 'doctor', organization_id })
      const { patient } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
      assert(patient.name)

      const start = (subject: { patient_id: string } | { manual_priority: 'Urgent' }, text: string) =>
        message_threads.create(db, {
          sender: { table_name: 'employment', row_id: sender.health_worker.employee_id },
          recipients: [{ table_name: 'employment', row_id: recipient.employee_id }],
          subject,
          initial_message: { contents: messageContentsFromText(text), body_text: text },
        })
      const about_patient = await start({ patient_id: patient.id }, 'Can you see this patient?')
      const about_stock = await start({ manual_priority: 'Urgent' }, 'We are low on gloves')

      // The recipient answers the older thread later, bringing it to the top
      const [recipient_participant_id] = about_patient.recipient_participant_ids
      await db.insertInto('messages').values({
        thread_id: about_patient.thread_id,
        sender_participant_id: recipient_participant_id,
        body: JSON.stringify(messageContentsFromText('On my way')),
        body_text: 'On my way',
        created_at: new Date(Date.now() + 60_000),
      }).execute()

      const $ = await sender.fetchCheerio('/app/messaging')
      const ours = [about_patient.thread_id, about_stock.thread_id]
      const rows = $('a.thread-row').toArray()
        .map((row) => $(row))
        .filter((row) => ours.some((thread_id) => row.attr('href') === `/app/messaging/threads/${thread_id}`))
        .map((row) => ({
          with: row.find('.thread-with').text(),
          patient: row.find('.thread-patient').text(),
          preview: row.find('.thread-preview').text(),
          avatars: row.find('.thread-avatar').length,
        }))

      const recipient_name = `Dr. ${recipient.name}`
      assertEquals(rows.map((row) => row.with), [recipient_name, recipient_name])
      assertEquals(rows, [
        { with: recipient_name, patient: `Patient:${patient.name}`, preview: 'On my way', avatars: 1 },
        { with: recipient_name, patient: '', preview: 'You: We are low on gloves', avatars: 1 },
      ])
    },
  )

  itParallel(
    "shows a patient thread at the patient's live encounter priority, and none once the encounter closes",
    async () => {
      const { id: organization_id } = await createTestOrganization(db)
      const sender = await addTestEmployeeWithSession(db, {
        role: 'nurse',
        specialty: 'Primary care',
        organization_id,
      })
      const recipient = await addTestEmployee(db, { role: 'doctor', organization_id })
      const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
      const { patient_id, patient_encounter_id, employee } = encounter

      const emergency = await triageOn(db, encounter, 'Emergency', '(clinical_finding (snomed_concept "Muscle weakness" "finding"))')
      await triageOn(db, encounter, 'Urgent', '(clinical_finding (snomed_concept "Bite - wound" "disorder"))')

      const { thread_id } = await message_threads.create(db, {
        sender: { table_name: 'employment', row_id: sender.health_worker.employee_id },
        recipients: [{ table_name: 'employment', row_id: recipient.employee_id }],
        subject: { patient_id },
        initial_message: { contents: messageContentsFromText('Thoughts on this patient?'), body_text: 'Thoughts on this patient?' },
      })

      async function badges() {
        const $list = await sender.fetchCheerio('/app/messaging')
        const $thread = await sender.fetchCheerio(`/app/messaging/threads/${thread_id}`)
        return {
          list: $list(`a[href="/app/messaging/threads/${thread_id}"]`).text(),
          // A patient thread shows its live priority in the patient's drawer
          thread: $thread('#patient-drawer-priority').text(),
        }
      }

      const before = await badges()
      assert(before.list.includes('Emergency'), before.list)
      assert(before.thread.includes('Emergency'), before.thread)

      // Entering the emergency finding in error downgrades the encounter, and so the thread
      assert(
        await markFindingEnteredInError(db, {
          patient_id,
          patient_encounter_id,
          employment_id: employee.employee_id,
          ...emergency,
        }),
      )
      const downgraded = await badges()
      assert(downgraded.list.includes('Urgent') && !downgraded.list.includes('Emergency'), downgraded.list)
      assert(downgraded.thread.includes('Urgent') && !downgraded.thread.includes('Emergency'), downgraded.thread)

      await patient_encounters.close(db, { patient_encounter_id })
      const closed = await badges()
      assert(!closed.list.includes('Urgent'), closed.list)
      assert(!closed.thread.includes('Urgent'), closed.thread)
    },
  )

  itParallel(
    "a draft about a patient shows the patient's drawer, and sends as a thread about them that shows it too",
    async () => {
      const { id: organization_id } = await createTestOrganization(db)
      const sender = await addTestEmployeeWithSession(db, {
        role: 'nurse',
        specialty: 'Primary care',
        organization_id,
      })
      const recipient = await addTestEmployee(db, { role: 'doctor', organization_id })
      const { patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
      // Only someone with access to the patient may start a thread about them
      await addEmployeeToEncounterForTest(db, { patient_encounter_id, employment_id: sender.health_worker.employee_id })
      const { name: patient_name } = await db.selectFrom('patients')
        .where('id', '=', patient_id)
        .select('name')
        .executeTakeFirstOrThrow()
      assert(patient_name)

      // Picking the patient saves the draft, as the patient search does
      const draft_url = `/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`
      const draft = new FormData()
      draft.set('body', JSON.stringify(messageBodyFromText('Can you see this patient?')))
      draft.set('patient_id', patient_id)
      draft.set('patient_name', patient_name)
      draft.set('action', 'save_draft')
      const $draft = await sender.fetchCheerio(draft_url, { method: 'POST', body: draft })
      assertEquals($draft('input[name="patient_id"]').val(), patient_id)
      assert($draft('#patient-drawer').text().includes(patient_name), 'expected the patient drawer')
      // The thread will take the patient's priority, so there is none to choose
      assertEquals($draft('input[name="priority"]').length, 0)

      const body = new FormData()
      body.set('body', JSON.stringify(messageBodyFromText('Can you see this patient?')))
      body.set('patient_id', patient_id)
      body.set('action', 'send_message')
      body.set('targets.health_workers', JSON.stringify([{ target_type: 'employee', id: recipient.employee_id }]))
      const response = await sender.fetchOk(draft_url, { method: 'POST', body }, { cancel_response_body: true })
      const thread_id = new URL(response.url).pathname.split('/').at(-1)
      assert(isUUID(thread_id))

      const thread = await db
        .selectFrom('message_threads')
        .where('id', '=', thread_id)
        .select(['patient_id', 'manual_priority'])
        .executeTakeFirstOrThrow()
      assertEquals(thread, { patient_id, manual_priority: null })

      const $thread = await sender.fetchCheerio(`/app/messaging/threads/${thread_id}`)
      assert($thread('#patient-drawer').text().includes(patient_name), 'expected the patient drawer on the thread')
    },
  )

  itParallel('refuses to start a thread about a patient the sender has no access to', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const sender = await addTestEmployeeWithSession(db, { role: 'nurse', specialty: 'Primary care', organization_id })
    const recipient = await addTestEmployee(db, { role: 'doctor', organization_id })
    const { patient_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)

    const body = new FormData()
    body.set('body', JSON.stringify(messageBodyFromText('Can you see this patient?')))
    body.set('patient_id', patient_id)
    body.set('action', 'send_message')
    body.set('targets.health_workers', JSON.stringify([{ target_type: 'employee', id: recipient.employee_id }]))
    const response = await sender.fetch(`/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`, { method: 'POST', body })
    assertEquals(response.status, 403)
    await response.body?.cancel()

    const threads = await db.selectFrom('message_threads').where('patient_id', '=', patient_id).select('id').execute()
    assertEquals(threads, [])
  })

  itParallel("refuses a reply that links another patient's finding, or from someone not in the thread", async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const sender = await addTestEmployeeWithSession(db, { role: 'nurse', specialty: 'Primary care', organization_id })
    const outsider = await addTestEmployeeWithSession(db, { role: 'doctor', organization_id })
    const recipient = await addTestEmployee(db, { role: 'doctor', organization_id })
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
    const other_patient = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
    const { record_id: other_patients_finding } = await triageOn(db, other_patient, 'Urgent', '(clinical_finding (snomed_concept "Bite - wound" "disorder"))')
    const { thread_id } = await message_threads.create(db, {
      sender: { table_name: 'employment', row_id: sender.health_worker.employee_id },
      recipients: [{ table_name: 'employment', row_id: recipient.employee_id }],
      subject: { patient_id: encounter.patient_id },
      initial_message: { contents: messageContentsFromText('Thoughts on this patient?'), body_text: 'Thoughts on this patient?' },
    })

    async function reply(as: typeof sender, body: unknown) {
      const form = new FormData()
      form.set('body', JSON.stringify(body))
      const response = await as.fetch(`/app/messaging/threads/${thread_id}`, { method: 'POST', body: form })
      await response.body?.cancel()
      return response.status
    }
    const linking = (id: string) => ({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'See ' }, { type: 'mention', attrs: { id, label: 'Bite', kind: 'finding' } }] }],
    })

    assertEquals(await reply(sender, linking(other_patients_finding)), 400)
    assertEquals(await reply(outsider, messageBodyFromText('Let me in')), 404)
    const outsider_view = await outsider.fetch(`/app/messaging/threads/${thread_id}`)
    assertEquals(outsider_view.status, 404)
    await outsider_view.body?.cancel()
    assertEquals(await reply(sender, messageBodyFromText('Plain words are fine')), 201)

    const sent = await db.selectFrom('messages').where('thread_id', '=', thread_id).select('body_text').orderBy('created_at').execute()
    assertEquals(sent.map(({ body_text }) => body_text), ['Thoughts on this patient?', 'Plain words are fine'])
  })

  itParallel('the patient search lists every patient again once the search is cleared', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const sender = await addTestEmployeeWithSession(db, {
      role: 'nurse',
      specialty: 'Primary care',
      organization_id,
    })
    const { patient_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
    const { name } = await db.selectFrom('patients')
      .where('id', '=', patient_id)
      .select('name')
      .executeTakeFirstOrThrow()
    assert(name)

    // As the search sends it, with no search param once the field is blank
    async function searchPatients(query?: string) {
      const response = await sender.fetchOk(query ? `/app/patients?search=${encodeURIComponent(query)}` : '/app/patients', {
        headers: { accept: 'application/json' },
      })
      const { results }: { results: { name: string }[] } = await response.json()
      return results
    }

    const searched = await searchPatients(name)
    assert(searched.length && searched.every((patient) => patient.name.includes(name)), 'expected only patients matching the search')
    const cleared = await searchPatients()
    assert(cleared.some((patient) => patient.name !== name), 'expected the cleared search to list other patients')
  })

  itParallel('rejects sending a message about no patient without a priority', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const sender = await addTestEmployeeWithSession(db, {
      role: 'nurse',
      specialty: 'Primary care',
      organization_id,
    })
    const recipient = await addTestEmployee(db, { role: 'doctor', organization_id })

    const body = new FormData()
    body.set('body', JSON.stringify(messageBodyFromText('Hello?')))
    body.set('action', 'send_message')
    body.set('targets.health_workers', JSON.stringify([{ target_type: 'employee', id: recipient.employee_id }]))

    const response = await sender.fetch(
      `/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`,
      { method: 'POST', body },
    )
    await response.body?.cancel()
    assertEquals(response.status, 400)
  })

  itParallel('rejects sending with no recipient', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const sender = await addTestEmployeeWithSession(db, {
      role: 'nurse',
      specialty: 'Primary care',
      organization_id,
    })

    const body = new FormData()
    body.set('body', JSON.stringify(messageBodyFromText('Hello?')))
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
