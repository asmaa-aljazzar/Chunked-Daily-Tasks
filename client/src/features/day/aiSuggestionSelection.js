import { TASK_TITLE_MAX_LENGTH } from './taskLimits.js'

export const normalizeStep = value => String(value ?? '').trim().toLowerCase()
export const stepTitle = step => String(step ?? '').trim().slice(0, TASK_TITLE_MAX_LENGTH)

export function uniqueSuggestedSteps(steps = []) {
  const seen = new Set()
  return steps.flatMap(step => {
    const title = stepTitle(step)
    const key = normalizeStep(title)
    if (!key || seen.has(key)) return []
    seen.add(key)
    return [{ key, title, text: String(step).trim() }]
  })
}

export function suggestionChanges(task, suggestion) {
  const changes = {}
  if (Object.hasOwn(suggestion,'chunk_id') && String(task.chunkId ?? '') !== String(suggestion.chunk_id ?? '')) changes.chunk_id = suggestion.chunk_id
  if (Object.hasOwn(suggestion,'priority') && task.priority !== suggestion.priority) changes.priority = suggestion.priority
  return changes
}

export function selectedSteps(steps, selected, existing) {
  return steps.filter(step => selected.has(step.key) && !existing.has(step.key))
}
