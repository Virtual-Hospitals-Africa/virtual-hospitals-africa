import { afterAll, before, describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import puppeteer, { type Browser, type Page } from 'puppeteer'
import db from '../../db/db.ts'
import { route } from '../_route.ts'
import waitUntilTestServerUp from '../_helpers/waitUntilTestServerUp.ts'
import { addTestEmployeeWithSession } from '../_helpers/employees.ts'
import { createTestOrganization } from '../_helpers/organizations.ts'
import generateUUID from '../../util/uuid.ts'

// The placeholder goes once someone is picked, so the input is marked to find it again
const RECIPIENTS = 'input[data-recipients]'

function optionCount(page: Page) {
  return page.$$eval('[role="listbox"] [role="option"]', (options) => options.length)
}

describe('message recipients search', { sanitizeResources: false, sanitizeOps: false }, () => {
  let browser: Browser

  before(async () => {
    await waitUntilTestServerUp()
    browser = await puppeteer.launch({ args: ['--ignore-certificate-errors', '--no-sandbox'], headless: true })
  })

  afterAll(async () => {
    await browser?.close()
    await db.destroy()
  })

  it('offers recipients as soon as it opens, and again after one is picked without typing', async () => {
    const { id: organization_id } = await createTestOrganization(db)
    const sender = await addTestEmployeeWithSession(db, { role: 'nurse', organization_id })
    await addTestEmployeeWithSession(db, { role: 'doctor', organization_id })
    const page = await browser.newPage()
    const { hostname } = new URL(route)
    await page.setCookie(
      { name: 'session_id', value: sender.session_id, domain: hostname },
      { name: 'health_worker_id', value: sender.health_worker.id, domain: hostname },
    )
    await page.goto(`${route}/app/organizations/${organization_id}/messaging/drafts/${generateUUID()}`, {
      waitUntil: 'networkidle2',
    })
    await page.$eval(
      'input[placeholder="Search health workers and professions"]',
      (input) => input.setAttribute('data-recipients', ''),
    )

    // Searches used to wait 2 seconds for a pause in typing, so a box opened just after the page loaded showed only Loading
    await page.click(RECIPIENTS)
    await page.waitForSelector('[role="listbox"]')
    await page.waitForSelector('[role="listbox"] [role="option"]', { timeout: 500 })

    const [first] = await page.$$('[role="listbox"] [role="option"]')
    await first.click()
    await page.waitForSelector('[role="listbox"]', { hidden: true })

    await page.click(RECIPIENTS)
    await page.waitForSelector('[role="listbox"]')
    // Long enough for any search that was going to run to have answered
    await new Promise((resolve) => setTimeout(resolve, 1000))
    assert(await optionCount(page) > 0, 'Expected recipients again after picking one without typing')
  })
})
