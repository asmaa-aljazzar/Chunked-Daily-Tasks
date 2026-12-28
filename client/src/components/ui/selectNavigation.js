export function moveSelectOption(options, active, step) {
  if (!options.length) return -1
  let index = active
  for (let i = 0; i < options.length; i++) {
    index = (index + step + options.length) % options.length
    if (!options[index].disabled) return index
  }
  return -1
}

export function findSelectOption(options, search, active) {
  const term = search.toLocaleLowerCase()
  for (let i = 1; i <= options.length; i++) {
    const index = (active + i + options.length) % options.length
    if (!options[index].disabled && options[index].text.toLocaleLowerCase().startsWith(term)) return index
  }
  return -1
}

export function selectPlacement(anchor, viewportWidth, viewportHeight, desiredHeight, rtl = false) {
  const gutter = 12
  const gap = 6
  const width = Math.min(Math.max(anchor.width, 160), Math.max(0, viewportWidth - gutter * 2))
  const below = Math.max(0, viewportHeight - anchor.bottom - gap - gutter)
  const above = Math.max(0, anchor.top - gap - gutter)
  const upward = below < desiredHeight && above > below
  const maxHeight = Math.min(desiredHeight, upward ? above : below)
  const left = Math.max(gutter, Math.min(rtl ? anchor.right - width : anchor.left, viewportWidth - width - gutter))
  const top = upward ? Math.max(gutter, anchor.top - gap - maxHeight) : anchor.bottom + gap
  return { width, maxHeight, left, top }
}
