import { afterAll, afterEach, before, beforeEach, describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import puppeteer, { type Browser, type Page } from 'puppeteer'
import db from '../../../../../db/db.ts'
import randomDemographics from '../../../../../mocks/randomDemographics.ts'
import { parseExpressionExpectingAtom } from '../../../../../shared/s_expression.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { route } from '../../../../_route.ts'
import { asWarningSignsAdult, setupTriageNewPatient } from './_setup.ts'

const BRAND = '#medication-modal-brand'
const FORM = '#medication-modal-form'
const ROUTE = '#medication-modal-route'
const STRENGTH = '#medication-modal-strength'
const FIRST = '#medication-modal-schedule-0'
const SECOND = '#medication-modal-schedule-1'

describe('the medication modal', () => {
  let browser: Browser
  let page: Page
  let triage: Awaited<ReturnType<typeof setupTriageNewPatient>>

  before(async () => {
    await waitUntilTestServerUp()
    browser = await puppeteer.launch({ args: ['--ignore-certificate-errors', '--no-sandbox'], headless: true })
  })

  afterAll(async () => {
    await browser?.close()
    await db.destroy()
  })

  // On the brief history page with the modal open for a medicinal product
  async function openModal(search: string, option_name: string) {
    triage = await setupTriageNewPatient({
      patient_demographics: randomDemographics('ZA', 'female'),
      warning_signs: asWarningSignsAdult([], { pregnant: false }),
    })
    page = await browser.newPage()
    await page.setViewport({ width: 1400, height: 1000 })
    const { nurse } = triage
    await page.setCookie(
      { name: 'session_id', value: nurse.session_id, url: route },
      { name: 'health_worker_id', value: nurse.health_worker.id, url: route },
    )
    await page.goto(`${route}${triage.triageRoute('brief_history')}`, { waitUntil: 'networkidle0' })
    await page.type('input[placeholder="Search medications"]', search)
    const option = await page.waitForSelector(`::-p-xpath(//*[@role="option"][normalize-space()="${option_name}"])`)
    assert(option)
    await option.click()
    await page.waitForSelector(`${BRAND}:not([disabled])`)
  }

  afterEach(async () => {
    await page?.close()
  })

  async function chooseBrand(name: string) {
    const medication_id = await page.$eval(
      BRAND,
      (select, name) => Array.from(select.querySelectorAll('option')).find((option) => option.textContent?.startsWith(name))?.value ?? null,
      name,
    )
    assert(medication_id !== null, `${name} is offered`)
    await page.select(BRAND, medication_id)
    await settled()
  }

  // Signals render, then effects run, in the frames after an event
  function settled() {
    return page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(() => requestAnimationFrame(() => resolve()), 50))))
  }

  // What a field shows: its options when it is a select, and the one selected or the text entered
  function shown(selector: string) {
    return page.$eval(
      selector,
      (field) =>
        field instanceof HTMLSelectElement
          ? { options: Array.from(field.options, (option) => option.text), value: field.selectedOptions[0]?.text }
          : { options: null, value: (field as HTMLInputElement).value },
    )
  }

  async function dose(schedule: string) {
    const [dosage, units] = await Promise.all([shown(`${schedule}-dosage`), shown(`${schedule}-dosage-units`)])
    return [dosage.value, units.value]
  }

  // The lines of each medication listed: its title, detail, and those of its schedules
  function rows(selector: string) {
    return page.$$eval(
      selector,
      (medications) =>
        medications.map((medication) =>
          Array.from(medication.querySelectorAll('.medication-title, .medication-detail, .medication-schedule'), (line) => line.textContent ?? '')
        ),
    )
  }

  // What the dosage of a schedule comes to, null when that isn't said
  function dosageTotal(schedule: string) {
    return page.evaluate((selector) => document.querySelector(selector)?.textContent ?? null, `${schedule}-dosage-total`)
  }

  describe('irinotecan', () => {
    beforeEach(() => openModal('irinotecan', 'Irinotecan'))

    it('preselects the container in every schedule, each dosage with its volume, and lists what is added as it will be once on record', async () => {
      await chooseBrand('ACCORD IRINOTECAN 100')
      assertEquals(await shown(`${FIRST}-dosage-units`), { options: ['vial', 'mL'], value: 'vial' })
      const { options, value } = await shown(`${FIRST}-dosage`)
      assertEquals(value, 'Select dosage')
      assertEquals(options?.slice(0, 5), ['Select dosage', '¼ (1.25 mL)', '½ (2.5 mL)', '1 (5 mL)', '2 (10 mL)'])

      await page.click('#medication-modal-add-schedule')
      await page.waitForSelector(`${SECOND}-dosage-units`)
      assertEquals(await dose(SECOND), ['Select dosage', 'vial'])

      await page.select(`${FIRST}-dosage`, '1')
      await page.select(`${SECOND}-dosage-units`, 'mL')
      await settled()
      assertEquals(await dose(FIRST), ['1 (5 mL)', 'vial'], 'The other schedule is left alone')
      assertEquals(await shown(`${SECOND}-dosage`), { options: null, value: '' })
      assertEquals([await dosageTotal(FIRST), await dosageTotal(SECOND)], ['1 vial (5 mL) = 100 mg', null])
      await page.type(`${SECOND}-dosage`, '3')
      await settled()
      assertEquals(await dosageTotal(SECOND), '3 mL = 60 mg')
      await page.click('#medication-modal-add')
      await page.waitForSelector('.added-medication')

      const added = await rows('.added-medication')
      assertEquals(added.map(([title, _detail, ...schedule]) => [title, ...schedule]), [
        ['Irinotecan hydrochloride trihydrate (ACCORD IRINOTECAN 100)', '1 vial (5 mL) = 100 mg', 'Then 3 mL = 60 mg'],
      ])

      // Only the value and units chosen are submitted
      const submitted: { s_expression: string }[] = JSON.parse(await page.$eval('input[name="taking_medications"]', (input) => input.value))
      const schedules = submitted.flatMap(({ s_expression }) => parseExpressionExpectingAtom(s_expression, 'taking_medication').schedules)
      assertEquals(schedules.map(({ dosage }) => dosage), [{ value: 1, units: 'vial' }, { value: 3, units: 'mL' }])

      await triage.postStep({
        brief_history: { common_conditions: { diabetes: { existence: 'No' }, pregnancy: { existence: 'No' } }, taking_medications: submitted },
      })
      await page.goto(`${route}${triage.triageRoute('brief_history')}`, { waitUntil: 'networkidle0' })
      assertEquals(await rows('#medications-self-reported [id^=medication-]'), added)
    })

    it('has the volumes of the brand chosen last, and keeps no amount entered in other units', async () => {
      await chooseBrand('ACCORD IRINOTECAN 100')
      await page.select(`${FIRST}-dosage`, '2')
      await settled()
      assertEquals(await dose(FIRST), ['2 (10 mL)', 'vial'])

      await chooseBrand('ACCORD IRINOTECAN 40')
      assertEquals(await dose(FIRST), ['2 (4 mL)', 'vial'])

      // 2 vials are not 2 mL
      await page.select(`${FIRST}-dosage-units`, 'mL')
      await settled()
      assertEquals(await dose(FIRST), ['', 'mL'])

      // Still in mL, which was chosen and the next brand also comes in
      await page.type(`${FIRST}-dosage`, '3')
      await chooseBrand('ACCORD IRINOTECAN 100')
      assertEquals(await dose(FIRST), ['3', 'mL'])

      // Nor are 3 mL 3 vials
      await page.select(`${FIRST}-dosage-units`, 'vial')
      await settled()
      assertEquals(await dose(FIRST), ['Select dosage', 'vial'])
    })

    it('is dosed as before once no brand is specified', async () => {
      const [units, dosage] = await Promise.all([shown(`${FIRST}-dosage-units`), shown(`${FIRST}-dosage`)])
      await chooseBrand('ACCORD IRINOTECAN 100')
      await page.select(`${FIRST}-dosage`, '1')
      await settled()
      await chooseBrand('Not specified')
      assertEquals(await shown(`${FIRST}-dosage-units`), units)
      assertEquals(await shown(`${FIRST}-dosage`), dosage)
    })
  })

  describe('aprepitant', () => {
    beforeEach(() => openModal('aprepitant', 'Aprepitant'))

    function schedulesShown() {
      return page.$$eval(
        '#medication-modal select[id^="medication-modal-schedule-"][id$="-dose"]',
        (selects) => selects.map((select) => (select as HTMLSelectElement).selectedOptions[0]?.text),
      )
    }

    it('has a schedule for each dose of a pack, listed as it will be once on record', async () => {
      assertEquals(await schedulesShown(), [])
      await chooseBrand('GOMESIS COMBI PACK CAPSULES')
      assertEquals(await schedulesShown(), ['125 mg capsule', '80 mg capsule'])

      await page.select(`${FIRST}-dosage`, '1')
      await page.select(`${SECOND}-dosage`, '1')
      await page.select(`${SECOND}-frequency`, 'od')
      await settled()
      await page.click('#medication-modal-add')
      await page.waitForSelector('.added-medication')
      const added = await rows('.added-medication')
      assertEquals(added, [[
        'Aprepitant (GOMESIS COMBI PACK CAPSULES)',
        '125 mg capsule, 80 mg capsule',
        '125 mg capsule: 1 capsule',
        'Then 80 mg capsule: 1 capsule once a day',
      ]])

      const submitted = JSON.parse(await page.$eval('input[name="taking_medications"]', (input) => input.value))
      await triage.postStep({
        brief_history: { common_conditions: { diabetes: { existence: 'No' }, pregnancy: { existence: 'No' } }, taking_medications: submitted },
      })
      await page.goto(`${route}${triage.triageRoute('brief_history')}`, { waitUntil: 'networkidle0' })
      assertEquals(await rows('#medications-self-reported [id^=medication-]'), added)

      // Opened again it is as it was, and saved unchanged nothing is submitted
      await page.click('button[aria-label^="Edit Aprepitant"]')
      await page.waitForSelector('#medication-modal-save')
      assertEquals(await schedulesShown(), ['125 mg capsule', '80 mg capsule'])
      await page.click('#medication-modal-save')
      await page.waitForSelector('#medication-modal', { hidden: true })
      const resubmitted = await page.$$eval(
        'input[name="taking_medications"]',
        (inputs) => inputs.flatMap((input) => JSON.parse((input as HTMLInputElement).value)),
      )
      assertEquals(resubmitted, [])
    })

    it('has the one schedule again once no pack is chosen, keeping what was entered in any', async () => {
      await chooseBrand('GOMESIS COMBI PACK CAPSULES')
      await chooseBrand('Not specified')
      assertEquals([await schedulesShown(), await page.$(`${SECOND}-dosage`)], [[], null])

      await chooseBrand('GOMESIS COMBI PACK CAPSULES')
      await page.select(`${SECOND}-frequency`, 'od')
      await settled()
      await chooseBrand('Not specified')
      assertEquals(await schedulesShown(), [])
      assertEquals((await shown(`${SECOND}-frequency`)).value, 'once a day')
    })
  })

  it('offers each dose of a pack told apart by color with its strengths', async () => {
    await openModal('levonorgestrel', 'Ethinylestradiol + levonorgestrel')
    await chooseBrand('TRIPHASIL')
    const options = [
      'Brown tablet (ethinylestradiol 30 mcg + levonorgestrel 50 mcg)',
      'White tablet (ethinylestradiol 40 mcg + levonorgestrel 75 mcg)',
      'Yellow tablet (ethinylestradiol 30 mcg + levonorgestrel 125 mcg)',
    ]
    assertEquals(await shown(`${FIRST}-dose`), { options, value: options[0] })
    assertEquals(await shown(`${SECOND}-dose`), { options, value: options[1] })

    // What a dosage comes to is of the dose chosen
    await page.select(`${SECOND}-dosage`, '2')
    await settled()
    assertEquals(await dosageTotal(SECOND), '2 tablets = ethinylestradiol 80 mcg + levonorgestrel 150 mcg')
    await page.select(`${SECOND}-dose`, 'Yellow tablet')
    await settled()
    assertEquals(await dosageTotal(SECOND), '2 tablets = ethinylestradiol 60 mcg + levonorgestrel 250 mcg')
  })

  async function chooseStrength(display: string) {
    const values = await page.$$eval(
      `${STRENGTH} option`,
      (options, display) => options.filter((option) => option.textContent === display).map((option) => (option as HTMLOptionElement).value),
      display,
    )
    assertEquals(values.length, 1, `${display} is offered once`)
    await page.select(STRENGTH, values[0])
    await settled()
  }

  describe('amoxicillin', () => {
    beforeEach(() => openModal('amoxicillin', 'Amoxicillin'))

    function strengthGroups() {
      return page.$$eval(`${STRENGTH} optgroup`, (groups) => groups.map((group) => (group as HTMLOptGroupElement).label))
    }

    async function chooseForm(name: string) {
      await page.select(FORM, name)
      await settled()
    }

    async function chosen() {
      const [form, route, strength] = await Promise.all([FORM, ROUTE, STRENGTH].map(shown))
      return [form.value, route.value, strength.value]
    }

    it('groups the strengths by what they are per, until the form leaves only one', async () => {
      const groups = await strengthGroups()
      assertEquals(groups.length, 2)
      assert(groups[0].includes('tablet') && groups[0].includes('capsule'), groups[0])
      assertEquals(groups[1], 'Per mL')

      await chooseForm('Tablet')
      assertEquals(await strengthGroups(), [])
    })

    it('fills in the form and route a strength only comes in, following it until another form is chosen', async () => {
      await chooseStrength('Amoxicillin 200 mg')
      assertEquals(await chosen(), ['Tablet', 'Oral', 'Amoxicillin 200 mg'])

      await chooseStrength('Amoxicillin 25 mg/mL')
      assertEquals(await chosen(), ['Suspension', 'Oral', 'Amoxicillin 25 mg/mL'])

      await chooseForm('Capsule')
      const [form, strength] = await Promise.all([shown(FORM), shown(STRENGTH)])
      assertEquals([form.value, strength.value], ['Capsule', 'Select strength'])
    })

    it('gives up the strength with the form it implies', async () => {
      await chooseStrength('Amoxicillin 200 mg')
      await chooseForm('')
      assertEquals(await chosen(), ['Select form', 'Select route', 'Select strength'])
    })

    it('keeps the strength when the form chosen comes in it', async () => {
      await chooseStrength('Amoxicillin 500 mg')
      assertEquals((await shown(FORM)).value, 'Select form')
      await chooseForm('Capsule')
      assertEquals((await shown(STRENGTH)).value, 'Amoxicillin 500 mg')
      await chooseForm('')
      assertEquals([(await shown(FORM)).value, (await shown(STRENGTH)).value], ['Select form', 'Amoxicillin 500 mg'])
    })
  })

  describe('a strength only brands are registered in', () => {
    // Without the detail that follows each name
    async function brandsShown() {
      const { options, value } = await shown(BRAND)
      const name = (text: string) => text.replace(/ \([^(]*\)$/, '')
      return { options: options!.map(name), value: name(value!) }
    }

    it('narrows the brands to those of it, leaving which to be chosen when there are several', async () => {
      await openModal('clobazam', 'Clobazam')
      await chooseStrength('Clobazam 20 mg')
      const { options, value } = await brandsShown()
      assertEquals(value, 'Not specified')
      assertEquals(options.toSorted(), ['CLOBAZAM 20 ADCO', 'CLOZURB 20 mg', 'Not specified', 'URLOSAM 20'])
    })

    it('chooses the brand when it is the only one, and gives up both together', async () => {
      await openModal('betahistine', 'Betahistine')
      const { options: brands } = await brandsShown()
      const { options: strengths } = await shown(STRENGTH)
      await chooseStrength('Betahistine 48 mg')
      assertEquals(await brandsShown(), { options: ['Not specified', 'SERC 48'], value: 'SERC 48' })

      await chooseBrand('Not specified')
      assertEquals(await brandsShown(), { options: brands, value: 'Not specified' })
      assertEquals(await shown(STRENGTH), { options: strengths, value: 'Select strength' })

      await chooseStrength('Betahistine 48 mg')
      await page.click('#medication-modal-add')
      await page.waitForSelector('.added-medication')
      const [[title, detail]] = await rows('.added-medication')
      assert(title.endsWith('(SERC 48)'), title)
      assert(detail.includes('48 mg'), detail)
    })
  })

  it('offers only the container, and plain dosages, when its volume is not known', async () => {
    await openModal('methotrexate', 'Methotrexate')
    await chooseBrand('ABITREXATE 5g')
    assertEquals(await shown(`${FIRST}-dosage-units`), { options: null, value: 'vial' })
    assertEquals((await shown(`${FIRST}-dosage`)).options?.slice(0, 5), ['Select dosage', '¼', '½', '1', '2'])
  })
})
