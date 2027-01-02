import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('room toolbar DOM and keyboard order are Camera, Mic, Chat, separator, People', () => {
  const source = readFileSync(new URL('./RoomCommunication.jsx', import.meta.url), 'utf8')
  const bar = source.slice(source.indexOf('className="room-tools__bar"'), source.indexOf('{feedback && <RoomMediaNotice'))
  const markers = ["icon={media.localVideo", "icon={joined && !muted", 'icon="chat"', 'className="room-tools__separator"', 'icon="people"']
  const indices = markers.map(marker => bar.indexOf(marker))
  assert.ok(indices.every(index => index >= 0))
  assert.deepEqual(indices, [...indices].sort((a, b) => a - b))
})

test('chat uses a compact separate unread dot while people uses a numeric badge', () => {
  const source = readFileSync(new URL('./RoomCommunication.jsx', import.meta.url), 'utf8')
  const styles = readFileSync(new URL('./roomCommunication.css', import.meta.url), 'utf8')
  assert.ok(source.includes('badge === true ? "room-tools__badge room-tools__badge--dot"'))
  assert.match(source, /icon="chat" badge=\{[^}]*\? true : undefined\}/)
  assert.ok(source.includes('icon="people" badge={room.members.length}'))
  assert.match(styles, /\.room-tools__button > \.room-tools__badge\s*\{[^}]*block-size: 14px;[^}]*line-height: 1;/)
  assert.match(styles, /\.room-tools__button > \.room-tools__badge--dot\s*\{[^}]*block-size: 8px;/)
})
