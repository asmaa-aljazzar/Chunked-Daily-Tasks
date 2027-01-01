import { TASK_TITLE_MAX_LENGTH } from './taskLimits.js'

export const normalizeStep = value => String(value ?? '').trim().toLowerCase()
export const stepTitle = step => String(step ?? '').trim().slice(0, TASK_TITLE_MAX_LENGTH)

export function uniqueSuggestedSteps(steps = [], estimates = []) {
  const seen = new Set()
  return steps.flatMap((step, index) => {
    const title = stepTitle(step)
    const key = normalizeStep(title)
    if (!key || seen.has(key)) return []
    seen.add(key)
    return [{ key, title, text: String(step).trim(), ...(Number.isInteger(estimates[index]) && estimates[index] > 0 && estimates[index] <= 1440 ? { estimatedMinutes: estimates[index] } : {}) }]
  })
}

export function suggestionChanges(task, suggestion) {
  const changes = {}
  if (Object.hasOwn(suggestion,'chunk_id') && String(task.chunkId ?? '') !== String(suggestion.chunk_id ?? '')) changes.chunk_id = suggestion.chunk_id
  if (Object.hasOwn(suggestion,'priority') && task.priority !== suggestion.priority) changes.priority = suggestion.priority
  if (Number.isInteger(suggestion.estimated_minutes) && suggestion.estimated_minutes > 0 && suggestion.estimated_minutes <= 1440 && Number(task.estimatedMinutes) !== suggestion.estimated_minutes) changes.estimated_minutes = suggestion.estimated_minutes
  return changes
}

export function selectedSteps(steps, selected, existing) {
  return steps.filter(step => selected.has(step.key) && !existing.has(step.key))
}
