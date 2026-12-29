import test from 'node:test'
import assert from 'node:assert/strict'
import { focusTooltipPosition } from './focusTooltipPosition.js'

test('tooltip stays centered above the active bar', () => {
  assert.deepEqual(focusTooltipPosition({ left: 90, top: 100, width: 40 }, 100, 40, 400, 300), { left: 60, top: 52 })
})
test('tooltip stays inside the edges and falls below the bar top when needed', () => {
  assert.deepEqual(focusTooltipPosition({ left: 380, top: 15, width: 20 }, 100, 40, 400, 300), { left: 290, top: 23 })
  assert.deepEqual(focusTooltipPosition({ left: 0, top: 80, width: 20 }, 100, 40, 400, 300), { left: 10, top: 32 })
})