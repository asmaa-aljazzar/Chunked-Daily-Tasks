const normalized = value => typeof value === 'string' ? value.trim() || null : value ?? null
export const validFocusMinutes = value => value == null || (Number.isInteger(value) && value >= 5 && value <= 120)
export function preferencePatch(previous, next) {
  const patch = {}
  for (const key of ['language', 'timezone', 'ai_allowed']) {
    if (previous[key] !== next[key]) patch[key] = next[key]
  }
  const answers = {}
  for (const key of ['preferred_work_time', 'day_style', 'focus_minutes', 'planning_goal']) {
    if (normalized(previous.answers?.[key]) !== normalized(next.answers?.[key])) answers[key] = normalized(next.answers?.[key])
  }
  if (Object.keys(answers).length) patch.answers = answers
  return patch
}
export function onboardingPatch(previous, next, complete = false) {
  const patch = preferencePatch(previous, next)
  if (complete && !previous.completed) patch.complete = true
  return patch
}
