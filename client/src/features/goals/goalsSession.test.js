import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { configureStore } from '@reduxjs/toolkit'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

test('goal card supplies the delete callback to the confirmation flow', async () => {
  const source = await readFile(new URL('./GoalCard.jsx', import.meta.url), 'utf8')
  assert.match(source, /function GoalCard\(\{[^}]*\bonDelete\b/)
  assert.match(source, /onSelect: \(\) => onDelete\(goal\)/)
})

test('goal writes and related day writes from an earlier session cannot modify the next session', async () => {
  const server = await createServer({ configFile: false, root: fileURLToPath(new URL('../../../', import.meta.url)), optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, ws: false } })
  try {
    const { default: goals, saveGoal, deleteGoal, fetchGoals } = await server.ssrLoadModule('/src/store/slices/goalsSlice.js')
    const { default: auth, setSessionUser, clearSessionUser } = await server.ssrLoadModule('/src/store/slices/authSlice.js')
    const { default: day, saveDayTask } = await server.ssrLoadModule('/src/store/slices/daySlice.js')
    const { default: api } = await server.ssrLoadModule('/src/api.js')
    const store = configureStore({ reducer: { auth, goals, day } })
    const load = (id) => {
      store.dispatch(setSessionUser({ id }))
      store.dispatch(fetchGoals.pending('goals-read'))
      store.dispatch(fetchGoals.fulfilled([{ id: 22, title: 'Current goal', tasks: [] }], 'goals-read'))
    }
    load(1)
    let resolveSave
    api.post = () => new Promise(resolve => { resolveSave = resolve })
    const saving = store.dispatch(saveGoal({ title: 'Old goal' }))
    store.dispatch(saveDayTask.pending('old-task', { title: 'Old task' }))
    store.dispatch(clearSessionUser())
    load(2)
    resolveSave({ data: { id: 18, title: 'Old goal', tasks: [] } })
    assert.equal((await saving).meta.requestStatus, 'rejected')
    store.dispatch(saveDayTask.fulfilled({ id: 8, goalId: 22, title: 'Old task' }, 'old-task', {}))
    assert.deepEqual(store.getState().goals.items, [{ id: 22, title: 'Current goal', tasks: [] }])
    let resolveDelete
    api.delete = () => new Promise(resolve => { resolveDelete = resolve })
    const deleting = store.dispatch(deleteGoal({ id: 22, taskAction: 'unlink' }))
    store.dispatch(clearSessionUser())
    load(2)
    resolveDelete({ data: { id: 22, tasks: [{ id: 99, title: 'Old deletion', goal_id: null }] } })
    assert.equal((await deleting).meta.requestStatus, 'rejected')
    assert.equal(store.getState().goals.items.length, 1)
    assert.equal(store.getState().day.tasks.length, 0)
    api.post = async () => ({ data: { id: 35, title: 'New goal', tasks: [] } })
    assert.equal((await store.dispatch(saveGoal({ title: 'New goal' }))).meta.requestStatus, 'fulfilled')
    assert.equal(store.getState().goals.items[0].id, 35)
    api.delete = async () => ({ data: { id: 35, tasks: [] } })
    assert.equal((await store.dispatch(deleteGoal({ id: 35, taskAction: 'unlink' }))).meta.requestStatus, 'fulfilled')
    assert.equal(store.getState().goals.items.some(goal => goal.id === 35), false)
  } finally { await server.close() }
})
