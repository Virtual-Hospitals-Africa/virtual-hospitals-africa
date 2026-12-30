import { afterAll, beforeAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type { CheerioAPI } from 'cheerio'
import db from '../../../../../db/db.ts'
import { events } from '../../../../../db/models/events.ts'
import { describeParallel, itParallel } from '../../../../_helpers/testParallel.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { setupConsultation } from './_setup.ts'

const GENEXPERT_ID = 'c0000000-0000-4000-8000-000000000001'
const CHEST_X_RAY_ID = 'c0000000-0000-4000-8000-000000000004'
const PARACETAMOL_ID = 'c0000000-0000-4000-8000-000000000007'
const ORDERED_GENEXPERT_ID = 'd0000000-0000-4000-8000-000000000003'

function titles($: CheerioAPI) {
  return $('.record-row h3').map((_index, title) => $(title).text()).toArray()
}

describeParallel('/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/consultation/orders', () => {
  beforeAll(waitUntilTestServerUp)
  beforeAll(() => events.initializeAllProcessedPubSub())
  afterAll(() => events.closeAllProcessedPubSub({ graceful: false }))
  afterAll(() => db.destroy())

  itParallel('lists the orders, each with its details', async () => {
    const { get } = await setupConsultation()
    const $ = await get('orders')
    assertEquals(titles($), ['Paracetamol 1 g', 'Chest X-ray', 'Sputum GeneXpert MTB/RIF'])
    assert($('body').text().includes('Diagnostic test · Non-urgent'))

    const $details = await get(`orders/${ORDERED_GENEXPERT_ID}`)
    const details = $details('.details-panel').text()
    for (const shown of ['Ordered by:', 'Type: Laboratory', 'Specimen: Sputum', 'Priority: Non-urgent', 'Cough for 3 weeks']) {
      assert(details.includes(shown), details)
    }
    assertEquals($details('#edit-order').text(), 'Edit')
  })

  itParallel('says that an order of each type was not saved, leaving the list as it was', async () => {
    const { get, post } = await setupConsultation()
    const before = titles(await get('orders'))
    const posted = await Promise.all([
      post('orders/save', { orderable_id: GENEXPERT_ID, specimen: 'Sputum', priority: 'Urgent', note: 'Cough' }),
      post('orders/save', { orderable_id: CHEST_X_RAY_ID, body_site: 'Chest' }),
      post('orders/save', { orderable_id: PARACETAMOL_ID, duration_days: 3 }),
      post('orders/save', { order_id: ORDERED_GENEXPERT_ID, specimen: 'Sputum', priority: 'Emergency' }),
    ])
    for (const $ of posted) {
      assertEquals(new URL($.url).searchParams.get('warning'), 'Sample data only, so this order was not saved')
      assertEquals(titles($), before)
    }
  })

  itParallel('refuses an order missing what its type needs', async () => {
    const { postRaw } = await setupConsultation()
    const responses = await Promise.all([
      postRaw('orders/save', { orderable_id: GENEXPERT_ID, specimen: 'Blood', priority: 'Urgent' }),
      postRaw('orders/save', { orderable_id: GENEXPERT_ID, specimen: 'Sputum' }),
      postRaw('orders/save', { orderable_id: CHEST_X_RAY_ID }),
      postRaw('orders/save', { orderable_id: PARACETAMOL_ID }),
      postRaw('orders/save', { note: 'Of nothing' }),
    ])
    await Promise.all(responses.map((response) => response.body?.cancel()))
    assertEquals(responses.map(({ status }) => status), [400, 400, 400, 400, 400])
  })

  itParallel('searches orders of one type at a time', async () => {
    const { shcp } = await setupConsultation()
    async function search(query: string) {
      const response = await shcp.fetch(`/app/dummy/orders?${query}`, { headers: { accept: 'application/json' } })
      const { results } = await response.json()
      return results.map(({ name }: { name: string }) => name)
    }
    assertEquals(await search('type=laboratory&search=gene'), ['Sputum GeneXpert MTB/RIF', 'GeneXpert MTB/RIF Ultra', 'GeneXpert HIV-1 viral load'])
    assertEquals(await search('type=diagnostic_test&search=chest'), ['Chest X-ray', 'Chest CT', 'Chest ultrasound'])
    assertEquals(await search('type=regime&search=gene'), [])
  })
})
