import { afterAll, before, describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import puppeteer, { type Browser, type Page } from 'puppeteer'
import db from '../../db/db.ts'
import { route } from '../_route.ts'
import waitUntilTestServerUp from '../_helpers/waitUntilTestServerUp.ts'
import { addTestEmployeeWithSession } from '../_helpers/employees.ts'
import { createTestOrganization } from '../_helpers/organizations.ts'
import { addEmployeeToEncounterForTest, insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from '../_helpers/workflows.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { markEnteredInError } from '../../db/models/patient_records_base.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import { priorityColors } from '../../shared/priorities.ts'
import { triageOn } from '../_helpers/triage.ts'
import { messageBodyFromText } from '../../shared/message_body.ts'
import generateUUID, { isUUID } from '../../util/uuid.ts'

type PostedMention = { type: string; attrs?: { kind?: string; id?: string; label?: string } }

function mentionsIn(page: Page): Promise<PostedMention[]> {
  return page.$eval('input[name="body"]', (input) => {
    const found: PostedMention[] = []
    const walk = (node: { type: string; attrs?: PostedMention['attrs']; content?: unknown[] }) => {
      if (node.type === 'mention') found.push(node)
      for (const child of node.content ?? []) walk(child as typeof node)
    }
    walk(JSON.parse((input as HTMLInputElement).value))
    return found
  })
}

describe('message editor', { sanitizeResources: false, sanitizeOps: false }, () => {
  let browser: Browser
  let page: Page
  const page_errors: string[] = []

  before(async () => {
    await waitUntilTestServerUp()
    browser = await puppeteer.launch({ args: ['--ignore-certificate-errors', '--no-sandbox'], headless: true })
    page = await browser.newPage()
    // Without it a headless browser never starts a drag the mouse makes
    await page.setDragInterception(true)
    await page.setViewport({ width: 1400, height: 1000 })
    page.on('pageerror', (error) => page_errors.push(String(error)))
  })

  afterAll(async () => {
    await browser?.close()
    await db.destroy()
  })

  it("mentions a patient's finding by typing @ and by dragging it from the drawer, and the thread shows both as chips", async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const sender = await addTestEmployeeWithSession(db, { role: 'nurse', specialty: 'Primary care', organization_id })
    const recipient = await addTestEmployeeWithSession(db, { role: 'doctor', organization_id })
    const { patient_id, patient_encounter_id, employee } = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(
      db,
      organization_id,
    )
    // Only someone with access to the patient may start a thread about them
    await addEmployeeToEncounterForTest(db, { patient_encounter_id, employment_id: sender.health_worker.employee_id })
    const muscle_weakness = await patient_findings.insertMany(db, {
      patient_id,
      patient_encounter_id,
      patient_encounter_employee_id: employee.patient_encounter_employee_id,
      employment_id: employee.employee_id,
      patient_age_determination: 'adult',
      procedure: {
        create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id,
      },
      findings: ['(clinical_finding (snomed_concept "Muscle weakness" "finding"))'],
    })

    const draft_url = `/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`
    const draft = new FormData()
    draft.set('body', JSON.stringify(messageBodyFromText('')))
    draft.set('patient_id', patient_id)
    draft.set('action', 'save_draft')
    draft.set('targets.health_workers', JSON.stringify([{ target_type: 'employee', id: recipient.health_worker.employee_id }]))
    await sender.fetchOk(draft_url, { method: 'POST', body: draft }, { cancel_response_body: true })

    const { hostname } = new URL(route)
    await page.setCookie(
      { name: 'session_id', value: sender.session_id, domain: hostname },
      { name: 'health_worker_id', value: sender.health_worker.id, domain: hostname },
    )
    await page.goto(`${route}${draft_url}`, { waitUntil: 'networkidle2' })
    await page.waitForSelector('#message-editor .ProseMirror')

    await page.click('#message-editor .ProseMirror')
    await page.keyboard.type('Please look at @musc')
    await page.waitForSelector('#mention-suggestions li')
    // The menu opens under the line being typed rather than over it
    const { caret_bottom, menu_top } = await page.evaluate(() => ({
      caret_bottom: globalThis.getSelection()!.getRangeAt(0).getBoundingClientRect().bottom,
      menu_top: document.querySelector('#mention-suggestions')!.getBoundingClientRect().top,
    }))
    assert(menu_top > caret_bottom, `expected the menu (top ${menu_top}) below the caret (bottom ${caret_bottom})`)
    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/mention-menu.png` })
    await page.keyboard.press('Enter')
    await page.keyboard.type('and ')

    // Dragged with the mouse, as a person would, so the chip's own press handling is part of it
    const chip = await page.$('#patient-drawer [draggable="true"]')
    const editor = await page.$('#message-editor .ProseMirror')
    assert(chip && editor, 'expected a draggable chip in the drawer and the editor')
    const chip_box = await chip.boundingBox()
    const editor_box = await editor.boundingBox()
    assert(chip_box && editor_box)
    // Puppeteer waits forever for a drag the page never starts, so give up after a while
    await Promise.race([
      page.mouse.dragAndDrop(
        { x: chip_box.x + chip_box.width / 2, y: chip_box.y + chip_box.height / 2 },
        { x: editor_box.x + editor_box.width - 10, y: editor_box.y + editor_box.height - 10 },
      ),
      new Promise((_, reject) => setTimeout(() => reject(new Error('the chip could not be dragged')), 5000)),
    ])

    // Clicking the chip, rather than dragging it, still opens its details
    await chip.click()
    await page.waitForSelector('[id^="headlessui-popover-panel"]', { timeout: 5000 })
    await page.keyboard.press('Escape')

    // Dropped below the text, the chip joins the end of the line rather than starting a new one
    const paragraphs = await page.$eval('input[name="body"]', (input) => JSON.parse((input as HTMLInputElement).value).content.length)
    assertEquals(paragraphs, 1)

    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/editor-chips.png` })

    const mentions = await mentionsIn(page)
    assertEquals(mentions.map(({ attrs }) => [attrs?.kind, attrs?.label]), [
      ['finding', 'Muscle weakness'],
      ['finding', 'Muscle weakness'],
    ])

    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2' }),
      page.click('button[value="send_message"]'),
    ])
    const thread_id = new URL(page.url()).pathname.split('/').at(-1)
    assert(isUUID(thread_id), page.url())

    const chips = await page.$$eval('#thread-messages .mention', (elements) => elements.map((element) => element.textContent))
    assertEquals(chips, ['Muscle weakness', 'Muscle weakness'])

    const { body_text } = await db.selectFrom('messages')
      .where('thread_id', '=', thread_id)
      .select('body_text')
      .executeTakeFirstOrThrow()
    assertEquals(body_text, 'Please look at @Muscle weakness and @Muscle weakness')

    // Mentions in your own message are solid white, to stand out on its indigo bubble
    const own_chip_classes = await page.$eval('#thread-messages .mention', (element) => element.className)
    assert(own_chip_classes.includes('bg-white'), own_chip_classes)
    // A chip in a message opens the finding's details, as those in the drawer do
    const openMessageChip = async () => {
      await page.waitForSelector('#thread-messages button.mention')
      await page.click('#thread-messages button.mention')
      await page.waitForSelector('.record-panel')
      const link = await page.$eval('.record-panel a', (a) => new URL((a as HTMLAnchorElement).href).searchParams.toString())
      return new URLSearchParams(link)
    }
    const message_link = await openMessageChip()
    assertEquals(message_link.get('patient_id'), patient_id)
    assertEquals(message_link.get('mention'), muscle_weakness.findings.find(() => true)!.id)
    assertEquals(message_link.get(`targets.employee.${employee.employee_id}`), 'true')
    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/thread-popover.png` })
    await page.keyboard.press('Escape')
    await page.waitForSelector('.record-panel', { hidden: true })
    // The patient's drawer shows who the thread is about, so the thread has no rows of its own for them
    assertEquals(await page.$('#thread-subject'), null)

    // The reply box sits at the bottom of the screen, without scrolling the page
    const composer = await page.$('#message-send-form')
    const composer_box = await composer?.boundingBox()
    assert(composer_box && composer_box.y + composer_box.height <= 1000, `expected the reply box on screen: ${JSON.stringify(composer_box)}`)

    // Enter sends, Shift+Enter breaks the line, and replies follow the first message, oldest first
    const reply_box = '#reply-editor .ProseMirror'
    // The editor mounts once the island loads, after the page itself
    await page.waitForSelector(reply_box)
    await page.click(reply_box)
    await page.keyboard.type('First reply')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Second reply,')
    await page.keyboard.down('Shift')
    await page.keyboard.press('Enter')
    await page.keyboard.up('Shift')
    await page.keyboard.type('on two lines')
    await page.keyboard.press('Enter')

    // A reply can @mention too, where Enter picks the suggestion rather than sending
    await page.keyboard.type('See @musc')
    await page.waitForSelector('#mention-suggestions li')
    await page.keyboard.press('Enter')
    await page.keyboard.type('and')

    // and a chip dragged from the drawer drops into it
    const reply_editor_box = await (await page.$(reply_box))?.boundingBox()
    const drawer_chip_box = await (await page.$('#patient-drawer [draggable="true"]'))?.boundingBox()
    assert(reply_editor_box && drawer_chip_box)
    await Promise.race([
      page.mouse.dragAndDrop(
        { x: drawer_chip_box.x + drawer_chip_box.width / 2, y: drawer_chip_box.y + drawer_chip_box.height / 2 },
        { x: reply_editor_box.x + reply_editor_box.width - 10, y: reply_editor_box.y + reply_editor_box.height / 2 },
      ),
      new Promise((_, reject) => setTimeout(() => reject(new Error('the chip could not be dragged to the reply')), 5000)),
    ])
    await page.click('#message-send-form button[type="submit"]')
    await page.waitForFunction(() => !document.querySelector('#thread-messages')?.textContent?.includes('Sending'))
    assertEquals(await page.$eval(reply_box, (element) => element.textContent), '')

    const bubbles = () => page.$$eval('#thread-messages .rounded-2xl', (elements) => elements.map((element) => element.textContent?.trim()))
    const expected = [
      'Please look at Muscle weakness and Muscle weakness',
      'First reply',
      'Second reply,\non two lines',
      'See Muscle weakness and Muscle weakness',
    ]
    assertEquals(await bubbles(), expected)
    assertEquals(await page.$$eval('#thread-messages .mention', (elements) => elements.length), 4)
    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/thread.png` })

    // The chips just sent open too, once the server has looked them up, and drag into another reply
    await page.waitForFunction(() => document.querySelectorAll('#thread-messages button.mention').length === 4)
    const message_chip_box = await (await page.$('#thread-messages button.mention'))?.boundingBox()
    const next_reply_box = await (await page.$(reply_box))?.boundingBox()
    assert(message_chip_box && next_reply_box)
    await Promise.race([
      page.mouse.dragAndDrop(
        { x: message_chip_box.x + message_chip_box.width / 2, y: message_chip_box.y + message_chip_box.height / 2 },
        { x: next_reply_box.x + next_reply_box.width - 10, y: next_reply_box.y + next_reply_box.height / 2 },
      ),
      new Promise((_, reject) => setTimeout(() => reject(new Error("the message's chip could not be dragged to the reply")), 5000)),
    ])
    assertEquals(await page.$$eval(`${reply_box} .mention`, (elements) => elements.length), 1)

    // They were saved, so they're there after a reload too
    await page.reload({ waitUntil: 'networkidle2' })
    assertEquals(await bubbles(), expected)

    // A finding later marked entered in error stays in the messages that link it, struck through
    const [finding] = muscle_weakness.findings
    assert(finding)
    await markEnteredInError(db, {
      patient_id,
      patient_encounter_id,
      employment_id: employee.employee_id,
      procedure_id: muscle_weakness.procedure_id,
      altered_record_ids: [finding.id],
    })
    await page.reload({ waitUntil: 'networkidle2' })
    const chip_states = await page.$$eval('#thread-messages .mention', (elements) => elements.map((element) => element.getAttribute('data-state')))
    assertEquals(chip_states, ['entered_in_error', 'entered_in_error', 'entered_in_error', 'entered_in_error'])
    assertEquals(await page.$eval('#thread-messages .mention', (element) => element.textContent), 'Muscle weaknessEntered in error')
    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/thread-entered-in-error.png` })

    // The recipient sees the same chips, tinted to suit the white bubbles of messages sent to them
    await page.setCookie(
      { name: 'session_id', value: recipient.session_id, domain: hostname },
      { name: 'health_worker_id', value: recipient.health_worker.id, domain: hostname },
    )
    await page.reload({ waitUntil: 'networkidle2' })
    const recipient_chip_classes = await page.$eval('#thread-messages .mention', (element) => element.className)
    assert(recipient_chip_classes.includes('bg-gray-100'), recipient_chip_classes)
    // Its details still open, for whoever it was sent to
    await openMessageChip()
    assert((await page.$eval('.record-panel', (panel) => panel.textContent))?.includes('Entered in error'))
    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/thread-recipient.png` })
    await page.setCookie(
      { name: 'session_id', value: sender.session_id, domain: hostname },
      { name: 'health_worker_id', value: sender.health_worker.id, domain: hostname },
    )

    // On a phone the app's icon bar stays at the bottom, below the reply box
    await page.setViewport({ width: 390, height: 844 })
    await page.reload({ waitUntil: 'networkidle2' })
    const phone_reply_box = await (await page.$('#message-send-form'))?.boundingBox()
    const icon_bar = await page.$$eval('nav', (navs) =>
      navs.filter((nav) => nav.textContent?.includes('Emergency') && nav.getBoundingClientRect().height)
        .map((nav) => nav.getBoundingClientRect().toJSON() as DOMRect))
    const icon_bar_box = icon_bar.find(() => true)
    assert(phone_reply_box && icon_bar_box, 'expected the reply box and the icon bar on a phone')
    assert(
      icon_bar_box.y >= phone_reply_box.y + phone_reply_box.height,
      `icon bar at ${icon_bar_box.y}, reply box ends ${phone_reply_box.y + phone_reply_box.height}`,
    )
    assert(icon_bar_box.y + icon_bar_box.height <= 844 + 1, `expected the icon bar on screen: ${JSON.stringify(icon_bar_box)}`)
    if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/thread-mobile.png` })

    // The back button returns to the inbox
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('#header-back')])
    assertEquals(new URL(page.url()).pathname, '/app/messaging')

    assertEquals(page_errors, [])
  })

  it("shows a finding's priority, record date and a Message button when its chip is clicked, whoever recorded it", async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const me = await addTestEmployeeWithSession(db, { role: 'nurse', specialty: 'Primary care', organization_id })
    const employment_id = me.health_worker.employee_id
    const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(db, organization_id)
    const { patient_id, patient_encounter_id, employee: colleague } = encounter
    await addEmployeeToEncounterForTest(db, { patient_encounter_id, employment_id })
    const { id: patient_encounter_employee_id } = await db.selectFrom('patient_encounter_employees')
      .where('patient_encounter_id', '=', patient_encounter_id)
      .where('employment_id', '=', employment_id)
      .select('id')
      .executeTakeFirstOrThrow()

    await triageOn(db, encounter, 'Very urgent', '(clinical_finding (snomed_concept "Chest pain" "finding"))')
    const mine = { ...encounter, employee: { ...colleague, patient_encounter_employee_id, employee_id: employment_id } }
    await triageOn(db, mine, 'Emergency', '(clinical_finding (snomed_concept "Muscle weakness" "finding"))')

    const { hostname } = new URL(route)
    await page.setCookie(
      { name: 'session_id', value: me.session_id, domain: hostname },
      { name: 'health_worker_id', value: me.health_worker.id, domain: hostname },
    )
    await page.setViewport({ width: 1400, height: 1000 })
    const drafts_url = `/app/organizations/${organization_id}/messaging/drafts/`
    await page.goto(`${route}${drafts_url}${generateUUID()}?patient_id=${patient_id}`, { waitUntil: 'networkidle2' })

    const openPanel = async (chip_id: string) => {
      await page.click(`#patient-drawer #${chip_id} button`)
      await page.waitForSelector('.record-panel')
      if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/${chip_id}.png` })
      if (Deno.env.get('SCREENSHOT_DIR')) await (await page.$('.record-panel'))?.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/${chip_id}-panel.png` })
      const panel = await page.$eval('.record-panel', (element) => ({
        text: element.textContent ?? '',
        badge_classes: element.querySelector('.rounded-full')?.className ?? '',
      }))
      await page.keyboard.press('Escape')
      await page.waitForSelector('.record-panel', { hidden: true })
      return panel
    }

    const theirs = await openPanel('record-chip-chest-pain')
    assert(theirs.badge_classes.includes(priorityColors('Very urgent').text), theirs.badge_classes)
    assert(/[A-Z][a-z]{2}\s\d{1,2}, \d{4}, \d{1,2}:\d{2}\s[AP]M/.test(theirs.text), theirs.text)

    const own = await openPanel('record-chip-muscle-weakness')
    assert(own.badge_classes.includes(priorityColors('Emergency').text), own.badge_classes)

    // Message starts a draft about the same patient that mentions the finding, to whoever recorded it.
    // Your own finding leaves the recipient to pick, as you can't message yourself.
    const draftFrom = async (chip_id: string) => {
      await page.click(`#patient-drawer #${chip_id} button`)
      const message_link = await page.waitForSelector('.record-panel a')
      await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), message_link!.click()])
      await page.waitForSelector('#message-editor .ProseMirror')
      if (Deno.env.get('SCREENSHOT_DIR')) await page.screenshot({ path: `${Deno.env.get('SCREENSHOT_DIR')}/draft-from-${chip_id}.png` })
      const fieldValue = (name: string) => page.$eval(`[name="${name}"]`, (input) => (input as HTMLInputElement).value).catch(() => null)
      return {
        patient_id: await fieldValue('patient_id'),
        mentions: (await mentionsIn(page)).map(({ attrs }) => attrs?.label),
        recipients: JSON.parse(await fieldValue('targets.health_workers') || '[]').map(({ id }: { id: string }) => id),
      }
    }
    assertEquals(await draftFrom('record-chip-chest-pain'), { patient_id, mentions: ['Chest pain'], recipients: [colleague.employee_id] })
    assertEquals(await draftFrom('record-chip-muscle-weakness'), { patient_id, mentions: ['Muscle weakness'], recipients: [] })

    // Outside of messaging, the same chip keeps the app's usual details
    const encounter_url = `/app/organizations/${organization_id}/patients/${patient_id}/open_encounter`
    await me.fetchOk(`${encounter_url}/start-workflow/triage`, { method: 'POST' }, { cancel_response_body: true })
    await page.goto(`${route}${encounter_url}/triage/warning_signs`, { waitUntil: 'networkidle2' })
    const in_triage = await openPanel('record-chip-chest-pain')
    assert(in_triage.text.includes('Priority: Very urgent'), in_triage.text)
    assertEquals(in_triage.badge_classes, '')
    assertEquals(page_errors, [])
  })

  it('shows a saved draft at its full size before the editor starts, so the form does not jump when the page loads', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const sender = await addTestEmployeeWithSession(db, { role: 'nurse', organization_id })
    const draft_url = `/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`
    const paragraph = (...content: unknown[]) => ({ type: 'paragraph', content })
    const draft = new FormData()
    draft.set(
      'body',
      JSON.stringify({
        type: 'doc',
        content: [
          paragraph({ type: 'text', text: 'Please  review ' }, { type: 'text', text: 'today', marks: [{ type: 'bold' }] }),
          { type: 'paragraph' },
          paragraph({ type: 'mention', attrs: { kind: 'finding', id: generateUUID(), label: 'Muscle weakness' } }),
          ...Array.from({ length: 6 }, (_, i) => paragraph({ type: 'text', text: `Line ${i}` })),
          { type: 'bulletList', content: ['One', 'Two'].map((text) => ({ type: 'listItem', content: [paragraph({ type: 'text', text })] })) },
        ],
      }),
    )
    draft.set('priority', 'Non-urgent')
    draft.set('action', 'save_draft')
    await sender.fetchOk(draft_url, { method: 'POST', body: draft }, { cancel_response_body: true })

    const context = await browser.createBrowserContext()
    const { hostname } = new URL(route)
    await context.setCookie(
      { name: 'session_id', value: sender.session_id, domain: hostname },
      { name: 'health_worker_id', value: sender.health_worker.id, domain: hostname },
    )

    async function openDraft({ javascript }: { javascript: boolean }) {
      const page = await context.newPage()
      await page.setJavaScriptEnabled(javascript)
      await page.goto(`${route}${draft_url}`, { waitUntil: 'networkidle2' })
      const body = await page.waitForSelector(javascript ? '#message-editor .ProseMirror' : '#message-editor-preview')
      const shown = await body!.evaluate((element) => ({
        height: element.getBoundingClientRect().height,
        // The editor breaks lines with paragraphs, and the server's view with line breaks
        text: element.textContent!.replaceAll('\n', ''),
      }))
      return { shown, has_preview: !!(await page.$('#message-editor-preview')) }
    }

    const server_rendered = await openDraft({ javascript: false })
    const with_editor = await openDraft({ javascript: true })
    assertEquals(server_rendered.shown, with_editor.shown)
    assert(server_rendered.shown.height > 200, 'Expected a draft taller than the smallest editor')
    assertEquals(with_editor.has_preview, false)
    await context.close()
  })
})
