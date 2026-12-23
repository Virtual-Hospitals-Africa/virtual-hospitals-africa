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

describe('inbox', { sanitizeResources: false, sanitizeOps: false }, () => {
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

  it('marks selected threads read and unread, archives them from your inbox only, and reads a thread you open', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const me = await addTestEmployeeWithSession(db, { role: 'nurse', specialty: 'Primary care', organization_id })
    const colleague = await addTestEmployee(db, { role: 'doctor', organization_id })
    const { thread_id, recipient_participant_ids } = await message_threads.create(db, {
      sender: { table_name: 'employment', row_id: me.health_worker.employee_id },
      recipients: [{ table_name: 'employment', row_id: colleague.employee_id }],
      subject: { manual_priority: 'Urgent' },
      initial_message: { contents: messageContentsFromText('We are low on gloves'), body_text: 'We are low on gloves' },
    })
    const [colleague_participant_id] = recipient_participant_ids
    assert(colleague_participant_id)
    // The colleague answers, so the thread is unread for me
    await messages.send(db, {
      thread_id,
      sender_participant_id: colleague_participant_id,
      contents: messageContentsFromText('Ordered more'),
      body_text: 'Ordered more',
    })

    const { hostname } = new URL(route)
    await page.setCookie(
      { name: 'session_id', value: me.session_id, domain: hostname },
      { name: 'health_worker_id', value: me.health_worker.id, domain: hostname },
    )
    const row = `a.thread-row[href="/app/messaging/threads/${thread_id}"]`
    const isUnread = () => page.$eval(row, (element) => element.classList.contains('unread'))
    const buttonsDisabled = () =>
      page.$$eval('#inbox-archive, #inbox-mark_read, #inbox-mark_unread', (buttons) => buttons.map((button) => (button as HTMLButtonElement).disabled))
    async function act(button: string) {
      await Promise.all([
        page.waitForResponse((response) => response.url().endsWith('/app/messaging/inbox') && response.ok()),
        page.click(button),
      ])
    }

    await page.goto(`${route}/app/messaging`, { waitUntil: 'networkidle2' })
    assert(await isUnread(), 'unread once the colleague answers')
    assertEquals(await buttonsDisabled(), [true, true, true])

    // Ticking a thread selects it without opening it
    await page.click(`${row} input[type="checkbox"]`)
    assertEquals(new URL(page.url()).pathname, '/app/messaging')
    assertEquals(await buttonsDisabled(), [false, false, false])

    await act('#inbox-mark_read')
    assertEquals(await isUnread(), false)
    await page.reload({ waitUntil: 'networkidle2' })
    assertEquals(await isUnread(), false)

    await page.click(`${row} input[type="checkbox"]`)
    await act('#inbox-mark_unread')
    assert(await isUnread(), 'unread once marked unread')

    // Opening the thread reads it
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click(row)])
    await page.goto(`${route}/app/messaging`, { waitUntil: 'networkidle2' })
    assertEquals(await isUnread(), false)

    await page.click(`${row} input[type="checkbox"]`)
    await act('#inbox-archive')
    assertEquals(await page.$(row), null)
    await page.reload({ waitUntil: 'networkidle2' })
    assertEquals(await page.$(row), null)

    // The Archived tab lists it, and moves it back to the inbox
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('#messages-tab-archived')])
    assert(await page.$(row), 'listed under Archived')
    assertEquals(await page.$('#inbox-archive'), null)
    await page.click(`${row} input[type="checkbox"]`)
    await act('#inbox-unarchive')
    assertEquals(await page.$(row), null)
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('#messages-tab-inbox')])
    assert(await page.$(row), 'back in the inbox')

    // Archived again, to check it was archived for me alone
    await page.click(`${row} input[type="checkbox"]`)
    await act('#inbox-archive')

    // Only from my inbox: the colleague is still in the thread
    const { archived_at } = await db.selectFrom('message_thread_participants')
      .where('id', '=', colleague_participant_id)
      .select('archived_at')
      .executeTakeFirstOrThrow()
    assertEquals(archived_at, null)

    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/inbox.png` })
    assertEquals(page_errors, [])
  })
})
