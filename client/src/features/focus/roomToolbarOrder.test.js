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
