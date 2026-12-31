import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarLabels } from './reflectionCalendarLabels.js'

test('Arabic calendar uses compact unique weekday labels and Arabic numerals', () => {
  const labels = calendarLabels('ar')
  assert.equal(labels.rtl, true)
  assert.equal(labels.weekdays.length, 7)
  assert.equal(new Set(labels.weekdays.map(({ short }) => short)).size, 7)
  assert.ok(labels.weekdays.every(({ short, full }) => short.length <= 2 && full.length > 2))
  assert.equal(labels.number.format(12), '١٢')
  assert.equal(labels.weekdays[0].full, 'الأحد')
  assert.equal(labels.weekdays[6].full, 'السبت')
})

test('English calendar retains familiar Sunday-first weekday labels and numbers', () => {
  const labels = calendarLabels('en')
  assert.equal(labels.rtl, false)
  assert.deepEqual(labels.weekdays.map(({ short }) => short), ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
  assert.equal(labels.number.format(12), '12')
})
