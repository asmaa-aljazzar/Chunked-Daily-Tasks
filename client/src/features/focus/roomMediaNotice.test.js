import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { roomNoticePlacement } from './roomNoticePlacement.js'
const component = readFileSync(new URL('./RoomCommunication.jsx', import.meta.url), 'utf8')
const notice = readFileSync(new URL('./RoomMediaNotice.jsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./roomCommunication.css', import.meta.url), 'utf8')
const hook = readFileSync(new URL('./media/useStudyMedia.js', import.meta.url), 'utf8')
test('connection notice is outside toolbar sizing and can explicitly reconnect here', () => {
  assert.match(component, /<RoomMediaNotice feedback=\{feedback\}/)
  assert.match(component, /media\.reconnect\(reservationConflict\)/)
  assert.match(styles, /\.room-tools__notice\s*\{\s*position:\s*absolute;/)
  assert.match(styles, /\.room-tools__feedback-portal\s*\{\s*position:\s*fixed;/)
  assert.match(notice, /document\.fullscreenElement \|\| document\.body/)
  assert.match(hook, /const takeover = takeoverNext\.current\s+takeoverNext\.current = false/)
})
test('notice fits within small phones and stays on the workspace side of either sidebar', () => {
  for (const width of [320, 375, 390, 430, 1024, 1440]) {
    const view = { left: 0, right: width, top: 0, bottom: 640 }
    for (const workspace of [{ left: 0, right: width }, { left: width > 600 ? 260 : 0, right: width }, { left: 0, right: width > 600 ? width - 260 : width }]) {
      for (const x of [workspace.left + 14, (workspace.left + workspace.right)/2, workspace.right - 40]) {
        for (const rtl of [true, false]) {
          const p = roomNoticePlacement({ left: x, right: x+26, top: 120, bottom: 146 }, view, workspace, 160, rtl)
          assert.ok(p.left >= workspace.left + 12)
          assert.ok(p.left + p.width <= workspace.right - 12)
          assert.ok(p.top >= 12 && p.top + 160 <= 628)
        }
      }
    }
  }
})
test('notice opens above a low anchor and respects scrolled visual viewport', () => {
  const p = roomNoticePlacement({ left: 80, right: 106, top: 480, bottom: 506 }, { left: 20, right: 350, top: 100, bottom: 520 }, null, 160)
  assert.ok(p.top >= 112 && p.top + 160 < 480)
  assert.ok(p.left >= 32 && p.left+p.width <= 338)
})
test('the explicit connection popup is the only visible warning, without a native title tooltip', () => {
  assert.doesNotMatch(notice, /title=\{feedback\}/)
  assert.equal((notice.match(/className="room-tools__feedback room-tools__feedback-portal"/g) ?? []).length, 1)
  assert.match(notice, /aria-expanded=\{open && visible\}/)
})