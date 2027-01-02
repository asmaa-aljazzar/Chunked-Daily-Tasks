import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('shared queue renders an owner-only permission switch and append-only guest input', () => {
  const editor = readFileSync(new URL('./WatchQueueEditor.jsx', import.meta.url), 'utf8')
  const room = readFileSync(new URL('./SharedFocusRoom.jsx', import.meta.url), 'utf8')
  assert.match(editor, /sharedQueue && editable && onGuestPermissionChange/)
  assert.match(editor, /role="switch" aria-checked=\{allowGuestVideos\}/)
  assert.match(editor, /sharedQueue && !editable && allowGuestVideos/)
  assert.match(editor, /\(editable \|\| canAppend\) && <form/)
  assert.match(editor, /onAppend\(incoming\)/)
  assert.match(editor, /disabled=\{busy \|\| !editable\}/)
  assert.match(room, /guest_permission: enabled/)
  assert.match(room, /append_items: items/)
  assert.match(room, /queue_revision: state.queue_revision/)
})
