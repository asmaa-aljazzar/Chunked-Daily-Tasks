import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const component = readFileSync(new URL('./RoomCommunication.jsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./roomCommunication.css', import.meta.url), 'utf8')
const hook = readFileSync(new URL('./media/useStudyMedia.js', import.meta.url), 'utf8')
test('connection notice is outside toolbar sizing and can explicitly reconnect here', () => {
  assert.match(component, /<details className="room-tools__notice">/)
  assert.match(component, /media\.reconnect\(reservationConflict\)/)
  assert.match(styles, /\.room-tools__notice\s*\{\s*position:\s*absolute;/)
  assert.match(styles, /\.room-tools__notice > \.room-tools__feedback\s*\{\s*position:\s*absolute;/)
  assert.match(hook, /const takeover = takeoverNext\.current\s+takeoverNext\.current = false/)
})