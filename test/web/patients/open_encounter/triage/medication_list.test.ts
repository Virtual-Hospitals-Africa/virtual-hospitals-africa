import { afterAll, afterEach, before, describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import puppeteer, { type Browser, type Page } from 'puppeteer'
import db from '../../../../../db/db.ts'
import { patient_encounters } from '../../../../../db/models/patient_encounters.ts'
import { patient_medications } from '../../../../../db/models/patient_medications.ts'
import randomDemographics from '../../../../../mocks/randomDemographics.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { route } from '../../../../_route.ts'
import { asWarningSignsAdult, setupTriageNewPatient, setupTriageReturningPatient } from './_setup.ts'

const BRAND = '#medication-modal-brand'
const TAKEN_FOR = '#medication-modal-taken-for'
const FIRST = '#medication-modal-schedule-0'
const SECOND = '#medication-modal-schedule-1'

// Each of the concept the modal narrows it to
const METFORMIN = `
  (taking_medication
    (medication (snomed_concept "Product containing only metformin in oral dose form" "medicinal product form"))
    (taken_for (snomed_concept "Diabetes mellitus" "disorder"))
    (schedule (dosage 1 "tablet") (frequency bd) (duration 1 "week") (start "2026-11-01"))
    (schedule (dosage 2 "tablet") (frequency (every 8 "hour")))
    (notes "With food"))
`
const CETIRIZINE = '(taking_medication (medication (snomed_concept "Product containing only cetirizine" "medicinal product")))'

type Triage = Awaited<ReturnType<typeof setupTriageNewPatient>>

describe('the medications listed on the brief history page', () => {
  let browser: Browser
  let page: Page

  before(async () => {
    await waitUntilTestServerUp()
    browser = await puppeteer.launch({ args: ['--ignore-certificate-errors', '--no-sandbox'], headless: true })
  })

  afterAll(async () => {
    await browser?.close()
    await db.destroy()
  })

  afterEach(async () => {
    await page?.close()
  })

  function taking(...s_expressions: string[]) {
    return setupTriageNewPatient({
      patient_demographics: randomDemographics('ZA', 'female'),
      warning_signs: asWarningSignsAdult([], { pregnant: false }),
      brief_history: {
        common_conditions: { diabetes: { existence: 'Yes' }, pregnancy: { existence: 'No' } },
        taking_medications: s_expressions.map((s_expression) => ({ s_expression })),
      },
    })
  }

  async function openPage({ nurse, triageRoute }: Pick<Triage, 'nurse' | 'triageRoute'>) {
    page = await browser.newPage()
    await page.setViewport({ width: 1400, height: 1000 })
    await page.setCookie(
      { name: 'session_id', value: nurse.session_id, url: route },
      { name: 'health_worker_id', value: nurse.health_worker.id, url: route },
    )
    await page.goto(`${route}${triageRoute('brief_history')}`, { waitUntil: 'networkidle0' })
  }

  async function openEdit(title: string) {
    await page.click(`button[aria-label="Edit ${title}"]`)
    await page.waitForSelector('#medication-modal-save')
  }

  async function save() {
    await page.click('#medication-modal-save')
    await page.waitForSelector('#medication-modal', { hidden: true })
  }

  function value(selector: string) {
    return page.$eval(selector, (field) => (field as HTMLInputElement | HTMLSelectElement).value)
  }

  // What the page would submit about medications
  async function submitted() {
    const [taking_medications, removed_medication_ids] = await Promise.all(
      ['taking_medications', 'removed_medication_ids'].map((name) =>
        page.$$eval(`input[name="${name}"]`, (inputs) => inputs.flatMap((input) => JSON.parse(input.value)))
      ),
    )
    return { taking_medications, removed_medication_ids }
  }

  async function submitPage() {
    await Promise.all([page.waitForNavigation(), page.click('#triage-submit')])
    assert(page.url().endsWith('/triage/height_and_weight'), page.url())
  }

  function titles() {
    return page.$$eval('#medications-self-reported .medication-title', (listed) => listed.map((title) => title.textContent))
  }

  async function onRecord({ patient_id, nurse }: Triage) {
    const medications = await patient_medications.findAll(db, { patient_id, health_worker_id: nurse.health_worker.id })
    return medications.map(({ lines, taking_medication, id }) => ({ id, lines, taking_medication }))
  }

  it('opens one on record with everything entered before, and replaces it with what is corrected', async () => {
    const triage = await taking(METFORMIN, CETIRIZINE)
    const [metformin] = (await onRecord(triage)).filter(({ lines }) => lines.title === 'Metformin')
    await openPage(triage)
    const listed = await titles()
    await openEdit('Metformin')

    assertEquals(
      await Promise.all([
        value(TAKEN_FOR),
        value(`${FIRST}-frequency`),
        value(`${FIRST}-dosage`),
        value(`${FIRST}-start`),
        value(`${FIRST}-end`),
        value(`${SECOND}-frequency-every`),
        value(`${SECOND}-frequency-every-units`),
        value(`${SECOND}-dosage`),
        value('#medication-modal textarea'),
      ]),
      ['Diabetes mellitus', 'bd', '1', '2026-11-01', '2026-11-07', '8', 'hour', '2', 'With food'],
    )

    await page.select(`${FIRST}-frequency`, 'od')
    await save()
    assertEquals(await titles(), listed, 'It keeps its place')
    const { taking_medications: [{ replaces_record_id }] } = await submitted()
    assertEquals(replaces_record_id, metformin.id)

    await submitPage()
    const corrected = (await onRecord(triage)).filter(({ lines }) => lines.title === 'Metformin')
    const [first, second] = metformin.taking_medication.schedules
    assertEquals(corrected.map(({ taking_medication }) => taking_medication), [
      { ...metformin.taking_medication, schedules: [{ ...first, frequency: 'od' }, second] },
    ])
    assertEquals((await onRecord(triage)).length, 2)
  })

  it('submits nothing when nothing was changed', async () => {
    await openPage(await taking(METFORMIN))
    await openEdit('Metformin')
    await save()
    assertEquals(await submitted(), { taking_medications: [], removed_medication_ids: [] })
  })

  async function takingBrand() {
    const { id: medication_id, clinical_drug } = await db.selectFrom('medications')
      .innerJoin('snomed_inferred_canonical_name_and_category as clinical_drug', 'clinical_drug.id', 'medications.clinical_drug_id')
      .where('medications.trade_name', '=', 'ACCORD IRINOTECAN 100')
      .select(['medications.id', 'clinical_drug.name as clinical_drug'])
      .executeTakeFirstOrThrow()
    const irinotecan = `
      (taking_medication
        (medication (snomed_concept "${clinical_drug}" "clinical drug") (medication_id "${medication_id}"))
        (schedule (dosage 3 "mL")))
    `
    const triage = await taking(irinotecan)
    const [{ lines: { title } }] = await onRecord(triage)
    await openPage(triage)
    return title
  }

  async function assertBrandIsKept() {
    const chosen = await page.$eval(BRAND, (select) => (select as HTMLSelectElement).selectedOptions[0].text)
    assert(chosen.startsWith('ACCORD IRINOTECAN 100 '), chosen)
    assertEquals(await Promise.all([value(`${FIRST}-dosage`), value(`${FIRST}-dosage-units`)]), ['3', 'mL'])
    await save()
    assertEquals(await submitted(), { taking_medications: [], removed_medication_ids: [] })
  }

  it('keeps the brand of one, though others are offered', async () => {
    await openEdit(await takingBrand())
    await page.waitForFunction((selector) => document.querySelectorAll(`${selector} option`).length > 2, {}, BRAND)
    await assertBrandIsKept()
  })

  it('keeps the brand of one when the others cannot be fetched', async () => {
    const title = await takingBrand()
    await page.setRequestInterception(true)
    page.on('request', (request) => request.url().includes('/medicinal-product-brands') ? request.abort() : request.continue())
    await openEdit(title)
    await assertBrandIsKept()
  })

  it('edits one just added, which is still added once', async () => {
    await openPage(await taking())
    await page.type('input[placeholder="Search medications"]', 'cetirizine')
    const option = await page.waitForSelector('::-p-xpath(//*[@role="option"][normalize-space()="Cetirizine"])')
    await option!.click()
    await page.waitForSelector('#medication-modal-add')
    await page.select(`${FIRST}-frequency`, 'bd')
    await page.click('#medication-modal-add')
    await page.waitForSelector('#medication-modal', { hidden: true })

    await openEdit('Cetirizine')
    assertEquals(await value(`${FIRST}-frequency`), 'bd')
    await page.select(`${FIRST}-frequency`, 'od')
    await save()
    const { taking_medications: [{ s_expression, replaces_record_id }, ...others] } = await submitted()
    assert(s_expression.includes('(frequency od)'), s_expression)
    assertEquals([replaces_record_id, others], [undefined, []])
  })

  it('removes one on record once the page is submitted', async () => {
    const triage = await taking(METFORMIN, CETIRIZINE)
    await openPage(triage)
    await page.click('button[aria-label="Remove Metformin"]')
    await page.waitForSelector('input[name="removed_medication_ids"]')
    assertEquals(await titles(), ['Cetirizine'])
    assertEquals((await onRecord(triage)).length, 2)
    await submitPage()
    assertEquals((await onRecord(triage)).map(({ lines }) => lines.title), ['Cetirizine'])
  })

  it('only lists those of an earlier encounter', async () => {
    const initial = await taking(CETIRIZINE)
    await patient_encounters.close(db, { patient_encounter_id: initial.patient_encounter_id })
    const { nurse, shcp, clinic, patient_id } = initial
    const returning = await setupTriageReturningPatient({ nurse, shcp, clinic, patient_id })
    await returning.postStep({ warning_signs: asWarningSignsAdult([], { pregnant: false }) })
    await openPage(returning)
    assertEquals(await titles(), ['Cetirizine'])
    assertEquals(await page.$$('#medications-self-reported button[aria-label^="Edit"], #medications-self-reported button[aria-label^="Remove"]'), [])
  })
})
