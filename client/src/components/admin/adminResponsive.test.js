import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createAdminNavigation, resizeAdminNavigation, toggleAdminNavigation, closeMobileAdminNavigation } from './adminNavigationState.js'
import { formatAdminDate } from './adminDate.js'

test('resizing from desktop to mobile collapses the rail, overlay never changes desktop preference', () => {
  let state = createAdminNavigation(false)
  assert.equal(state.desktopCollapsed, false)
  state = resizeAdminNavigation(state, true)
  assert.equal(state.mobileExpanded, false)
  state = toggleAdminNavigation(state)
  assert.equal(state.mobileExpanded, true)
  assert.equal(state.desktopCollapsed, false)
  state = closeMobileAdminNavigation(state)
  assert.equal(state.mobileExpanded, false)
  state = resizeAdminNavigation(state, false)
  assert.equal(state.desktopCollapsed, false)
  state = toggleAdminNavigation(state)
  state = resizeAdminNavigation(resizeAdminNavigation(state, true), false)
  assert.equal(state.desktopCollapsed, true)
})
test('missing, invalid and epoch timestamps are never represented as a real signup date', () => {
  for (const value of [null, undefined, '', 'not a date', 0, '1970-01-01T00:00:00Z', '0000-00-00', false]) {
    assert.equal(formatAdminDate(value), 'Unknown')
  }
  assert.equal(formatAdminDate('2026-12-31T12:00:00Z'), new Date('2026-12-31T12:00:00Z').toLocaleDateString())
  assert.equal(formatAdminDate('2026-12-31T12:00:00Z', { time: true }), new Date('2026-12-31T12:00:00Z').toLocaleString())
})
test('all populated admin record views use labelled cells with an accessible narrow layout', () => {
  const labels = { Users: ['Name','Email','Role','Verification','Joined','Details'], Feedback: ['From','Subject','Category','Status','Received','Actions'], Rooms: ['Room','Host','Participants','Camera policy','Status','Action'], BetaRequests: ['Tester','Note','Status','Accounts','Invite expires','Actions'], Overview: ['Name','Email','Role'] }
  for (const [page, expected] of Object.entries(labels)) {
    const source = readFileSync(new URL('../../pages/admin/'+page+'.jsx', import.meta.url), 'utf8')
    assert.deepEqual([...source.matchAll(/<td role="cell" data-label="([^"]+)"/g)].map(m=>m[1]), expected, page)
    assert.match(source, /admin-record-scroll admin-record-table/)
    assert.match(source, /tabIndex=\{0\}/)
  }
  const css = readFileSync(new URL('../../layouts/admin/AdminLayout.css', import.meta.url), 'utf8')
  assert.match(css, /@container admin-records \(max-width: 760px\)/)
  assert.match(css, /content: attr\(data-label\)/)
  assert.match(css, /admin-sidebar-frame\[data-mobile="true"\].*width: 4rem/s)
})