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

describe('live thread', { sanitizeResources: false, sanitizeOps: false }, () => {
  let browser: Browser
  let page: Page
  const page_errors: string[] = []

  before(async () => {
    await waitUntilTestServerUp()
    browser = await puppeteer.launch({ args: ['--ignore-certificate-errors', '--no-sandbox'], headless: true })
    page = await browser.newPage()
    await page.setViewport({ width: 1400, height: 1000 })
    page.on('pageerror', (error) => page_errors.push(String(error)))
  })

  afterAll(async () => {
    await browser?.close()
    await db.destroy()
  })

  it("shows a colleague's message as it's sent, reads it, and shows your own reply once", async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const me = await addTestEmployeeWithSession(db, { role: 'nurse', specialty: 'Primary care', organization_id })
    const colleague = await addTestEmployee(db, { role: 'doctor', organization_id })
    const { thread_id, recipient_participant_ids, sender_participant_id } = await message_threads.create(db, {
      sender: { table_name: 'employment', row_id: me.health_worker.employee_id },
      recipients: [{ table_name: 'employment', row_id: colleague.employee_id }],
      subject: { manual_priority: 'Urgent' },
      initial_message: { contents: messageContentsFromText('We are low on gloves'), body_text: 'We are low on gloves' },
    })
    const [colleague_participant_id] = recipient_participant_ids
    assert(colleague_participant_id)

    const { hostname } = new URL(route)
    await page.setCookie(
      { name: 'session_id', value: me.session_id, domain: hostname },
      { name: 'health_worker_id', value: me.health_worker.id, domain: hostname },
    )
    const listening = page.waitForResponse((response) => response.url().includes(`/app/messaging/threads/${thread_id}/events`))
    await page.goto(`${route}/app/messaging/threads/${thread_id}`, { waitUntil: 'domcontentloaded' })
    assertEquals((await listening).headers()['content-type'], 'text/event-stream')

    const shownMessages = () => page.$$eval('#thread-messages .rounded-2xl', (bubbles) => bubbles.map((bubble) => bubble.textContent?.trim()))

    // The colleague answers while the thread is open
    const { id: answer_id } = await messages.send(db, {
      thread_id,
      sender_participant_id: colleague_participant_id,
      contents: messageContentsFromText('Ordered more'),
      body_text: 'Ordered more',
    })
    await page.waitForFunction(() => document.querySelector('#thread-messages')?.textContent?.includes('Ordered more'), { timeout: 5000 })
    assertEquals(await shownMessages(), ['We are low on gloves', 'Ordered more'])

    // Seen as it arrived, so the thread isn't unread in the inbox
    const read = await db.selectFrom('message_reads')
      .where('message_id', '=', answer_id)
      .where('participant_id', '=', sender_participant_id)
      .select('id')
      .executeTakeFirst()
    assert(read, 'read by me as it arrived')

    // My own reply shows once, though it also arrives live
    await page.click('#thread-messages ~ * .ProseMirror, .ProseMirror')
    await page.keyboard.type('Thank you')
    await Promise.all([
      page.waitForResponse((response) => response.url().endsWith(`/app/messaging/threads/${thread_id}`) && response.status() === 201),
      page.keyboard.press('Enter'),
    ])
    await page.waitForFunction(() => !document.querySelector('#thread-messages')?.textContent?.includes('Sending'), { timeout: 5000 })
    await new Promise((resolve) => setTimeout(resolve, 500))
    assertEquals(await shownMessages(), ['We are low on gloves', 'Ordered more', 'Thank you'])

    const sent = await db.selectFrom('messages').where('thread_id', '=', thread_id).select('body_text').orderBy('created_at').execute()
    assertEquals(sent.map(({ body_text }) => body_text), ['We are low on gloves', 'Ordered more', 'Thank you'])

    assertEquals(page_errors, [])
  })
})
