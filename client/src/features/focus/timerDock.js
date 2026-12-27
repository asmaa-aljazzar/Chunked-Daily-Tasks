export const timerAnchors = [
  { id: 'top-left', x: 0, y: 0 }, { id: 'top-center', x: .5, y: 0 }, { id: 'top-right', x: 1, y: 0 },
  { id: 'left-center', x: 0, y: .5 }, { id: 'right-center', x: 1, y: .5 },
  { id: 'bottom-left', x: 0, y: 1 }, { id: 'bottom-center', x: .5, y: 1 }, { id: 'bottom-right', x: 1, y: 1 },
]

export function timerDockPosition(anchorId, viewport, size, margin = 12) {
  const anchor = timerAnchors.find((item) => item.id === anchorId) ?? timerAnchors.at(-1)
  const availableX = Math.max(0, viewport.width - size.width)
  const availableY = Math.max(0, viewport.height - size.height)
  const insetX = Math.min(margin, availableX / 2)
  const insetY = Math.min(margin, availableY / 2)
  return { left: insetX + (availableX - insetX * 2) * anchor.x, top: insetY + (availableY - insetY * 2) * anchor.y }
}

export function nearestTimerDock(position, viewport, size) {
  return timerAnchors.reduce((nearest, anchor) => {
    const point = timerDockPosition(anchor.id, viewport, size)
    const distance = Math.hypot(point.left - position.left, point.top - position.top)
    return distance < nearest.distance ? { id: anchor.id, distance } : nearest
  }, { id: 'bottom-right', distance: Infinity }).id
}
