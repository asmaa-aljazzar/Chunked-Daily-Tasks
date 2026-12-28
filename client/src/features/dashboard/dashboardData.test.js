import assert from 'node:assert/strict'
import test from 'node:test'
import { dashboardClock, dashboardTasks, nextTasks, currentDashboardChunk, todayHabits, goalProgress, dashboardGoals, focusAxis, focusDateLabel, focusDuration, dashboardReadStates, focusYears } from './dashboardData.js'
import { translate } from '../locale/translate.js'

test('empty responses stay loaded during refresh, while initial data is pending', () => {
  const today = '2026-12-28'
  const day = { tasksByDate: {}, initialized: false, tasksStatus: 'idle' }
  const goals = { items: [], status: 'idle', fetchedAt: null }
  const habits = { month: null, week: null }
  const first = dashboardReadStates(day, goals, habits, today)
  assert.equal(first.loadingTasks, true)
  assert.equal(first.loadingRhythm, true)
  assert.equal(first.loadingGoals, true)
  assert.equal(first.loadingHabits, true)
  const ready = dashboardReadStates({ ...day, initialized: true, tasksByDate: { [today]: { tasks: [] } } }, { ...goals, status: 'loading', fetchedAt: 1 }, { month: '2026-12', week: null }, today)
  assert.equal(ready.loadingTasks, false)
  assert.equal(ready.loadingRhythm, false)
  assert.equal(ready.loadingGoals, false)
  assert.equal(ready.loadingHabits, false)
})
test('only current-range data or errors appear in Overview cards', () => {
  const today = '2026-12-28'
  const day = { tasksByDate: {}, initialized: true, loadedDate: '2026-12-27', tasksStatus: 'failed', error: 'old error' }
  const goals = { items: [], status: 'error', error: { message: 'failed' }, fetchedAt: null }
  const habits = { month: '2026-12', week: '2026-12-21', requestedRange: '2026-12-21', error: 'wrong week' }
  const pending = dashboardReadStates(day, goals, habits, today)
  assert.equal(pending.loadingTasks, true)
  assert.equal(pending.tasksError, null)
  assert.equal(pending.loadingHabits, true)
  assert.equal(pending.habitsError, null)
  assert.equal(pending.loadingGoals, false)
  assert.deepEqual(pending.goalsError, goals.error)
  const failed = dashboardReadStates({ ...day, loadedDate: today }, goals, { ...habits, requestedRange: '2026-12' }, today)
  assert.equal(failed.loadingTasks, false)
  assert.equal(failed.loadingHabits, false)
  assert.equal(failed.tasksError, 'old error')
  assert.equal(failed.habitsError, 'wrong week')
})

test('focus year choices start at membership, not a fixed four-year lookback', () => {
  assert.deepEqual(focusYears(2026, 2026), [2026])
  assert.deepEqual(focusYears(2023, 2026), [2026, 2025, 2024, 2023])
  assert.deepEqual(focusYears(null, 2026), [2026])
  assert.deepEqual(focusYears(2028, 2026), [2026])
})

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

test('focus chart scales to recorded time and provides four clean intervals', () => {
  const empty = focusAxis([])
  assert.equal(empty.maximum, 1200)
  assert.deepEqual(empty.ticks, [0, 300, 600, 900, 1200])
  const busy = focusAxis([0, 4560, 9850])
  assert.ok(busy.maximum >= 9850)
  assert.equal(busy.ticks.length, 5)
  assert.ok(busy.ticks.every((tick, i) => tick === i * busy.ticks[1]))
  assert.ok(focusAxis([360000], 'year').maximum >= 360000)
  assert.equal(focusDateLabel('2026-12-31', 'en', { month: 'short', day: 'numeric' }), 'Dec 31')
  assert.equal(focusDuration(30), '30 sec')
})
