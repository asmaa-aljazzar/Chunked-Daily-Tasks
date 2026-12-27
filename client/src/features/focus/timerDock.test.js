import test from 'node:test'
import assert from 'node:assert/strict'
import { nearestTimerDock, timerAnchors, timerDockPosition } from './timerDock.js'

const viewport = { width: 1200, height: 800 }
const size = { width: 192, height: 120 }

test('eight distinct edge positions include corners and edge centers, with no center overlay', () => {
  const points = timerAnchors.map((anchor) => timerDockPosition(anchor.id, viewport, size))
  assert.equal(new Set(points.map((point) => `${point.left},${point.top}`)).size, 8)
  assert.deepEqual(timerDockPosition('top-center', viewport, size), { left: 504, top: 12 })
  assert.deepEqual(timerDockPosition('right-center', viewport, size), { left: 996, top: 340 })
  for (const point of points) {
    assert.ok(point.left >= 12 && point.left + size.width <= viewport.width - 12)
    assert.ok(point.top >= 12 && point.top + size.height <= viewport.height - 12)
  }
})

test('releasing close to each edge destination snaps back to it', () => {
  for (const anchor of timerAnchors) {
    const point = timerDockPosition(anchor.id, viewport, size)
    assert.equal(nearestTimerDock({ left: point.left + 8, top: point.top - 8 }, viewport, size), anchor.id)
  }
  assert.equal(nearestTimerDock({ left: -1000, top: -1000 }, viewport, size), 'top-left')
  assert.equal(nearestTimerDock({ left: 3000, top: 2000 }, viewport, size), 'bottom-right')
})

test('docked timer remains inside a resized viewport, including tight dimensions', () => {
  for (const bounds of [{ width: 320, height: 480 }, { width: 200, height: 125 }]) {
    for (const anchor of timerAnchors) {
      const point = timerDockPosition(anchor.id, bounds, size)
      assert.ok(point.left >= 0 && point.left + size.width <= bounds.width)
      assert.ok(point.top >= 0 && point.top + size.height <= bounds.height)
    }
  }
  assert.deepEqual(timerDockPosition('top-left', { width: 100, height: 60 }, size), { left: 0, top: 0 })
})
