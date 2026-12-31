import test from 'node:test'
import assert from 'node:assert/strict'
import { quickTaskInput } from './quickTask.js'

test('quick entry needs only a title and saves into the chosen chunk and date', () => {
  const task = quickTaskInput('  Read chapter one  ', '2027-01-03', '42')
  assert.deepEqual(task, { title: 'Read chapter one', plannedDate: '2027-01-03', chunkId: 42, priority: 'medium' })
})

test('quick entry refuses blank titles, invalid dates, oversized titles and missing chunks', () => {
  assert.equal(quickTaskInput('  ', '2026-12-31', 1), null)
  assert.equal(quickTaskInput('x'.repeat(81), '2026-12-31', 1), null)
  assert.equal(quickTaskInput('Read', '2027-02-30', 1), null)
  assert.equal(quickTaskInput('Read', '2026-12-31', null), null)
  assert.equal(quickTaskInput('Read', '2026-12-31', -1), null)
  assert.equal(quickTaskInput('x'.repeat(80), '2026-12-31', 1).title.length, 80)
})
