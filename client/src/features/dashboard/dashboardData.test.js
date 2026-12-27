import assert from 'node:assert/strict'
import test from 'node:test'
import { dashboardClock, dashboardTasks, nextTasks, currentDashboardChunk, todayHabits, goalProgress, dashboardGoals } from './dashboardData.js'
import { translate } from '../locale/translate.js'

test('dashboard dates use the saved timezone across midnight and recover invalid zones', () => {
  const now = new Date('2026-12-31T22:30:00Z')
  assert.deepEqual(dashboardClock(now, 'Asia/Amman'), { today: '2027-01-01', minute: 90, hour: 1 })
  assert.equal(dashboardClock(now, 'America/New_York').today, '2026-12-31')
  assert.deepEqual(dashboardClock(now, 'invalid'), dashboardClock(now, 'Asia/Amman'))
})
test('today tasks exclude other dates and show optimistic undo without changing stored tasks', () => {
  const tasks = [{ id: 1, plannedDate: '2026-12-27', completedAt: 'saved' }, { id: 2, plannedDate: '2026-12-26' }]
  const result = dashboardTasks(tasks, '2026-12-27', { 1: { completedAt: null } })
  assert.equal(result.length, 1)
  assert.equal(result[0].completedAt, null)
  assert.equal(result[0].completionPending, true)
  assert.equal(tasks[0].completedAt, 'saved')
})
test('pending incomplete checklist steps block completed state including missing lists', () => {
  const task = { id: 1, plannedDate: '2026-12-27', completedAt: 'saved', checklistItems: [{ id: 8, completedAt: 'saved' }] }
  const [result] = dashboardTasks([task], task.plannedDate, { 1: { steps: { 8: { completedAt: null } } } })
  assert.equal(result.completedAt, null)
  assert.equal(task.checklistItems[0].completedAt, 'saved')
  assert.doesNotThrow(() => dashboardTasks([{ ...task, checklistItems: undefined }], task.plannedDate, { 1: { steps: {} } }))
})
test('next tasks use current chunk, pinned then priority, without mutating source order', () => {
  const tasks = [{ id: 1, chunkId: 1, priority: 'low' }, { id: 2, chunkId: 1, priority: 'high' }, { id: 3, chunkId: 1, pinned: true }, { id: 4, chunkId: 2 }, { id: 5, chunkId: 1, completedAt: 'saved' }]
  assert.deepEqual(nextTasks(tasks, 1).map(t => t.id), [3, 2, 1])
  assert.deepEqual(tasks.map(t => t.id), [1, 2, 3, 4, 5])
})
test('chunks handle overnight ranges, upcoming gaps and absent schedules', () => {
  const chunks = [{ id: 1, startTime: '22:00', endTime: '06:00' }, { id: 2, startTime: '09:00', endTime: '10:00' }]
  assert.equal(currentDashboardChunk(chunks, 60).chunk.id, 1)
  assert.deepEqual(currentDashboardChunk(chunks, 480), { chunk: chunks[1], upcoming: true })
  assert.deepEqual(currentDashboardChunk([], 480), { chunk: null, upcoming: false })
})
test('habits include today schedule and actual check-ins, excluding archived or future habits', () => {
  const base = { starts_on: '2026-12-01', weekdays: [0], daily_target: 1, completions: [] }
  const habits = [{ ...base, id: 1 }, { ...base, id: 2, starts_on: '2027-01-01' }, { ...base, id: 3, archived_at: 'saved' }, { ...base, id: 4, weekdays: [1], completions: [{ completed_on: '2026-12-27', completed_count: 1, target_count: 1 }] }]
  assert.deepEqual(todayHabits(habits, '2026-12-27').map(h => h.id), [1, 4])
  assert.deepEqual(todayHabits(habits, '2026-12-27', { 1: { date: '2026-12-27', amount: 1 } }).map(h => h.id), [1, 4])
})
test('goals prioritize current tasks, hide completed/archive, and have no invented percentage', () => {
  assert.equal(goalProgress({}).percent, null)
  assert.deepEqual(goalProgress({ tasks: [{ completedAt: 'saved' }, {}] }), { total: 2, completed: 1, percent: 50 })
  const goals = [{ id: 1 }, { id: 2 }, { id: 3, completed_at: 'saved' }, { id: 4, is_archive: true }]
  assert.deepEqual(dashboardGoals(goals, [{ goalId: 1 }]).map(g => g.id), [1, 2])
})
test('dashboard Arabic interpolates names and counts while English remains readable', () => {
  assert.equal(translate('ar', 'Good morning, {name}', { name: 'Asma' }), 'صباح الخير، Asma')
  assert.equal(translate('ar', '{done} of {total} done', { done: 2, total: 3 }), 'أُنجزت ٢ من ٣')
  assert.equal(translate('en', 'Good morning, {name}', { name: 'Asma' }), 'Good morning, Asma')
})
