import { afterAll, afterEach, before, describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import puppeteer, { type Browser, type Page } from 'puppeteer'
import db from '../../../../../db/db.ts'
import { events } from '../../../../../db/models/events.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { route } from '../../../../_route.ts'
import { setupConsultation } from './_setup.ts'

describe('adding findings to a consultation in the browser', () => {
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

  async function openFindings(viewport = { width: 390, height: 844 }) {
    const { shcp, consultationRoute } = await setupConsultation()
    page = await browser.newPage()
    await page.setViewport(viewport)
    await page.setCookie(
      { name: 'session_id', value: shcp.session_id, url: route },
      { name: 'health_worker_id', value: shcp.health_worker.id, url: route },
    )
    await page.goto(`${route}${consultationRoute('findings')}`, { waitUntil: 'networkidle0' })
  }

  async function choose(search: string, name: string) {
    await page.click('#add-finding')
    await page.waitForSelector('input[placeholder="Search findings"]')
    await page.type('input[placeholder="Search findings"]', search)
    const result = await page.waitForSelector(`::-p-xpath(//button[contains(@class, "search-modal-result")][span[1][normalize-space()="${name}"]])`)
    assert(result)
    await result.click()
  }

  async function consultationPills() {
    return await page.$$eval('#findings-group-consultation a', (pills) => pills.map((pill) => pill.textContent))
  }

  it('adds a finding, which keeps its onset when something else about it is edited', async () => {
    await openFindings()
    await choose('cough', 'Cough')
    await page.waitForSelector('#onset')
    await page.$eval('#onset', (input) => {
      const onset = input as HTMLInputElement
      onset.value = '2026-12-01T09:30'
      onset.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#finding-modal-save')])
    assertEquals((await consultationPills()).length, 1)

    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#findings-group-consultation a')])
    const recorded = await page.$eval('.record-panel', (panel) => panel.textContent)
    assert(recorded.includes('9:30:00 am SAST | Tuesday, December 1, 2026'), recorded)

    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#edit-finding')])
    await page.waitForSelector('#finding-modal-save')
    const mild = await page.waitForSelector('::-p-xpath(//*[self::button or self::label][normalize-space()="Mild"])')
    assert(mild)
    await mild.click()
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#finding-modal-save')])

    assertEquals((await consultationPills()).length, 1)
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#findings-group-consultation a')])
    const edited = await page.$eval('.record-panel', (panel) => panel.textContent)
    assert(edited.includes('Mild'), edited)
    assert(edited.includes('9:30:00 am SAST | Tuesday, December 1, 2026'), edited)
  })

  it('adds a measurement by its value alone', async () => {
    await openFindings()
    await choose('temperature', 'Temperature')
    await page.waitForSelector('#measurement-form #value')
    await page.type('#measurement-form #value', '38.2')
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#measurement-modal-save')])
    assertEquals(await consultationPills(), ['Temperature: 38.2°C'])
  })

  it('removes a measurement being edited, once confirmed', async () => {
    await openFindings({ width: 1280, height: 900 })
    await choose('temperature', 'Temperature')
    await page.locator('#measurement-form #value').fill('38.2')
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.locator('#measurement-modal-save').click()])
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#findings-group-consultation a')])
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#edit-finding')])

    // Thinking better of it goes back to the measurement
    await page.locator('#modal-remove').click()
    await page.locator('::-p-xpath(//*[@role="dialog"][.//*[@id="confirm-remove"]]//button[normalize-space()="Cancel"])').click()
    await page.waitForSelector('#confirm-remove', { hidden: true })
    assertEquals(await page.$eval('#measurement-modal-save', (button) => button.textContent), 'Edit')

    // Closing leaves it as it was
    await page.locator('[role="dialog"] button[aria-label="Close"]').click()
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
    assertEquals(await consultationPills(), ['Temperature: 38.2°C'])

    await page.reload({ waitUntil: 'networkidle0' })
    await page.locator('#modal-remove').click()
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.locator('#confirm-remove').click()])
    assertEquals(await consultationPills(), [])
  })

  it("removes the nurse's finding, saying whose it is first", async () => {
    await openFindings({ width: 1280, height: 900 })
    await page.click('#findings-routine-measurements summary')
    const pill = '::-p-xpath(//*[@id="findings-routine-measurements"]//a[starts-with(normalize-space(), "Blood pressure")])'
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.locator(pill).click()])

    await page.locator('#remove-finding').click()
    await page.waitForSelector('#confirm-remove', { visible: true })
    const warning = await page.$eval('[role="dialog"]', (dialog) => dialog.textContent)
    assert(warning.includes('Remove Blood pressure: 120/80 mmHg?'), warning)
    assert(warning.includes('recorded this. Only remove it if it was entered in error.'), warning)

    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.locator('#confirm-remove').click()])
    assertEquals(await page.$(pill), null)
  })
})
