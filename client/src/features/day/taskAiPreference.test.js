import test from 'node:test'
import assert from 'node:assert/strict'
import { readTaskAiPreference, writeTaskAiPreference, taskAiSignature } from './taskAiPreference.js'

function storage() {
  const data = new Map()
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
}

test('AI toggle is remembered across task forms and isolated by account', () => {
  const browser = storage()
  assert.equal(readTaskAiPreference(browser, 1), false)
  writeTaskAiPreference(browser, 1, true)
  assert.equal(readTaskAiPreference(browser, 1), true)
  assert.equal(readTaskAiPreference(browser, 2), false)
  writeTaskAiPreference(browser, 1, false)
  assert.equal(readTaskAiPreference(browser, 1, true), false)
  assert.equal(readTaskAiPreference(browser, 2, true), true)
})
test('applying a suggestion does not automatically invalidate the draft advice', () => {
  const task = { title: 'Read a chapter', description: '', plannedDate: '2026-12-28', chunkId: '', priority: 'low', goalId: '', includeJournal: false }
  assert.equal(taskAiSignature(task, [], true), taskAiSignature({ ...task, chunkId: '7', priority: 'high' }, [], true))
  assert.equal(taskAiSignature(task, [], true), taskAiSignature({ ...task, estimatedMinutes: 30 }, [], true))
  assert.notEqual(taskAiSignature(task, [], true), taskAiSignature({ ...task, title: 'Study JavaScript' }, [], true))
  assert.notEqual(taskAiSignature(task, [], true), taskAiSignature({ ...task, includeJournal: true }, [], true))
  assert.notEqual(taskAiSignature(task, [], false), taskAiSignature({ ...task, chunkId: '7' }, [], false))
})
