export function focusTooltipPosition(anchor, width, height, viewportWidth, viewportHeight) {
  const padding = 10
  const gap = 8
  const left = Math.max(padding, Math.min(anchor.left + anchor.width / 2 - width / 2, viewportWidth - width - padding))
  const above = anchor.top - height - gap
  const top = above >= padding
    ? above
    : Math.max(padding, Math.min(anchor.top + gap, viewportHeight - height - padding))
  return { left, top }
}