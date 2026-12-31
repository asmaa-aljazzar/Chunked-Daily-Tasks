export function sameDayChunkTasks(tasks, { chunkId, chunkDate, today }) {
  // A chunk that started yesterday belongs to overdue review, even after midnight.
  if (chunkId == null || chunkDate !== today) return []
  return tasks.filter((task) => task.plannedDate === today && task.chunkId === chunkId && !task.completedAt)
}
