import { useRef, useState } from 'react'

export default function useListReorder(ids, onReorder, disabled, dragType) {
  const source = useRef(null)
  const [target, setTarget] = useState(null)
  const enabled = !disabled && Boolean(onReorder) && ids.length > (dragType ? 0 : 1)
  function reset() {
    source.current = null
    setTarget(null)
  }
  function move(id, position) {
    const from = ids.indexOf(id)
    if (from < 0 || position < 0 || position >= ids.length || from === position) return
    const next = [...ids]
    next.splice(from, 1)
    next.splice(position, 0, id)
    onReorder(next)
  }
  return {
    enabled,
    handle(id, label) {
      return {
        type: 'button', draggable: enabled, disabled: !enabled, 'aria-label': `Reorder ${label}`,
        title: 'Drag to reorder or use the arrow keys',
        onDragStart(event) {
          source.current = id
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData('text/plain', String(id))
          if (dragType) event.dataTransfer.setData(`application/x-chunked-${dragType}`, String(id))
          const row = event.currentTarget.closest('[data-reorder-row]')
          if (row) event.dataTransfer.setDragImage(row, 12, 12)
        },
        onDragEnd: reset,
        onKeyDown(event) {
          if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
          event.preventDefault()
          move(id, ids.indexOf(id) + (event.key === 'ArrowUp' ? -1 : 1))
        },
      }
    },
    row(id) {
      return {
        'data-reorder-row': '',
        'data-reorder-target': target === id ? '' : undefined,
        onDragOver(event) {
          if (!enabled || source.current === null) return
          event.preventDefault()
          setTarget(id)
        },
        onDrop(event) {
          if (!enabled || source.current === null) return
          event.preventDefault()
          move(source.current, ids.indexOf(id))
          reset()
        },
      }
    },
  }
}
