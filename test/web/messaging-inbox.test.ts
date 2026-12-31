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
import { message_drafts } from '../../db/models/message_drafts.ts'
import { triageOn } from '../_helpers/triage.ts'
import { addEmployeeToEncounterForTest, insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from '../_helpers/workflows.ts'
import { messageBodyFromText } from '../../shared/message_body.ts'
import generateUUID from '../../util/uuid.ts'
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

  it('lists your saved drafts under Drafts, each opening where you left off, until sent', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const me = await addTestEmployeeWithSession(db, { role: 'nurse', specialty: 'Primary care', organization_id })
    const colleague = await addTestEmployee(db, { role: 'doctor', organization_id })
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
    const { patient_id, patient_encounter_id } = encounter
    await addEmployeeToEncounterForTest(db, { patient_encounter_id, employment_id: me.health_worker.employee_id })
    await triageOn(db, encounter, 'Very urgent', '(clinical_finding (snomed_concept "Chest pain" "finding"))')
    const { name: patient_name } = await db.selectFrom('patients').where('id', '=', patient_id).select('name').executeTakeFirstOrThrow()
    // Someone else's draft is theirs alone
    await message_drafts.save(db, {
      message_draft_id: generateUUID(),
      employment_id: colleague.employee_id,
      body: messageBodyFromText('Not for you'),
      priority: 'Urgent',
    })
    // Picking a patient saves a draft before anything is written in it
    await message_drafts.save(db, { message_draft_id: generateUUID(), employment_id: me.health_worker.employee_id, body: messageBodyFromText(''), patient_id })

    const { hostname } = new URL(route)
    await page.setCookie(
      { name: 'session_id', value: me.session_id, domain: hostname },
      { name: 'health_worker_id', value: me.health_worker.id, domain: hostname },
    )
    const draft_path = `/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`
    await page.goto(`${route}${draft_path}?patient_id=${patient_id}&targets.employee.${colleague.employee_id}=true`, { waitUntil: 'networkidle2' })
    const editor = '#message-editor .ProseMirror'
    await page.waitForSelector(editor)
    await page.click(editor)
    await page.keyboard.type('Can you see this patient?')
    await Promise.all([
      page.waitForResponse((response) => response.request().method() === 'GET' && new URL(response.url()).pathname === draft_path && response.ok()),
      page.click('#message-draft-save'),
    ])

    const drafts = () =>
      page.$$eval('a.draft-row', (rows) =>
        rows.map((row) => ({
          to: row.querySelector('.thread-with')?.textContent,
          patient: row.querySelector('.thread-patient')?.textContent,
          preview: row.querySelector('.thread-preview')?.textContent,
          very_urgent: !!row.textContent?.replace(/\s/g, ' ').includes('Very urgent'),
        })))
    await page.goto(`${route}/app/messaging`, { waitUntil: 'networkidle2' })
    assertEquals(await page.$eval('#messages-tab-drafts', (tab) => tab.textContent), 'Drafts2')
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('#messages-tab-drafts')])
    const blank = { to: 'No recipients yet', patient: `Patient:${patient_name}`, preview: 'Empty message', very_urgent: true }
    assertEquals(await drafts(), [
      { ...blank, to: `Dr. ${colleague.name}`, preview: 'Can you see this patient?' },
      blank,
    ])
    if (Deno.env.get('SCREENSHOT_DIR')) {
      await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/drafts.png` })
      await page.setViewport({ width: 375, height: 812 })
      await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/drafts-phone.png` })
      await page.setViewport({ width: 1400, height: 1000 })
    }

    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click(`a.draft-row[href="${draft_path}"]`)])
    await page.waitForSelector(editor)
    assertEquals(await page.$eval(editor, (element) => element.textContent), 'Can you see this patient?')

    // Once sent it's a conversation rather than a draft
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('button[value="send_message"]')])
    await page.goto(`${route}/app/messaging?view=drafts`, { waitUntil: 'networkidle2' })
    assertEquals(await drafts(), [blank])
    assertEquals(page_errors, [])
  })

  it('saves a draft as you write it and as you leave, not once sent, and deletes those you select', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const me = await addTestEmployeeWithSession(db, { role: 'nurse', specialty: 'Primary care', organization_id })
    const colleague = await addTestEmployeeWithSession(db, { role: 'doctor', organization_id })
    const { hostname } = new URL(route)
    await page.setCookie(
      { name: 'session_id', value: me.session_id, domain: hostname },
      { name: 'health_worker_id', value: me.health_worker.id, domain: hostname },
    )
    const editor = '#message-editor .ProseMirror'
    async function write(text: string) {
      const draft_id = generateUUID()
      const path = `/app/organizations/${organization_id}/messaging/drafts/${draft_id}`
      await page.goto(`${route}${path}?targets.employee.${colleague.health_worker.employee_id}=true`, { waitUntil: 'networkidle2' })
      await page.waitForSelector(editor)
      await page.click(editor)
      if (text) await page.keyboard.type(text)
      return { draft_id, path }
    }
    const waitUntilSaved = () => page.waitForFunction(() => document.querySelector('#draft-autosave-status')?.textContent === 'Saved to drafts')
    const saved = async (draft_id: string) => (await db.selectFrom('message_drafts').where('id', '=', draft_id).select('body').executeTakeFirst())?.body
    const previews = () => page.$$eval('a.draft-row .thread-preview', (elements) => elements.map((element) => element.textContent))
    const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

    // Opened and clicked in, but not written in
    const untouched = await write('')
    await pause(2500)
    assertEquals(await saved(untouched.draft_id), undefined)

    const written = await write('Saved while writing')
    await waitUntilSaved()
    assert(JSON.stringify(await saved(written.draft_id)).includes('Saved while writing'))
    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/draft-autosaved.png` })

    // Left straight after typing, before the next save was due
    const left = await write('Saved on leaving')
    await page.goto(`${route}/app/messaging`, { waitUntil: 'networkidle2' })
    assert(JSON.stringify(await saved(left.draft_id)).includes('Saved on leaving'))

    // The page has a back button for phones and one for wider screens
    const clickBack = async () => {
      for (const back of await page.$$('#header-back')) if (await back.boundingBox()) return back.click()
    }
    // The back button goes to the drafts, showing what was typed just before
    for (const text of ['Back 1', 'Back 2', 'Back 3', 'Back 4', 'Back 5']) {
      const { draft_id } = await write(text)
      await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), clickBack()])
      assertEquals(new URL(page.url()).search, '?view=drafts')
      assert((await previews()).includes(text), `${text} isn't listed: ${await previews()}`)
      await db.deleteFrom('message_drafts').where('id', '=', draft_id).execute()
    }

    // A sent message leaves no draft behind, even with a save on its way
    const sent = await write('Sent straight away')
    await page.evaluate(() => {
      const radios = [...document.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
      radios.find((radio) => radio.textContent === 'No patient')!.click()
    })
    await page.waitForSelector('[name="priority"]')
    await page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith(sent.path))
    await Promise.all([page.waitForSelector('#thread-messages'), page.click('button[value="send_message"]')])
    await pause(2500)
    assertEquals(await saved(sent.draft_id), undefined)

    // Someone else can neither open a draft nor save over it
    for (const init of [undefined, { method: 'POST', body: new URLSearchParams({ action: 'autosave' }) }]) {
      const response = await colleague.fetch(written.path, init)
      await response.body?.cancel()
      assertEquals(response.status, 404)
    }
    const others = await colleague.fetch('/app/messaging/drafts', {
      method: 'POST',
      body: new URLSearchParams({ action: 'delete', draft_ids: JSON.stringify([written.draft_id]) }),
    })
    await others.body?.cancel()
    assert(await saved(written.draft_id), 'only yours are deleted')

    await page.goto(`${route}/app/messaging?view=drafts`, { waitUntil: 'networkidle2' })
    assertEquals(await previews(), ['Saved on leaving', 'Saved while writing'])
    await page.click('a.draft-row input[type="checkbox"]')
    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/drafts-delete.png` })
    // Asked first, and nothing else on the page can be used until it's answered
    const modal = '#drafts-delete-modal'
    await page.click('#drafts-delete')
    await page.waitForSelector(modal)
    await pause(400)
    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/drafts-delete-modal.png` })
    await page.keyboard.press('Escape')
    for (const selector of ['#messages-tab-inbox', 'a.draft-row', 'a[title="New message"]', 'a[href="/app/calendar"]']) {
      const box = await (await page.$(selector))?.boundingBox()
      assert(box, selector)
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    }
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab')
      assert(await page.evaluate((modal) => !!document.activeElement?.closest('[role="dialog"]')?.querySelector(modal), modal), 'focus stays in the modal')
    }
    await pause(400)
    assertEquals(new URL(page.url()).search, '?view=drafts')
    assert(await page.$(modal), 'still asking')

    const clickInModal = (text: string) =>
      page.$$eval(`${modal} button`, (buttons, text) => buttons.find((button) => button.textContent === text)!.click(), text)
    await clickInModal('Cancel')
    await page.waitForSelector(modal, { hidden: true })
    assertEquals(await previews(), ['Saved on leaving', 'Saved while writing'])

    await page.click('#drafts-delete')
    await page.waitForSelector(modal)
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), clickInModal('Delete')])
    assertEquals(await previews(), ['Saved while writing'])
    assertEquals(await page.$eval('#messages-tab-drafts', (tab) => tab.textContent), 'Drafts1')
    assertEquals(page_errors, [])
  })
})
