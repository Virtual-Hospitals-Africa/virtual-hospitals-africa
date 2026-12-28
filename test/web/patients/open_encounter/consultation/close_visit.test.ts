import { afterAll, before } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import waitUntilTestServerUp from 'test/_helpers/waitUntilTestServerUp.ts'
import db from '../../../../../db/db.ts'
import { events } from '../../../../../db/models/events.ts'
import { patient_encounters } from '../../../../../db/models/patient_encounters.ts'
import { ASTHMA } from '../../../../../shared/snomed_concepts.ts'
import { setupConsultation } from './_setup.ts'

describeParallel('/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/consultation/close_visit', () => {
  before(waitUntilTestServerUp)
  before(() => events.initializeAllProcessedPubSub())
  afterAll(() => db.destroy())
  afterAll(() => events.closeAllProcessedPubSub({ graceful: false }))

  itParallel('closes the encounter and returns to the waiting room', async () => {
    const { clinic, patient_encounter_id, completeStepsBefore, get, post } = await setupConsultation()
    await completeStepsBefore('close_visit')

    const $close_visit = await get('close_visit')
    assertEquals($close_visit('#consultation-submit').text(), 'Close consultation')

    const $waiting_room = await post('close_visit')
    const { pathname, searchParams } = new URL($waiting_room.url)
    assertEquals(pathname, `/app/organizations/${clinic.id}/waiting_room`)
    assertEquals(searchParams.get('success'), 'Consultation closed')

    const encounter = await patient_encounters.getById(db, patient_encounter_id)
    assert(!patient_encounters.isOpen(encounter))
  })

  itParallel('begins the discharge notes with what came of asking for a review, closing whichever it is', async () => {
    const { patient_encounter_id, completeStepsBefore, get, post } = await setupConsultation()
    await completeStepsBefore('close_visit')

    const blocks = ['#discharge-advice', '#discharge-waiting', '#discharge-appointment', '#discharge-review-declined']
    async function blocksShown(query: Record<string, string>) {
      const $ = await get(`close_visit?${new URLSearchParams(query)}`)
      assertEquals($('#discharge-medicines').length, 1)
      assertEquals($('#discharge-tests').length, 1)
      return blocks.filter((block) => $(block).length)
    }

    const sent_at = new Date(Date.now() - 60 * 1000).toISOString()
    const joined_at = new Date().toISOString()
    const slot = '2026-12-21T10:30'
    const accepting = 'e0000000-0000-4000-8000-000000000001'
    const never_answering = 'e0000000-0000-4000-8000-000000000003'
    const declining = 'e0000000-0000-4000-8000-000000000004'

    const shown = await Promise.all([
      blocksShown({ type: 'chart_review', reviewer_id: accepting, sent_at }),
      blocksShown({ type: 'urgent_video_call', reviewer_id: accepting, sent_at, joined_at }),
      blocksShown({ type: 'chart_review', reviewer_id: never_answering, sent_at }),
      blocksShown({ type: 'scheduled_video_call', reviewer_id: accepting, sent_at, slot }),
      blocksShown({ type: 'in_person', reviewer_id: accepting, sent_at }),
      blocksShown({ type: 'in_person', reviewer_id: declining, sent_at }),
      blocksShown({}),
      blocksShown({ type: 'house_call', reviewer_id: 'nobody', sent_at: 'yesterday' }),
    ])
    assertEquals(shown, [
      ['#discharge-advice'],
      ['#discharge-advice'],
      ['#discharge-waiting'],
      ['#discharge-appointment'],
      ['#discharge-appointment'],
      ['#discharge-review-declined'],
      [],
      [],
    ])

    await post(`close_visit?${new URLSearchParams({ type: 'chart_review', reviewer_id: accepting, sent_at })}`)
    assert(!patient_encounters.isOpen(await patient_encounters.getById(db, patient_encounter_id)))
  })

  itParallel('tells the patient what was found, other than what is improbable, and leaves out stopped medicines', async () => {
    const { completeStepsBefore, get, post } = await setupConsultation()
    await completeStepsBefore('close_visit')
    await post('diagnoses/save', { snomed_concept_id: ASTHMA.id, certainty: 'probable' })
    const $probable = await get('close_visit')
    assertEquals($probable('#discharge-found p').text(), 'Probable asthma')
    const medicines = $probable('#discharge-medicines').text()
    assert(medicines.includes('Take 1 capsule three times daily for 5 days, take with food'), medicines)
    assert(!medicines.includes('Ibuprofen'), medicines)

    await post('diagnoses/save', { snomed_concept_id: ASTHMA.id, certainty: 'improbable' })
    const $improbable = await get('close_visit')
    assertEquals($improbable('#discharge-found').length, 0)
  })

  itParallel('sends the health worker to the incomplete step rather than closing', async () => {
    const { patient_encounter_id, consultationRoute, completeStepsBefore, post } = await setupConsultation()
    await completeStepsBefore('diagnoses')

    const $diagnoses = await post('close_visit')
    const { pathname, searchParams } = new URL($diagnoses.url)
    assertEquals(pathname, consultationRoute('diagnoses'))
    assert(searchParams.get('warning'))

    const encounter = await patient_encounters.getById(db, patient_encounter_id)
    assert(patient_encounters.isOpen(encounter))
  })
})
