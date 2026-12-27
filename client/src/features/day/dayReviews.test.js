import test from 'node:test'
import assert from 'node:assert/strict'
import { sameDayChunkTasks } from './dayReviews.js'

const today = '2026-12-27'
const tasks = [
  { id: 1, chunkId: 5, plannedDate: today, completedAt: null },
  { id: 2, chunkId: 5, plannedDate: '2026-12-26', completedAt: null },
  { id: 3, chunkId: 5, plannedDate: today, completedAt: '2026-12-27T09:00:00Z' },
  { id: 4, chunkId: 6, plannedDate: today, completedAt: null },
]
test('missed-chunk review contains only unfinished tasks in that chunk today', () => {
  assert.deepEqual(sameDayChunkTasks(tasks, { chunkId: 5, chunkDate: today, today }).map(({ id }) => id), [1])
})
test('a previous chunk from yesterday is excluded after midnight', () => {
  assert.deepEqual(sameDayChunkTasks(tasks, { chunkId: 5, chunkDate: '2026-12-26', today }), [])
})
test('an open previous-chunk review cannot retain yesterday tasks after the day changes', () => {
  assert.deepEqual(sameDayChunkTasks(tasks, { chunkId: 5, chunkDate: today, today: '2026-12-28' }), [])
  assert.deepEqual(sameDayChunkTasks(tasks, { chunkId: null, chunkDate: today, today }), [])
})
