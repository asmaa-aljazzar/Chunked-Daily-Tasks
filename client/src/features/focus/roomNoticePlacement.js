const clamp = (value, min, max) => Math.max(min, Math.min(value, max))

export function roomNoticePlacement(anchor, viewport, workspace, height, rtl = false) {
  const margin = 12
  const gap = 8
  const viewLeft = viewport.left + margin
  const viewRight = viewport.right - margin
  const viewTop = viewport.top + margin
  const viewBottom = viewport.bottom - margin
  // Respect a docked sidebar on either side, but fall back to the viewport
  // if the workspace is temporarily hidden or too narrow.
  let minLeft = Math.max(viewLeft, (workspace?.left ?? viewport.left) + margin)
  let maxRight = Math.min(viewRight, (workspace?.right ?? viewport.right) - margin)
  if (maxRight - minLeft < 150) { minLeft = viewLeft; maxRight = viewRight }
  const width = Math.max(1, Math.min(288, maxRight - minLeft))
  const left = clamp(rtl ? anchor.left : anchor.right - width, minLeft, maxRight - width)
  const below = Math.max(0, viewBottom - anchor.bottom - gap)
  const above = Math.max(0, anchor.top - gap - viewTop)
  const useBelow = below >= height || below >= above
  const maxHeight = Math.max(1, useBelow ? below : above)
  const actualHeight = Math.min(height, maxHeight)
  const top = clamp(useBelow ? anchor.bottom + gap : anchor.top - gap - actualHeight, viewTop, viewBottom - actualHeight)
  return { left, top, width, maxHeight }
}