import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fitVisualViewport } from './fitVisualViewport.js'

const eventTarget = (props = {}) => Object.assign(new EventTarget(), props)
function fixture({ mobile = true, visual = true } = {}) {
  const values = new Map()
  const style = { setProperty: (key, value) => values.set(key, value), removeProperty: key => values.delete(key) }
  const media = eventTarget({ matches: mobile })
  const viewport = visual ? eventTarget({ height: 800, offsetTop: 0 }) : undefined
  const win = eventTarget({ visualViewport: viewport, innerHeight: 800, matchMedia: () => media })
  const cleanup = fitVisualViewport({ style }, win)
  return { values, media, viewport, win, cleanup }
}
test('mobile keyboard resize and viewport panning keep the drawer above the keyboard', () => {
  const { values, viewport, cleanup } = fixture()
  assert.equal(values.get('--dialog-visible-height'), '800px')
  viewport.height = 430
  viewport.dispatchEvent(new Event('resize'))
  assert.equal(values.get('--dialog-visible-height'), '430px')
  viewport.offsetTop = 70
  viewport.dispatchEvent(new Event('scroll'))
  assert.equal(values.get('--dialog-visible-top'), '70px')
  viewport.height = 800; viewport.offsetTop = 0
  viewport.dispatchEvent(new Event('resize'))
  assert.equal(values.get('--dialog-visible-height'), '800px')
  assert.equal(values.get('--dialog-visible-top'), '0px')
  cleanup()
  viewport.height = 430; viewport.dispatchEvent(new Event('resize'))
  assert.equal(values.size, 0)
})
test('desktop retains its normal layout and older browsers fall back to innerHeight', () => {
  const { values, media, cleanup } = fixture({ mobile: false })
  assert.equal(values.size, 0)
  media.matches = true; media.dispatchEvent(new Event('change'))
  assert.equal(values.get('--dialog-visible-height'), '800px')
  cleanup()
  const legacy = fixture({ visual: false })
  legacy.win.innerHeight = 320; legacy.win.dispatchEvent(new Event('resize'))
  assert.equal(legacy.values.get('--dialog-visible-height'), '320px')
  legacy.cleanup()
})
test('only the chat drawer opts in and the composer remains outside the message scroll', () => {
  const chat = readFileSync(new URL('../../features/focus/RoomCommunication.jsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../../features/focus/roomCommunication.css', import.meta.url), 'utf8')
  assert.match(chat, /className="room-chat-drawer" contentClassName="room-chat-drawer__content" keyboardAware/)
  assert.match(css, /height: var\(--dialog-visible-height, 100dvh\)/)
  assert.match(css, /\.room-chat-drawer \.room-chat__form \{ flex: 0 0 auto;/)
})