import { afterAll, afterEach, before, describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import puppeteer, { type Browser, type Page } from 'puppeteer'
import db from '../../../../../db/db.ts'
import { events } from '../../../../../db/models/events.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { route } from '../../../../_route.ts'
import { setupConsultation } from './_setup.ts'

const COUGH = '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Cough" "finding"))'

describe('the consultation in the browser', () => {
  let browser: Browser
  let page: Page

  before(async () => {
    await waitUntilTestServerUp()
    await events.initializeAllProcessedPubSub()
    browser = await puppeteer.launch({ args: ['--ignore-certificate-errors', '--no-sandbox'], headless: true })
  })

  afterEach(async () => {
    await page?.close()
  })

  afterAll(async () => {
    await browser?.close()
    await events.closeAllProcessedPubSub({ graceful: false })
    await db.destroy()
  })

  async function open(consultation: Awaited<ReturnType<typeof setupConsultation>>, step: string) {
    const { shcp, consultationRoute } = consultation
    page = await browser.newPage()
    await page.setViewport({ width: 390, height: 844 })
    await page.setCookie(
      { name: 'session_id', value: shcp.session_id, url: route },
      { name: 'health_worker_id', value: shcp.health_worker.id, url: route },
    )
    await page.goto(`${route}${consultationRoute(step)}`, { waitUntil: 'networkidle0' })
  }

  // Once it is still, as sheets and modals slide into view
  function click(selector: string) {
    return page.locator(selector).click()
  }

  async function clickThrough(selector: string) {
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), click(selector)])
  }

  // Chooses a radio button by the label it is within
  async function choose(name: string, value: string) {
    await page.waitForSelector(`input[name="${name}"][value="${value}"]`)
    await page.$eval(`input[name="${name}"][value="${value}"]`, (input) => (input as HTMLInputElement).click())
  }

  async function searchFor(placeholder: string, search: string, name: string) {
    await page.waitForSelector(`input[placeholder="${placeholder}"]`, { visible: true })
    await page.type(`input[placeholder="${placeholder}"]`, search)
    await click(`::-p-xpath(//button[contains(@class, "search-modal-result")][span[1][normalize-space()="${name}"]])`)
  }

  function textOf(selector: string) {
    return page.$eval(selector, (element) => element.textContent)
  }

  function warningShown() {
    return page.waitForFunction(() => document.body.textContent?.includes('Sample data only'))
  }

  it('adds a diagnosis with evidence, then raises its certainty', async () => {
    const consultation = await setupConsultation()
    await consultation.postClinicalFinding({ s_expression: COUGH, priority_level: null })
    await open(consultation, 'diagnoses')
    await click('#add-diagnosis')
    await searchFor('Search diagnoses', 'asthma', 'Asthma')
    await choose('certainty', 'possible')
    await click('::-p-xpath(//label[contains(@class, "evidence-option")][.//span[normalize-space()="Cough"]])')
    await clickThrough('#diagnosis-modal-save')
    assert((await textOf('.record-row')).includes('Cough'))

    await clickThrough('.record-row')
    await clickThrough('#edit-diagnosis')
    await choose('certainty', 'definite')
    await clickThrough('#diagnosis-modal-save')
    assertEquals(await textOf('.record-row s'), 'Possible')
    assertEquals(await textOf('.record-row span.certainty-pill'), 'Definite')
  })

  it('fills in a prescription and each type of order', async () => {
    const consultation = await setupConsultation()
    await open(consultation, 'prescriptions')
    await click('#add-prescription')
    await searchFor('Search medications', 'amox', 'Amoxicillin')
    await page.waitForSelector('#prescription-form-form')
    await page.select('#prescription-form-form', 'Capsule')
    await page.waitForSelector('#prescription-form-strength')
    await page.select('#prescription-form-strength', '500 mg')
    await page.type('#prescription-schedule-0-dosage', '1')
    await page.select('#prescription-schedule-0-frequency', 'tds')
    await page.type('#prescription-schedule-0-duration', '5')
    await clickThrough('#prescription-modal-save')
    await warningShown()

    await page.goto(`${route}${consultation.consultationRoute('orders')}`, { waitUntil: 'networkidle0' })
    await click('#add-order')
    await click('#add-order-laboratory')
    await searchFor('Search laboratory tests', 'sputum', 'Sputum GeneXpert MTB/RIF')
    await choose('priority', 'Urgent')
    await clickThrough('#order-modal-save')
    await warningShown()

    await click('#add-order')
    await click('#add-order-diagnostic_test')
    await searchFor('Search diagnostic tests', 'chest', 'Chest X-ray')
    await page.waitForSelector('#order-form-body-site')
    await clickThrough('#order-modal-save')
    await warningShown()

    await click('#add-order')
    await click('#add-order-regime')
    await searchFor('Search regimes and therapies', 'para', 'Paracetamol 1 g')
    await page.waitForSelector('#order-form-duration')
    await page.type('#order-form-duration', '3')
    await clickThrough('#order-modal-save')
    await warningShown()
  })

  it('finds who to ask, calls them, and closes with their advice', async () => {
    const consultation = await setupConsultation()
    await consultation.completeStepsBefore('request_review')
    await open(consultation, 'request_review')
    const search = 'input[placeholder="Search people, facilities or specialties"]'
    await page.type(search, 'pulm')
    await click('#reviewers-tab-specialties')
    await click('.specialty-result')
    // Submits nothing, or the step would be skipped
    await page.focus(search)
    await page.keyboard.press('Enter')
    await clickThrough('#reviewer-results .reviewer-card')
    assert(page.url().includes('/request_review/'))

    await click('#request-review')
    await clickThrough('#review-type-urgent_video_call')
    await page.type('textarea[name=reason]', 'Suspected pulmonary TB')
    await clickThrough('#consultation-submit')
    assertEquals(await page.$('#join-call'), null)

    // Once answered, without anything being done
    await page.waitForSelector('#join-call', { timeout: 25000 })
    await clickThrough('#join-call')
    await clickThrough('#consultation-submit')
    assert(new URL(page.url()).pathname.endsWith('/close_visit'))
    assert((await textOf('#discharge-advice')).includes('Come back in 1 week.'))
    await clickThrough('#consultation-submit')
    assert(new URL(page.url()).pathname.endsWith('/waiting_room'))
  })

  it('refers in person with an appointment', async () => {
    const consultation = await setupConsultation()
    await consultation.completeStepsBefore('request_review')
    await open(consultation, 'request_review/ask?type=in_person&reviewer_id=e0000000-0000-4000-8000-000000000002')
    await choose('priority', 'Non-urgent')
    await page.type('textarea[name=reason]', 'Suspected pulmonary TB')
    await click('#choose-appointment')
    await clickThrough('#appointment-book')
    await choose('time', '10:30')
    await clickThrough('#consultation-submit')
    assert((await textOf('#review-outcome')).includes(', 10:30'))
  })

  it('moves the patient to the waiting room while a scheduled call is unconfirmed', async () => {
    const consultation = await setupConsultation()
    const query = new URLSearchParams({
      type: 'scheduled_video_call',
      reviewer_id: 'e0000000-0000-4000-8000-000000000003',
      sent_at: new Date().toISOString(),
      slot: '2026-12-21T10:30',
    })
    await open(consultation, `request_review?${query}`)
    await click('#move-to-waiting-room')
    await page.waitForFunction(() => location.pathname.endsWith('/waiting_room'))
    await page.waitForFunction(() => document.body.textContent?.includes('has been moved to the waiting room'))
  })
})
