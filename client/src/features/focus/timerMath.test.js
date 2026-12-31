import test from 'node:test'
import assert from 'node:assert/strict'
import { resizeTimer, sessionGoalLimit, chunkDuration } from './timerMath.js'

test('editing a running 25-minute session to 30 minutes preserves six completed minutes', () => {
  const now = 1000000
  const timer = { duration: 25 * 60000, remaining: 25 * 60000, endsAt: now + 19 * 60000, key: 'same-session' }
  const next = resizeTimer(timer, 30 * 60000, now)
  assert.equal(next.remaining, 24 * 60000)
  assert.equal(next.endsAt, now + 24 * 60000)
  assert.equal(next.key, timer.key)
})
test('paused duration edits preserve elapsed progress without restarting', () => {
  assert.deepEqual(resizeTimer({ duration: 1500000, remaining: 1140000, endsAt: null }, 1800000, 0), { duration: 1800000, remaining: 1440000, endsAt: null })
  assert.equal(resizeTimer({ duration: 1500000, remaining: 100000, endsAt: null }, 60000, 0).remaining, 0)
})
test('goal limits account for short/long breaks and chunks across midnight', () => {
  const settings = { focus: 25, short: 5, long: 15, interval: 4 }
  assert.equal(sessionGoalLimit(60, settings), 2)
  assert.equal(sessionGoalLimit(145, settings), 4)
  assert.equal(chunkDuration({ startTime: '23:00', endTime: '01:30' }), 150)
})
