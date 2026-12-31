import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { focusSessionPath, nextFloatingTimerState, showFloatingTimer } from './focusSessionPath.js'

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

test('floating timer remains visible when paused and through a phase transition across pages', () => {
  const path = '/focus-room'
  let state = nextFloatingTimerState(null, path, { time: '25:00', running: false }, true)
  assert.equal(showFloatingTimer(state, path, false), false)
  state = nextFloatingTimerState(state, path, { time: '24:30', running: true }, false)
  assert.equal(showFloatingTimer(state, path, false), true)
  state = nextFloatingTimerState(state, path, { time: '24:30', paused: true, running: false }, false)
  assert.equal(showFloatingTimer(state, path, false), true)
  assert.equal(state.snapshot.time, '24:30')
  state = nextFloatingTimerState(state, path, { time: '05:00', running: false }, false)
  assert.equal(showFloatingTimer(state, path, false), true)
  assert.equal(showFloatingTimer(state, path, true), false)
})

test('explicitly closing persists across pause updates, and a fresh in-room start reopens the timer', () => {
  const path = '/focus-room/abc'
  let state = nextFloatingTimerState(null, path, { time: '12:30', running: true }, false)
  state = { ...state, dismissed: true }
  state = nextFloatingTimerState(state, path, { time: '12:30', running: false, paused: true }, false)
  assert.equal(showFloatingTimer(state, path, false), false)
  state = nextFloatingTimerState(state, path, { time: '12:30', running: true }, true)
  assert.equal(showFloatingTimer(state, path, false), true)
  assert.equal(showFloatingTimer(state, '/focus-room/new', false), false)
  state = nextFloatingTimerState(state, '/focus-room/new', { time: '25:00', running: false }, true)
  assert.equal(showFloatingTimer(state, '/focus-room/new', false), false)
})

test('a room that is already paused when first visited is still visible outside the room', () => {
  const path = '/focus-room/shared'
  const state = nextFloatingTimerState(null, path, { time: '09:45', running: false, paused: true }, true)
  assert.equal(showFloatingTimer(state, path, false), true)
  assert.equal(showFloatingTimer(nextFloatingTimerState(state, path, { time: null }, false), path, false), false)
})

test('room implementation loads lazily on first visit and stays mounted across navigation', () => {
  const source = readFileSync(new URL('./PersistentFocusSession.jsx', import.meta.url), 'utf8')
  assert.match(source, /const FocusRoom = lazy\(\(\) => import\('\.\.\/\.\.\/pages\/user\/FocusRoom'\)\)/)
  assert.doesNotMatch(source, /import FocusRoom from/)
  assert.match(source, /\{currentPath && <div className="focus-session-surface" hidden=\{!inRoom\} inert=\{!inRoom\}>/)
  assert.match(source, /<Suspense fallback=[\s\S]*?<FocusRoom invite=\{currentPath\.split\('\/'\)\[2\]\} \/>[\s\S]*?<\/Suspense>[\s\S]*?\{children\}/)
  assert.match(source, /import '\.\.\/\.\.\/pages\/user\/focusRoom\.css'/)
})
