import test from 'node:test'
import assert from 'node:assert/strict'
import { publicRoomFeedback } from './publicRoomFeedback.js'

test('public room discovery distinguishes authorization from service and network failures', () => {
  const response = (status) => ({ response: { status, data: { message: 'Internal details must not be shown' } } })
  assert.match(publicRoomFeedback(response(401)), /Sign in/)
  assert.match(publicRoomFeedback(response(403)), /not admin accounts/)
  assert.match(publicRoomFeedback(response(409)), /not verified/)
  assert.match(publicRoomFeedback(response(429)), /wait a moment/)
  assert.match(publicRoomFeedback(response(503)), /temporarily unavailable/)
  assert.match(publicRoomFeedback({ code: 'ECONNABORTED' }), /connect/)
  assert.equal(publicRoomFeedback(response(500)), 'Could not load public rooms. Try refreshing.')
})
