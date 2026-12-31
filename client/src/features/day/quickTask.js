import { TASK_TITLE_MAX_LENGTH } from './taskLimits.js'
import { readDateKey } from './dayData.js'

// Quick entry has one editable field. Always assign the selected day and chunk.
export function quickTaskInput(title, date, chunkId) {
  const trimmed = typeof title === 'string' ? title.trim() : ''
  const id = Number(chunkId)
  if (!trimmed || trimmed.length > TASK_TITLE_MAX_LENGTH || !readDateKey(date) || !Number.isSafeInteger(id) || id <= 0) return null
  return { title: trimmed, plannedDate: date, chunkId: id, priority: 'medium' }
}
