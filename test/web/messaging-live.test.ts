import { afterAll, before, describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import puppeteer, { type Browser, type Page } from 'puppeteer'
import db from '../../db/db.ts'
import { route } from '../_route.ts'
import waitUntilTestServerUp from '../_helpers/waitUntilTestServerUp.ts'
import { addTestEmployee, addTestEmployeeWithSession } from '../_helpers/employees.ts'
import { createTestOrganization } from '../_helpers/organizations.ts'
import { message_threads } from '../../db/models/message_threads.ts'
import { messages } from '../../db/models/messages.ts'
import { messageContentsFromText } from '../../shared/message_contents.ts'
import { markFindingEnteredInError } from '../../db/models/patient_records_base.ts'
import { messageBodyFromText } from '../../shared/message_body.ts'
import generateUUID from '../../util/uuid.ts'
import { addEmployeeToEncounterForTest, insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from '../_helpers/workflows.ts'
import { triageOn } from '../_helpers/triage.ts'
import { type Priority, priorityColors } from '../../shared/priorities.ts'
import { patient_encounters } from '../../db/models/patient_encounters.ts'

// How long something may take to arrive live. Checked on a timer rather than on animation frames,
// which a page in a background tab, as when another tab is opened, doesn't get.
const LIVE = { timeout: 5000, polling: 100 }

const BUBBLE = '#sidebar-list-item-messaging .messaging-unread-count'

describe('live messaging', { sanitizeResources: false, sanitizeOps: false }, () => {
  let browser: Browser
  let page: Page
  const page_errors: string[] = []
  const event_streams: string[] = []

  before(async () => {
    await waitUntilTestServerUp()
    browser = await puppeteer.launch({ args: ['--ignore-certificate-errors', '--no-sandbox'], headless: true })
    page = await browser.newPage()
    await page.setViewport({ width: 1400, height: 1000 })
    page.on('pageerror', (error) => page_errors.push(String(error)))
    page.on('request', (request) => request.url().includes('/app/messaging/events') && event_streams.push(request.url()))
  })

  afterAll(async () => {
    await browser?.close()
    await db.destroy()
  })

  async function setUp() {
    const { id: organization_id } = await createTestOrganization(db)
    const me = await addTestEmployeeWithSession(db, { role: 'nurse', specialty: 'Primary care', organization_id })
    const colleague = await addTestEmployee(db, { role: 'doctor', organization_id })
    const startThread = (sender: string, recipient: string, text: string) =>
      message_threads.create(db, {
        sender: { table_name: 'employment', row_id: sender },
        recipients: [{ table_name: 'employment', row_id: recipient }],
        subject: { manual_priority: 'Urgent' },
        initial_message: { contents: messageContentsFromText(text), body_text: text },
      })
    const { hostname } = new URL(route)
    await page.setCookie(
      { name: 'session_id', value: me.session_id, domain: hostname },
      { name: 'health_worker_id', value: me.health_worker.id, domain: hostname },
    )
    return { me, colleague, startThread, organization_id }
  }

  // Waits until the page's one stream is open, so what's sent next can only arrive live
  async function goAndListen(path: string) {
    event_streams.length = 0
    const listening = page.waitForResponse((response) => response.url().includes('/app/messaging/events'))
    await page.goto(`${route}${path}`, { waitUntil: 'domcontentloaded' })
    assertEquals((await listening).headers()['content-type'], 'text/event-stream')
  }

  const bubble = () => page.$eval(BUBBLE, (element) => element.textContent).catch(() => null)
  const waitForBubble = (text: string | null) =>
    page.waitForFunction(
      (selector, text) => (document.querySelector(selector)?.textContent ?? null) === text,
      LIVE,
      BUBBLE,
      text,
    )
  const rows = () =>
    page.$$eval(
      'a.thread-row',
      (rows) => rows.map((row) => `${row.querySelector('.thread-preview')?.textContent?.trim()}${row.classList.contains('unread') ? ' (unread)' : ''}`),
    )
  const waitForRows = (expected: string[]) =>
    page.waitForFunction(
      (expected) =>
        JSON.stringify([...document.querySelectorAll('a.thread-row')].map((row) =>
          `${row.querySelector('.thread-preview')?.textContent?.trim()}${row.classList.contains('unread') ? ' (unread)' : ''}`
        )) === expected,
      LIVE,
      JSON.stringify(expected),
    ).catch(async () =>
      assertEquals(await rows(), expected)
    )

  const isRead = async (message_id: string, participant_id: string) =>
    !!await db.selectFrom('message_reads')
      .where('message_id', '=', message_id)
      .where('participant_id', '=', participant_id)
      .select('id')
      .executeTakeFirst()
  async function waitUntilRead(message_id: string, participant_id: string) {
    const give_up_at = Date.now() + LIVE.timeout
    while (!await isRead(message_id, participant_id)) {
      assert(Date.now() < give_up_at, 'not read in time')
      await new Promise((resolve) => setTimeout(resolve, LIVE.polling))
    }
  }

  it('keeps the inbox and the Messaging bubble up to date as colleagues write', async () => {
    const { me, colleague, startThread } = await setUp()
    const gloves = await startThread(me.health_worker.employee_id, colleague.employee_id, 'We are low on gloves')

    await goAndListen('/app/messaging')
    assertEquals(await bubble(), null)
    assertEquals(await rows(), ['You: We are low on gloves'])

    // A reply in a thread you're in
    await messages.send(db, {
      thread_id: gloves.thread_id,
      sender_participant_id: gloves.recipient_participant_ids[0],
      contents: messageContentsFromText('Ordered more'),
      body_text: 'Ordered more',
    })
    await waitForRows(['Ordered more (unread)'])
    await waitForBubble('1')

    // Another in the same conversation counts too
    await messages.send(db, {
      thread_id: gloves.thread_id,
      sender_participant_id: gloves.recipient_participant_ids[0],
      contents: messageContentsFromText('They come Monday'),
      body_text: 'They come Monday',
    })
    await waitForRows(['They come Monday (unread)'])
    await waitForBubble('2')

    // A colleague starts a new conversation with you, which goes on top
    await startThread(colleague.employee_id, me.health_worker.employee_id, 'Can you cover Friday?')
    await waitForRows(['Can you cover Friday? (unread)', 'They come Monday (unread)'])
    await waitForBubble('3')
    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/inbox-unread.png` })

    // Marking one read here lowers the bubble too
    await page.click('a.thread-row:last-child input[type="checkbox"]')
    await Promise.all([
      page.waitForResponse((response) => response.url().endsWith('/app/messaging/inbox') && response.ok()),
      page.click('#inbox-mark_read'),
    ])
    await waitForBubble('1')

    // Shown as rendered on the next visit
    await goAndListen('/app/messaging')
    assertEquals(await bubble(), '1')
    assertEquals(await rows(), ['Can you cover Friday? (unread)', 'They come Monday'])
    assertEquals(event_streams.length, 1, 'one stream for the page')

    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/inbox-live.png` })
    assertEquals(page_errors, [])
  })

  it("shows a colleague's message in the open thread as it's sent, reads it, and shows your own reply once", async () => {
    const { me, colleague, startThread } = await setUp()
    const { thread_id, recipient_participant_ids, sender_participant_id } = await startThread(
      me.health_worker.employee_id,
      colleague.employee_id,
      'We are low on gloves',
    )
    const [colleague_participant_id] = recipient_participant_ids
    assert(colleague_participant_id)

    await goAndListen(`/app/messaging/threads/${thread_id}`)
    assertEquals(event_streams.length, 1, 'one stream for the page')
    assert(event_streams[0].includes(`open_thread_id=${thread_id}`))
    const shownMessages = () => page.$$eval('#thread-messages .rounded-2xl', (bubbles) => bubbles.map((bubble) => bubble.textContent?.trim()))

    const { id: answer_id } = await messages.send(db, {
      thread_id,
      sender_participant_id: colleague_participant_id,
      contents: messageContentsFromText('Ordered more'),
      body_text: 'Ordered more',
    })
    await page.waitForFunction(() => document.querySelector('#thread-messages')?.textContent?.includes('Ordered more'), LIVE)
    assertEquals(await shownMessages(), ['We are low on gloves', 'Ordered more'])

    // Read as it arrived, so the bubble doesn't count the thread you're looking at
    await waitUntilRead(answer_id, sender_participant_id)
    assertEquals(await bubble(), null)

    // A message in another thread raises the bubble, and stays out of this one
    await startThread(colleague.employee_id, me.health_worker.employee_id, 'Can you cover Friday?')
    await waitForBubble('1')
    assertEquals(await shownMessages(), ['We are low on gloves', 'Ordered more'])

    // My own reply shows once, though it also arrives live
    await page.click('.ProseMirror')
    await page.keyboard.type('Thank you')
    await Promise.all([
      page.waitForResponse((response) => response.url().endsWith(`/app/messaging/threads/${thread_id}`) && response.status() === 201),
      page.keyboard.press('Enter'),
    ])
    await page.waitForFunction(() => !document.querySelector('#thread-messages')?.textContent?.includes('Sending'), LIVE)
    await new Promise((resolve) => setTimeout(resolve, 500))
    assertEquals(await shownMessages(), ['We are low on gloves', 'Ordered more', 'Thank you'])

    const sent = await db.selectFrom('messages').where('thread_id', '=', thread_id).select('body_text').orderBy('created_at').execute()
    assertEquals(sent.map(({ body_text }) => body_text), ['We are low on gloves', 'Ordered more', 'Thank you'])

    assertEquals(page_errors, [])
  })

  it('leaves a message unread in a thread left open in the background, and reads it when you come back', async () => {
    const { me, colleague, startThread } = await setUp()
    const { thread_id, recipient_participant_ids, sender_participant_id } = await startThread(
      me.health_worker.employee_id,
      colleague.employee_id,
      'We are low on gloves',
    )
    await goAndListen(`/app/messaging/threads/${thread_id}`)

    const other_tab = await browser.newPage()
    try {
      await other_tab.bringToFront()
      await page.waitForFunction(() => !document.hasFocus(), LIVE)
      const { id: answer_id } = await messages.send(db, {
        thread_id,
        sender_participant_id: recipient_participant_ids[0]!,
        contents: messageContentsFromText('Ordered more'),
        body_text: 'Ordered more',
      })
      await page.waitForFunction(() => document.querySelector('#thread-messages')?.textContent?.includes('Ordered more'), LIVE)
      await waitForBubble('1')
      // Long enough that reading it as it arrived would have happened
      await new Promise((resolve) => setTimeout(resolve, 500))
      assertEquals(await isRead(answer_id, sender_participant_id), false)

      await page.bringToFront()
      await waitForBubble(null)
      await waitUntilRead(answer_id, sender_participant_id)
    } finally {
      await other_tab.close()
    }
    assertEquals(page_errors, [])
  })

  // Forms are sent by static/scripts/general.js, which swaps the next page into the same document, so the
  // thread page that sending a draft lands on must still listen for its own thread
  it('shows replies live in a thread just started from a draft', async () => {
    const { me, colleague } = await setUp()
    const { organization_id } = await db.selectFrom('employment').where('id', '=', colleague.employee_id).select('organization_id').executeTakeFirstOrThrow()
    const { patient_id, patient_encounter_id } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
    // Only someone with access to the patient may start a thread about them
    await addEmployeeToEncounterForTest(db, { patient_encounter_id, employment_id: me.health_worker.employee_id })
    const draft_url = `/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`
    const draft = new FormData()
    draft.set('body', JSON.stringify(messageBodyFromText('')))
    draft.set('patient_id', patient_id)
    draft.set('action', 'save_draft')
    draft.set('targets.health_workers', JSON.stringify([{ target_type: 'employee', id: colleague.employee_id }]))
    await me.fetchOk(draft_url, { method: 'POST', body: draft }, { cancel_response_body: true })

    await goAndListen(draft_url)
    await page.waitForSelector('#message-editor .ProseMirror')
    await page.click('#message-editor .ProseMirror')
    await page.keyboard.type('Can you see this patient?')
    await page.evaluate(() => Object.assign(globalThis, { draft_document: true }))
    const thread_stream = page.waitForRequest((request) => request.url().includes('/app/messaging/events') && request.url().includes('open_thread_id='))
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('button[value="send_message"]')])
    assert(await page.evaluate(() => 'draft_document' in globalThis), 'the thread page is swapped into the draft page, as the bug needed')
    const thread_id = new URL(page.url()).pathname.split('/').at(-1)!
    assert((await thread_stream).url().includes(`open_thread_id=${thread_id}`))

    const { recipient_participant_id } = await db.selectFrom('message_thread_participants')
      .where('thread_id', '=', thread_id)
      .where('row_id', '=', colleague.employee_id)
      .select('id as recipient_participant_id')
      .executeTakeFirstOrThrow()
    await messages.send(db, {
      thread_id,
      sender_participant_id: recipient_participant_id,
      contents: messageContentsFromText('On my way'),
      body_text: 'On my way',
    })
    await page.waitForFunction(() => document.querySelector('#thread-messages')?.textContent?.includes('On my way'), LIVE)
    assertEquals(page_errors, [])
  })
  it('lowers the bubble on every open page when a thread is read on another, and raises it when marked unread', async () => {
    const { me, colleague, startThread } = await setUp()
    const { thread_id } = await startThread(colleague.employee_id, me.health_worker.employee_id, 'Can you cover Friday?')

    await goAndListen('/app/messaging')
    assertEquals(await bubble(), '1')

    // Read in another tab
    const other_tab = await browser.newPage()
    try {
      await other_tab.goto(`${route}/app/messaging/threads/${thread_id}`, { waitUntil: 'networkidle2' })
      await waitForBubble(null)
      await waitForRows(['Can you cover Friday?'])

      // Marked unread in the other tab's inbox
      await other_tab.goto(`${route}/app/messaging`, { waitUntil: 'networkidle2' })
      await other_tab.click(`a.thread-row[href="/app/messaging/threads/${thread_id}"] input[type="checkbox"]`)
      await Promise.all([
        other_tab.waitForResponse((response) => response.url().endsWith('/app/messaging/inbox') && response.ok()),
        other_tab.click('#inbox-mark_unread'),
      ])
      await waitForBubble('1')
      await waitForRows(['Can you cover Friday? (unread)'])
    } finally {
      await other_tab.close()
    }
    assertEquals(page_errors, [])
  })

  it("updates a patient thread's priority in the inbox, and the bubble's color, as the patient is triaged, without moving it", async () => {
    const { me, colleague, startThread, organization_id } = await setUp()
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
    await triageOn(db, encounter, 'Urgent', '(clinical_finding (snomed_concept "Bite - wound" "disorder"))')
    const { thread_id } = await message_threads.create(db, {
      sender: { table_name: 'employment', row_id: colleague.employee_id },
      recipients: [{ table_name: 'employment', row_id: me.health_worker.employee_id }],
      subject: { patient_id: encounter.patient_id },
      initial_message: { contents: messageContentsFromText('Thoughts on this patient?'), body_text: 'Thoughts on this patient?' },
    })
    // A newer thread above it, which a priority change mustn't reorder
    await startThread(me.health_worker.employee_id, colleague.employee_id, 'We are low on gloves')

    await goAndListen('/app/messaging')
    const patient_row = `a.thread-row[href="/app/messaging/threads/${thread_id}"]`
    const priority = () => page.$eval(patient_row, (row) => row.querySelector('.thread-preview')?.parentElement?.textContent ?? '')
    const waitForPriority = (text: string | null) =>
      page.waitForFunction(
        (selector, text) => {
          const shown = document.querySelector(selector)?.textContent ?? ''
          return text ? shown.includes(text) : !['Emergency', 'Very urgent', 'Urgent', 'Non-urgent'].some((p) => shown.includes(p))
        },
        LIVE,
        patient_row,
        text,
      )
    // The color of the patient's priority, or gray without one
    const waitForBubbleColor = (priority: Priority | null) =>
      page.waitForFunction(
        (selector, color) => !!document.querySelector(selector)?.classList.contains(color),
        LIVE,
        BUBBLE,
        priorityColors(priority).bg,
      )
    assert((await priority()).includes('Urgent'))
    await waitForBubbleColor('Urgent')

    const emergency = await triageOn(db, encounter, 'Emergency', '(clinical_finding (snomed_concept "Muscle weakness" "finding"))')
    await waitForPriority('Emergency')
    await waitForBubbleColor('Emergency')
    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/inbox-emergency.png` })
    assertEquals(await rows(), ['You: We are low on gloves', 'Thoughts on this patient? (unread)'])

    // Entered in error, the emergency no longer stands
    await markFindingEnteredInError(db, {
      patient_id: encounter.patient_id,
      patient_encounter_id: encounter.patient_encounter_id,
      employment_id: encounter.employee.employee_id,
      ...emergency,
    })
    await waitForPriority('Urgent')
    await waitForBubbleColor('Urgent')
    assert(!(await priority()).includes('Emergency'))

    // A closed encounter gives no priority
    await patient_encounters.close(db, { patient_encounter_id: encounter.patient_encounter_id })
    await waitForPriority(null)
    await waitForBubbleColor(null)
    assertEquals(await rows(), ['You: We are low on gloves', 'Thoughts on this patient? (unread)'])
    assertEquals(page_errors, [])
  })
})
