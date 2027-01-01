// Applying a recommended chunk or priority should not consume another AI
// request. A changed task title, notes, date, goal or journal permission does.
export function taskAiSignature(task, chunks, draft) {
  const { chunkId: _chunkId, priority: _priority, estimatedMinutes: _estimatedMinutes, ...content } = task
  return JSON.stringify({ task: draft ? content : task, chunks })
}
