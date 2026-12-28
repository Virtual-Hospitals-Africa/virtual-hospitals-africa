import { afterAll, beforeAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type { CheerioAPI } from 'cheerio'
import db from '../../../../../db/db.ts'
import { events } from '../../../../../db/models/events.ts'
import { weekdaysAfter } from '../../../../../shared/consultation/dates.ts'
import type { ReviewType } from '../../../../../shared/consultation/reviews.ts'
import { todayISOInJohannesburg } from '../../../../../util/date.ts'
import { exists } from '../../../../../util/exists.ts'
import { describeParallel, itParallel } from '../../../../_helpers/testParallel.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { setupConsultation } from './_setup.ts'

const DR_DUBE_ID = 'e0000000-0000-4000-8000-000000000001'
const TB_CLINIC_ID = 'e0000000-0000-4000-8000-000000000002'
// Who never answers
const DR_MOYO_ID = 'e0000000-0000-4000-8000-000000000003'
// Who declines
const DR_NCUBE_ID = 'e0000000-0000-4000-8000-000000000004'

const SLOT = '2026-12-21T10:30'

function secondsAgo(seconds: number) {
  return new Date(Date.now() - seconds * 1000).toISOString()
}

// The page of a request sent so long ago
function requested(type: ReviewType, reviewer_id: string, seconds_ago: number, others: Record<string, string> = {}) {
  return `request_review?${new URLSearchParams({ type, reviewer_id, sent_at: secondsAgo(seconds_ago), ...others })}`
}

function stepStatuses($: CheerioAPI) {
  return Object.fromEntries($('#review-tracker li').map((_index, li) => [[$(li).text(), $(li).attr('data-status')]]).toArray())
}

function reviewerNames($: CheerioAPI) {
  return $('.reviewer-card').map((_index, card) => $(card).find('span.font-medium.text-gray-800').first().text()).toArray()
}

describeParallel('/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/consultation/request_review', () => {
  beforeAll(waitUntilTestServerUp)
  beforeAll(() => events.initializeAllProcessedPubSub())
  afterAll(() => events.closeAllProcessedPubSub({ graceful: false }))
  afterAll(() => db.destroy())

  itParallel('suggests who to ask, and can be skipped', async () => {
    const { get, post, completeStepsBefore, consultationRoute } = await setupConsultation()
    await completeStepsBefore('request_review')
    const $ = await get('request_review')
    assertEquals(reviewerNames($), ['Dr. Funani Dube', 'TB Clinic', 'Dr. Tariro Moyo'])
    assertEquals($('#skip-review').text(), 'Skip')

    const { pathname, search } = new URL((await post('request_review')).url)
    assertEquals([pathname, search], [consultationRoute('close_visit'), ''])
  })

  itParallel('searches people, facilities and specialties', async () => {
    const { shcp } = await setupConsultation()
    async function search(tab: string) {
      const response = await shcp.fetch(`/app/dummy/reviewers?tab=${tab}&search=pulm`, { headers: { accept: 'application/json' } })
      const { results } = await response.json()
      return results
    }
    const [people, facilities, specialties] = await Promise.all(['people', 'facilities', 'specialties'].map(search))
    assertEquals(people.map(({ name }: { name: string }) => name), ['Dr. Funani Dube', 'Dr. Simba Ncube'])
    assertEquals(facilities.map(({ name }: { name: string }) => name), ['TB Clinic', 'Chest Clinic'])
    assertEquals(specialties, [{ id: 'Pulmonology', name: 'Pulmonology', description: '2 specialists · nearest 42 km' }])
  })

  itParallel('shows the details of who could be asked', async () => {
    const { get } = await setupConsultation()
    const $ = await get(`request_review/${DR_DUBE_ID}`)
    const details = $('#reviewer').text()
    for (const shown of ['Pulmonologist', 'Gweru Provincial Hospital · 42 km', 'Online now', 'About 5 minutes']) {
      assert(details.includes(shown), details)
    }
    assertEquals($('#request-review').text(), 'Request review')
  })

  itParallel('sends an urgent call and a chart review with the reason', async () => {
    const { get, post, consultationRoute } = await setupConsultation()
    for (const type of ['urgent_video_call', 'chart_review'] as const) {
      const ask = `request_review/ask?type=${type}&reviewer_id=${DR_DUBE_ID}`
      assertEquals((await get(ask))('textarea[name=reason]').length, 1)
      const $sent = await post(ask, { reason: 'Suspected pulmonary TB' })
      const { pathname, searchParams } = new URL($sent.url)
      assertEquals(pathname, consultationRoute('request_review'))
      assertEquals(searchParams.get('type'), type)
      assertEquals(searchParams.get('warning'), 'Sample data only, so no request was sent')
      assertEquals(stepStatuses($sent)['Request sent'], 'done')
    }
  })

  itParallel('schedules a call by picking a time, then giving the reason', async () => {
    const { get, post } = await setupConsultation()
    const day = exists(weekdaysAfter(todayISOInJohannesburg(), 5).at(1))
    const ask = `request_review/ask?type=scheduled_video_call&reviewer_id=${DR_DUBE_ID}`
    const $pick = await get(ask)
    assertEquals($pick('input[name=day]').length, 5)
    assertEquals($pick('input[name=time]').length, 6)

    const $reason = await post(ask, { day, time: '10:30' })
    const with_slot = new URL($reason.url)
    assertEquals(with_slot.searchParams.get('slot'), `${day}T10:30`)
    assertEquals($reason('textarea[name=reason]').length, 1)

    const $sent = await post(`request_review/ask${with_slot.search}`, { reason: 'Suspected pulmonary TB' })
    assertEquals(new URL($sent.url).searchParams.get('slot'), `${day}T10:30`)
    assert($sent('#review-outcome').text().includes("Waiting for Dr. Dube's office to confirm"))
  })

  itParallel('refers in person with or without an appointment', async () => {
    const { get, post } = await setupConsultation()
    const ask = `request_review/ask?type=in_person&reviewer_id=${TB_CLINIC_ID}`
    assertEquals((await get(ask))('input[name=priority]').length, 4)

    const referral = { priority: 'Non-urgent', reason: 'Suspected pulmonary TB' }
    const $without = await post(ask, { ...referral, appointment: 'without' })
    assertEquals(new URL($without.url).searchParams.get('slot'), null)
    assertEquals($without('#review-outcome').text(), 'Waiting for the TB Clinic to confirm')

    const $book = await post(ask, { ...referral, appointment: 'book' })
    const day = exists(weekdaysAfter(todayISOInJohannesburg(), 5).at(0))
    const $with = await post(`request_review/ask${new URL($book.url).search}`, { day, time: '09:00' })
    assertEquals(new URL($with.url).searchParams.get('slot'), `${day}T09:00`)
  })

  itParallel('refuses what is incomplete, and a time that is not available', async () => {
    const { postRaw } = await setupConsultation()
    const responses = await Promise.all([
      postRaw(`request_review/ask?type=urgent_video_call&reviewer_id=${DR_DUBE_ID}`, { reason: ' ' }),
      postRaw(`request_review/ask?type=in_person&reviewer_id=${TB_CLINIC_ID}`, { reason: 'TB', appointment: 'without' }),
      postRaw(`request_review/ask?type=scheduled_video_call&reviewer_id=${DR_DUBE_ID}`, { day: '2020-01-01', time: '09:00' }),
      postRaw(`request_review/ask?type=house_call&reviewer_id=${DR_DUBE_ID}`, { reason: 'TB' }),
    ])
    await Promise.all(responses.map((response) => response.body?.cancel()))
    assertEquals(responses.map(({ status }) => status), [400, 400, 400, 404])
  })

  itParallel('follows an urgent call from being answered to what was advised', async () => {
    const { get, consultationRoute } = await setupConsultation()
    const $waiting = await get(requested('urgent_video_call', DR_DUBE_ID, 0))
    assert($waiting('#review-countdown').text().match(/^[23]:\d\d$/))
    assertEquals($waiting('#ask-someone-else').text(), 'Call someone else')
    assertEquals($waiting('#join-call').length, 0)

    const $confirmed = await get(requested('urgent_video_call', DR_DUBE_ID, 60))
    assertEquals(stepStatuses($confirmed)['Call confirmed'], 'done')
    const join = new URL(exists($confirmed('#join-call').attr('href')), 'https://localhost')
    assertEquals(join.pathname, consultationRoute('request_review'))

    const $after = await get(`request_review${join.search}`)
    assert($after('#review-call').text().includes('Video call with Dr. Funani Dube'))
    assert($after('#review-advice').text().includes('Collect sputum today.'))
    assertEquals($after('#ask-someone-else').text(), 'Ask someone else')
    assertEquals($after('#ask-someone-else').attr('href'), consultationRoute('request_review'))
  })

  itParallel('says when no one answered, and when a request was declined', async () => {
    const { get } = await setupConsultation()
    const [$urgent, $chart, $scheduled, $in_person] = await Promise.all([
      get(requested('urgent_video_call', DR_MOYO_ID, 200)),
      get(requested('chart_review', DR_MOYO_ID, 200)),
      get(requested('scheduled_video_call', DR_NCUBE_ID, 60, { slot: SLOT })),
      get(requested('in_person', DR_NCUBE_ID, 60)),
    ])
    assertEquals(stepStatuses($urgent), { 'Request sent': 'done', Seen: 'upcoming', 'Reviewing case': 'upcoming', Unavailable: 'failed' })
    assertEquals($urgent('#review-countdown').text(), '0:00')
    assertEquals(stepStatuses($chart)['Unavailable'], 'failed')
    assertEquals(stepStatuses($scheduled)['Denied'], 'failed')
    assert($scheduled('#review-outcome').text().includes("From Dr. Ncube's office"))
    assertEquals($in_person('#ask-someone-else').text(), 'Refer elsewhere')
  })

  itParallel('shows what was confirmed', async () => {
    const { get } = await setupConsultation()
    const [$scheduled, $chart, $in_person] = await Promise.all([
      get(requested('scheduled_video_call', DR_DUBE_ID, 60, { slot: SLOT })),
      get(requested('chart_review', DR_DUBE_ID, 60)),
      get(requested('in_person', TB_CLINIC_ID, 60, { slot: SLOT })),
    ])
    assert($scheduled('#review-outcome').text().includes('Monday 21 December, 10:30'))
    assert($chart('#review-advice').text().includes('Continue amoxicillin.'))
    assert($in_person('#review-outcome').text().includes('TB Clinic, Gweru Provincial Hospital · 42 km'))
  })

  itParallel('moves the patient to the waiting room while waiting for an answer', async () => {
    const { get, shcp, clinic } = await setupConsultation()
    const $ = await get(requested('scheduled_video_call', DR_MOYO_ID, 0, { slot: SLOT }))
    const action = exists($('#move-to-waiting-room').attr('formaction'))
    const $waiting_room = await shcp.fetchCheerio(action, { method: 'POST' })
    const { pathname, searchParams } = new URL($waiting_room.url)
    assertEquals(pathname, `/app/organizations/${clinic.id}/waiting_room`)
    assert(searchParams.get('success')?.endsWith('has been moved to the waiting room'))
  })

  itParallel('carries the request on to closing', async () => {
    const { post, completeStepsBefore, consultationRoute } = await setupConsultation()
    await completeStepsBefore('request_review')
    const $close = await post(requested('chart_review', DR_DUBE_ID, 60))
    const { pathname, searchParams } = new URL($close.url)
    assertEquals(pathname, consultationRoute('close_visit'))
    assertEquals([searchParams.get('type'), searchParams.get('reviewer_id')], ['chart_review', DR_DUBE_ID])
  })

  itParallel('starts over when the request in the query makes no sense', async () => {
    const { get } = await setupConsultation()
    const $ = await get('request_review?type=chart_review&reviewer_id=nobody&sent_at=yesterday')
    assertEquals($('#suggested-reviewers').length, 1)
  })
})
