import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { taskAiSignature } from './taskAiPreference.js'

test('each task dialog starts with AI off and mounts the suggestions only after opt-in', async () => {
  const source = await readFile(new URL('./components/TaskDialog.jsx', import.meta.url), 'utf8')
  assert.match(source, /const \[aiEnabled, setAiEnabled\] = useState\(false\)/)
  assert.match(source, /const showAi = premium && aiEnabled/)
  assert.match(source, /\{showAi && <aside[^>]*>[\s\S]*?<TaskAiSuggestion/)
  assert.doesNotMatch(source, /readTaskAiPreference|writeTaskAiPreference|:aiEnabled/)
})
test('applying a suggestion does not automatically invalidate the draft advice', () => {
  const task = { title: 'Read a chapter', description: '', plannedDate: '2026-12-28', chunkId: '', priority: 'low', goalId: '', includeJournal: false }
  assert.equal(taskAiSignature(task, [], true), taskAiSignature({ ...task, chunkId: '7', priority: 'high' }, [], true))
  assert.equal(taskAiSignature(task, [], true), taskAiSignature({ ...task, estimatedMinutes: 30 }, [], true))
  assert.notEqual(taskAiSignature(task, [], true), taskAiSignature({ ...task, title: 'Study JavaScript' }, [], true))
  assert.notEqual(taskAiSignature(task, [], true), taskAiSignature({ ...task, includeJournal: true }, [], true))
  assert.notEqual(taskAiSignature(task, [], false), taskAiSignature({ ...task, chunkId: '7' }, [], false))
})
