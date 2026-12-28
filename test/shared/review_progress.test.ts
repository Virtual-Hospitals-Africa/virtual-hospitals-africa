import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { REVIEW_TYPES, reviewProgress, ReviewRequest } from '../../shared/consultation/reviews.ts'

const SENT_AT = '2026-12-19T09:00:00.000Z'

function progressAfter(seconds: number, request: Pick<ReviewRequest, 'type' | 'slot'>, responds: 'accepting' | 'declining' | 'never') {
  return reviewProgress(
    { reviewer_id: 'e0000000-0000-4000-8000-000000000001', sent_at: SENT_AT, ...request },
    { responds },
    new Date(new Date(SENT_AT).getTime() + seconds * 1000),
  )
}

describe('shared/consultation/reviews.ts reviewProgress', () => {
  it('goes from sent, to seen, to reviewing, to confirmed', () => {
    const statuses = [0, 6, 11, 16].map((seconds) => progressAfter(seconds, { type: 'urgent_video_call' }, 'accepting').steps.map(({ status }) => status))
    assertEquals(statuses, [
      ['done', 'current', 'upcoming', 'upcoming'],
      ['done', 'done', 'current', 'upcoming'],
      ['done', 'done', 'done', 'current'],
      ['done', 'done', 'done', 'done'],
    ])
  })

  it('ends differently for each type of request', () => {
    const confirmed = REVIEW_TYPES.map((type) => progressAfter(60, { type, slot: '2026-12-21T10:30' }, 'accepting'))
    assertEquals(confirmed.map(({ outcome }) => outcome), ['confirmed', 'confirmed', 'confirmed', 'confirmed'])
    assertEquals(
      confirmed.map(({ steps }) => steps.at(-1)?.label),
      ['Call confirmed', 'Call confirmed', 'Orders received', 'Appointment confirmed'],
    )
    assertEquals(progressAfter(60, { type: 'in_person' }, 'accepting').steps.at(-1)?.label, 'Referral accepted')
  })

  it('is declined by those who decline', () => {
    const declined = REVIEW_TYPES.map((type) => progressAfter(60, { type }, 'declining'))
    assertEquals(declined.map(({ outcome }) => outcome), ['declined', 'declined', 'declined', 'declined'])
    assertEquals(
      declined.map(({ steps }) => steps.at(-1)),
      ['Unavailable', 'Denied', 'Unavailable', 'Denied'].map((label) => ({ label, status: 'failed' as const })),
    )
  })

  it('goes unanswered after 3 minutes when an answer is needed soon, and otherwise keeps waiting', () => {
    assertEquals(REVIEW_TYPES.map((type) => progressAfter(179, { type }, 'never').outcome), ['waiting', 'waiting', 'waiting', 'waiting'])
    assertEquals(
      REVIEW_TYPES.map((type) => progressAfter(180, { type }, 'never').outcome),
      ['unanswered', 'waiting', 'unanswered', 'waiting'],
    )
  })

  it('counts down an urgent call alone', () => {
    assertEquals(progressAfter(72, { type: 'urgent_video_call' }, 'never').seconds_left, 108)
    assertEquals(progressAfter(500, { type: 'urgent_video_call' }, 'never').seconds_left, 0)
    assertEquals(progressAfter(60, { type: 'urgent_video_call' }, 'accepting').seconds_left, null)
    assertEquals(progressAfter(72, { type: 'chart_review' }, 'never').seconds_left, null)
  })

  it('has only just been sent when the time it was sent is in the future', () => {
    const { outcome, steps, seconds_left } = progressAfter(-3600, { type: 'urgent_video_call' }, 'accepting')
    assertEquals(outcome, 'waiting')
    assertEquals(steps.filter(({ status }) => status === 'done').map(({ label }) => label), ['Request sent'])
    assertEquals(seconds_left, 180)
  })
})
