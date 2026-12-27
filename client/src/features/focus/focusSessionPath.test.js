import test from 'node:test'
import assert from 'node:assert/strict'
import { focusSessionPath } from './focusSessionPath.js'

test('unrelated pages do not start a focus session', () => {
  assert.equal(focusSessionPath('/day'), null)
  assert.equal(focusSessionPath('/focus-room-settings'), null)
})
test('leaving the page retains solo or the exact shared destination', () => {
  for (const path of ['/focus-room', '/focus-room/owner-invite']) {
    const session = focusSessionPath(path)
    assert.equal(focusSessionPath('/day', session), path)
    assert.equal(focusSessionPath('/goals', session), path)
  }
})
test('explicitly leaving or choosing another room replaces the retained destination', () => {
  assert.equal(focusSessionPath('/focus-room', '/focus-room/previous'), '/focus-room')
  assert.equal(focusSessionPath('/focus-room/new', '/focus-room/previous'), '/focus-room/new')
  assert.equal(focusSessionPath('/focus-room/', '/focus-room/previous'), '/focus-room')
  assert.equal(focusSessionPath('/focus-room/invalid/deeper', '/focus-room/previous'), '/focus-room/previous')
})
