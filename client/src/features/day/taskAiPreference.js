export function taskAiPreferenceKey(userId) {
  return userId ? 'chunked:task-ai-enabled:' + userId : null
}

export function readTaskAiPreference(storage, userId, legacyEnabled = false) {
  const key = taskAiPreferenceKey(userId)
  if (!key) return false
  try {
    const saved = storage?.getItem(key)
    return saved == null ? legacyEnabled === true : saved === 'true'
  } catch { return legacyEnabled === true }
}

export function writeTaskAiPreference(storage, userId, enabled) {
  const key = taskAiPreferenceKey(userId)
  if (!key) return
  try { storage?.setItem(key, enabled === true ? 'true' : 'false') } catch { /* The toggle still works in this session. */ }
}

// Applying a recommended chunk or priority should not consume another AI
// request. A changed task title, notes, date, goal or journal permission does.
export function taskAiSignature(task, chunks, draft) {
  const { chunkId: _chunkId, priority: _priority, estimatedMinutes: _estimatedMinutes, ...content } = task
  return JSON.stringify({ task: draft ? content : task, chunks })
}
