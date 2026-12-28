import { afterAll, beforeAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type { CheerioAPI } from 'cheerio'
import db from '../../../../../db/db.ts'
import { events } from '../../../../../db/models/events.ts'
import { exists } from '../../../../../util/exists.ts'
import last from '../../../../../util/last.ts'
import { describeParallel, itParallel } from '../../../../_helpers/testParallel.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { setupConsultation } from './_setup.ts'

const AMOXICILLIN_ID = 'a0000000-0000-4000-8000-000000000001'
const PRESCRIBED_AMOXICILLIN_ID = 'b0000000-0000-4000-8000-000000000001'

const METFORMIN = `
  (taking_medication
    (medication (snomed_concept "Product containing only metformin in oral dose form" "medicinal product form"))
    (schedule (dosage 1 "tablet") (frequency bd) (duration 1 "week") (start "2026-11-01"))
    (notes "With food"))
`

const SCHEDULE = {
  dosage: 1,
  dosage_units: 'capsule',
  frequency: 'tds',
  duration: 5,
  duration_units: 'days',
  start_date: '2026-12-19',
}

const VALID = { medication_id: AMOXICILLIN_ID, form: 'Capsule', strength: '500 mg', schedules: [SCHEDULE] }

function titles($: CheerioAPI) {
  return $('.record-row h3').map((_index, title) => $(title).text()).toArray()
}

function alertShown($: CheerioAPI & { url: string }) {
  return new URL($.url).searchParams.get('warning')
}

describeParallel('/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/consultation/prescriptions', () => {
  beforeAll(waitUntilTestServerUp)
  beforeAll(() => events.initializeAllProcessedPubSub())
  afterAll(() => events.closeAllProcessedPubSub({ graceful: false }))
  afterAll(() => db.destroy())

  itParallel('lists what is prescribed with what the patient said they take, only the latter being in the drawer', async () => {
    const { get } = await setupConsultation({ taking_medications: [METFORMIN] })
    const $ = await get('prescriptions')
    const [amoxicillin, ibuprofen, metformin, ...others] = titles($)
    assertEquals([amoxicillin, ibuprofen, others], ['Amoxicillin 500 mg capsule', 'Ibuprofen 400 mg tablet', []])
    assert(metformin?.startsWith('Metformin'), metformin)

    const rows = $('.record-row').map((_index, row) => $(row).text()).toArray()
    assert(rows.at(0)?.includes('1 capsule three times daily for 5 days · Prescribed today'), rows.at(0))
    assert(rows.at(1)?.includes('Stopped'), rows.at(1))
    assert(rows.at(2)?.includes('Self-reported'), rows.at(2))

    const $findings = await get('findings')
    assert(!$findings('body').text().includes('Amoxicillin'))
    assert($findings('body').text().includes('Metformin'))
  })

  itParallel('shows the details of each', async () => {
    const { get } = await setupConsultation({ taking_medications: [METFORMIN] })
    const $prescribed = await get(`prescriptions/${PRESCRIBED_AMOXICILLIN_ID}`)
    const prescribed = $prescribed('.details-panel').text()
    for (const shown of ['Prescribed by:', 'Sister Jane Smith', 'Lower respiratory tract infection', 'Take with food']) {
      assert(prescribed.includes(shown), prescribed)
    }
    assertEquals($prescribed('#stop-medication').length, 0)
    assertEquals($prescribed('#edit-medication').text(), 'Edit')

    const $ = await get('prescriptions')
    const metformin_href = exists($('.record-row').last().attr('href'))
    const $self_reported = await get(`prescriptions/${last(metformin_href.split('/'))}`)
    const self_reported = $self_reported('.record-panel').text()
    for (const shown of ['Recorded by:', '1 tablet 2 times daily for 1 week', 'With food', 'Self-reported by the patient']) {
      assert(self_reported.includes(shown), self_reported)
    }
    assertEquals($self_reported('#stop-medication').text(), 'Stop')
  })

  itParallel('says that a prescription was not saved, leaving the list as it was', async () => {
    const { get, post } = await setupConsultation()
    const before = titles(await get('prescriptions'))
    const $added = await post('prescriptions/save', VALID)
    assertEquals(alertShown($added), 'Sample data only, so this prescription was not saved')
    assertEquals(titles($added), before)

    const $edited = await post('prescriptions/save', { ...VALID, medication_id: null, patient_medication_id: PRESCRIBED_AMOXICILLIN_ID })
    assertEquals(alertShown($edited), 'Sample data only, so this prescription was not saved')
    assertEquals(titles($edited), before)
  })

  itParallel('says that a medication was not stopped', async () => {
    const { post } = await setupConsultation()
    const $ = await post('prescriptions/stop', { patient_medication_id: PRESCRIBED_AMOXICILLIN_ID })
    assertEquals(alertShown($), 'Amoxicillin 500 mg capsule was not stopped, as stopping is not available yet')
  })

  itParallel('refuses a strength the medication does not come in, and a schedule without a duration', async () => {
    const { postRaw } = await setupConsultation()
    const responses = await Promise.all([
      postRaw('prescriptions/save', { ...VALID, strength: '7 mg' }),
      postRaw('prescriptions/save', { ...VALID, schedules: [{ ...SCHEDULE, duration: null }] }),
    ])
    await Promise.all(responses.map((response) => response.body?.cancel()))
    assertEquals(responses.map(({ status }) => status), [400, 400])
  })

  itParallel('searches medications by generic and brand name', async () => {
    const { shcp } = await setupConsultation()
    const response = await shcp.fetch('/app/dummy/medications?search=amox', { headers: { accept: 'application/json' } })
    const { results } = await response.json()
    assertEquals(results.map(({ name }: { name: string }) => name), ['Amoxicillin', 'Amoxil', 'Moxypen', 'Augmentin'])
  })

  itParallel('goes on to orders', async () => {
    const { completeStepsBefore, post, consultationRoute } = await setupConsultation()
    await completeStepsBefore('prescriptions')
    const $ = await post('prescriptions')
    assertEquals(new URL($.url).pathname, consultationRoute('orders'))
  })
})
