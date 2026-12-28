import test from 'node:test'
import assert from 'node:assert/strict'
import { remainingChunkSeconds, upcomingRoomChunk } from './roomChunk.js'

const at = (h, m, s = 0) => new Date(2026, 11, 28, h, m, s)
test('room countdown matches an active daytime chunk and stops at its end', () => {
  const chunk = { startTime: '09:00', endTime: '12:00' }
  assert.equal(remainingChunkSeconds(chunk, at(11, 59, 30)), 30)
  assert.equal(remainingChunkSeconds(chunk, at(12, 0)), 0)
  assert.equal(remainingChunkSeconds(chunk, at(8, 0)), 0)
})
test('room countdown handles overnight chunks without a 24-hour jump', () => {
  const chunk = { startTime: '22:00', endTime: '02:00' }
  assert.equal(remainingChunkSeconds(chunk, at(23, 30)), 9000)
  assert.equal(remainingChunkSeconds(chunk, at(1, 59, 59)), 1)
  assert.equal(remainingChunkSeconds(chunk, at(2, 0)), 0)
  assert.equal(remainingChunkSeconds(null, at(12, 0)), 0)
})
test('room shows the next scheduled chunk during a gap instead of inventing an active one', () => {
  const first = { name: 'Deep work', startTime: '09:00', endTime: '12:00' }
  const next = { name: 'Afternoon projects', startTime: '13:00', endTime: '16:00' }
  assert.equal(upcomingRoomChunk([first, next], at(12, 30)), next)
  assert.equal(upcomingRoomChunk([first, next], at(19, 0)), null)
})