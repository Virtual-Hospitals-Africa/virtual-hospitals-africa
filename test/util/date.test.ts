import { assertEquals } from 'std/assert/assert_equals.ts'
import {
  datetimeLocalInJohannesburg,
  datetimeLocalToJohannesburg,
  formatJohannesburg,
  inclusiveDuration,
  inclusiveEndDate,
  prettyPatientDateOfBirth,
} from '../../util/date.ts'
import { describe, it } from 'std/testing/bdd.ts'

describe('date', () => {
  describe('datetimeLocalToJohannesburg', () => {
    it('gives the moment entered in a datetime-local input, with or without seconds', () => {
      assertEquals(datetimeLocalToJohannesburg('2026-12-01T09:30'), '2026-12-01T09:30:00+02:00')
      assertEquals(datetimeLocalToJohannesburg('2026-12-01T09:30:15'), '2026-12-01T09:30:15+02:00')
    })

    it('is undone by datetimeLocalInJohannesburg', () => {
      assertEquals(datetimeLocalInJohannesburg(new Date(datetimeLocalToJohannesburg('2026-12-01T00:05'))), '2026-12-01T00:05')
    })
  })

  describe('prettyPatientDateOfBirth', () => {
    it('formats a date, day first', () => {
      const dob = prettyPatientDateOfBirth('1990-03-01')
      assertEquals(dob, '1 March 1990')
    })
  })
  describe('formatJohannesburg', () => {
    it('converts between timezones', () => {
      const formatted = formatJohannesburg('2025-11-07T09:30:00-05:00')
      assertEquals(formatted, '2025-11-07T16:30:00+02:00')
    })

    it('gives the start of the day in Johannesburg', () => {
      const formatted = formatJohannesburg('2025-11-07')
      assertEquals(formatted, '2025-11-07T00:00:00+02:00')
    })

    it('handles parsed dates', () => {
      const formatted = formatJohannesburg({
        year: '2025',
        month: '11',
        day: '7',
        timezone: 'Africa/Johannesburg',
      })
      assertEquals(formatted, '2025-11-07T00:00:00+02:00')
    })
  })
  describe('inclusiveDuration', () => {
    it('includes both the start and the end', () => {
      assertEquals(inclusiveDuration('2026-12-01', '2026-12-01'), { value: 1, units: 'day' })
      assertEquals(inclusiveDuration('2026-12-01', '2026-12-10'), { value: 10, units: 'day' })
    })

    it('is in the largest units it is a whole number of', () => {
      assertEquals(inclusiveDuration('2026-12-01', '2026-12-07'), { value: 1, units: 'week' })
      assertEquals(inclusiveDuration('2026-12-01', '2026-12-28'), { value: 4, units: 'week' })
      assertEquals(inclusiveDuration('2026-01-15', '2026-04-14'), { value: 3, units: 'month' })
      assertEquals(inclusiveDuration('2026-01-01', '2026-01-31'), { value: 1, units: 'month' })
      assertEquals(inclusiveDuration('2026-02-01', '2026-02-28'), { value: 1, units: 'month' })
      assertEquals(inclusiveDuration('2025-03-01', '2027-02-28'), { value: 2, units: 'year' })
      assertEquals(inclusiveDuration('2026-01-15', '2027-04-14'), { value: 15, units: 'month' })
    })

    it('counts days across a change of month or year', () => {
      assertEquals(inclusiveDuration('2026-12-30', '2027-01-02'), { value: 4, units: 'day' })
    })

    it('is null unless both are dates and the end is on or after the start', () => {
      assertEquals(inclusiveDuration('2026-12-02', '2026-12-01'), null)
      assertEquals(inclusiveDuration('', '2026-12-01'), null)
      assertEquals(inclusiveDuration('2026-12-01', ''), null)
      assertEquals(inclusiveDuration('2026-13-01', '2026-13-02'), null)
    })
  })
  describe('inclusiveEndDate', () => {
    it('is the end an inclusive duration was taken to', () => {
      for (
        const [start, end] of [
          ['2026-12-01', '2026-12-01'],
          ['2026-12-01', '2026-12-07'],
          ['2026-12-30', '2027-01-02'],
          ['2026-01-15', '2026-04-14'],
          ['2026-01-31', '2026-03-30'],
          ['2025-03-01', '2027-02-28'],
          ['2026-01-15', '2027-04-14'],
        ]
      ) {
        assertEquals(inclusiveEndDate(start, inclusiveDuration(start, end)!), end)
      }
    })

    it('stays within a month that is too short to have the day', () => {
      assertEquals(inclusiveEndDate('2026-01-31', { value: 1, units: 'month' }), '2026-02-27')
      assertEquals(inclusiveEndDate('2024-02-29', { value: 1, units: 'year' }), '2025-02-27')
    })
  })
})
