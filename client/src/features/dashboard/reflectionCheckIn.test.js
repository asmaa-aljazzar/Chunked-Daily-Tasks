import test from 'node:test'
import assert from 'node:assert/strict'
import { reflectionQuestion, reflectionCheckIn, reflectionWeek } from './reflectionCheckIn.js'

test('reflection question is stable for the local date, rotates each day and has a fallback', () => {
  assert.equal(reflectionQuestion('2026-12-31'), reflectionQuestion('2026-12-31'))
  assert.notEqual(reflectionQuestion('2026-12-31'), reflectionQuestion('2027-01-01'))
  assert.ok(reflectionQuestion('invalid'))
})

test('seven date keys cross year boundaries without shifts', () => {
  assert.deepEqual(reflectionWeek('2027-01-02'), ['2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02'])
  assert.deepEqual(reflectionWeek('invalid'), [])
  assert.deepEqual(reflectionWeek('2026-02-31'), [])
})

test('weekly status counts distinct written days and adapts today action', () => {
  const today = '2026-12-31'
  const summary = reflectionCheckIn({ today, written_dates: [today, '2026-12-27', today] }, today)
  assert.equal(summary.status, 'Reflected today')
  assert.equal(summary.action, 'Continue reflection')
  assert.equal(summary.count, 2)
  assert.equal(summary.days.length, 7)
  assert.equal(summary.days.at(-1).written, true)
  const empty = reflectionCheckIn({ today, written_dates: [] }, today)
  assert.equal(empty.status, 'Not written yet')
  assert.equal(empty.action, "Write today's reflection")
  assert.equal(empty.count, 0)
  assert.ok(empty.days.every(day => day.written === false))
})

test('unavailable, loading, mismatched and malformed metadata cannot invent check-ins', () => {
  const today = '2026-12-31'
  for (const summary of [
    reflectionCheckIn(null, today, 'loading'),
    reflectionCheckIn(null, today, 'error'),
    reflectionCheckIn({ today: '2026-12-30', written_dates: [] }, today),
    reflectionCheckIn({ today, written_dates: ['2027-01-01'] }, today),
    reflectionCheckIn({ today }, today),
  ]) {
    assert.equal(summary.ready, false)
    assert.equal(summary.action, 'Open reflections')
    assert.equal(summary.days.length, 7)
    assert.ok(summary.days.every(day => day.written === null))
    assert.ok(summary.status)
  }
})
