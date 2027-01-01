const key = (userId) => 'chunked:horizontal-navigation:' + userId
const normalize = (value) => ({ top: value?.top === true, bottom: value?.bottom === true })

export function readHorizontalCollapse(storage, userId) {
  if (!userId) return normalize()
  try { return normalize(JSON.parse(storage?.getItem(key(userId)) ?? '{}')) }
  catch { return normalize() }
}

export function writeHorizontalCollapse(storage, userId, value) {
  if (!userId) return
  try { storage?.setItem(key(userId), JSON.stringify(normalize(value))) } catch { /* Session remains usable. */ }
}

export function toggleHorizontalCollapse(value, position) {
  const next = normalize(value)
  if (position === 'top' || position === 'bottom') next[position] = !next[position]
  return next
}
