export const insightBands = ['Night', 'Morning', 'Afternoon', 'Evening']
export const insightHours = ['00–06', '06–12', '12–18', '18–24']
export function completionRate(done, due) {
  return due > 0 ? Math.max(0, Math.min(100, Math.round(done / due * 100))) : null
}
export function strongestFocusBand(bands) {
  const best = bands.map((band, index) => ({ ...band, index })).sort((a, b) => b.seconds - a.seconds)[0]
  return best && best.seconds > 0 && best.sessions >= 3 && best.days >= 2 ? best : null
}
export function insightSuggestions(data) {
  const band = strongestFocusBand(data.focus_bands)
  const suggestions = [band ? { kind: 'focus', band: insightBands[band.index], days: band.days } : { kind: 'exploreFocus' }]
  const { planned, completed, habit_due, habit_done, reflection_days } = data.current
  if (planned > completed) suggestions.push({ kind: 'tasks', remaining: planned - completed })
  else if (planned > 0) suggestions.push({ kind: 'tasksFinished' })
  if (habit_due > habit_done) suggestions.push({ kind: 'habits' })
  else if (reflection_days === 0) suggestions.push({ kind: 'reflect' })
  return suggestions.slice(0, 3)
}