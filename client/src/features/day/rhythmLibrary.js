import { rhythmLabel, chunkLabel } from './dayLabels.js'

// Search visible localized names as well as the original stored names.
// Return a new array, keeping the active saved rhythm first.
export function matchingRhythms(items, query, t, activeId) {
  const normalized = String(query ?? '').trim().toLocaleLowerCase()
  const result = items.filter(rhythm => {
    if (!normalized) return true
    const labels = [rhythm.name, rhythmLabel(rhythm, t), ...(rhythm.chunks ?? []).flatMap(chunk => [chunk.name, chunkLabel(rhythm, chunk, t)])]
    return labels.some(label => String(label ?? '').toLocaleLowerCase().includes(normalized))
  })
  if (activeId == null) return result
  return result.sort((a, b) => Number(b.id === activeId) - Number(a.id === activeId))
}

export function needsRhythmSetup({ ready, rhythm, error = null }) {
  return Boolean(ready && !error && !rhythm)
}
