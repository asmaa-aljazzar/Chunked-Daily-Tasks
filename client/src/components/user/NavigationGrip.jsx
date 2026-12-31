import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useThemeVariables } from '../../features/theme/ThemeContext'

const zones = [
  { position: 'top', label: 'top bar', key: 'ArrowUp', area: 'inset-x-0 top-0 h-24', contains: ({ y }) => y <= 96 },
  { position: 'right', label: 'right sidebar', key: 'ArrowRight', area: 'right-0 inset-y-24 w-[min(248px,30vw)]', contains: ({ x }) => x >= window.innerWidth - Math.min(248, window.innerWidth * 0.3) },
  { position: 'bottom', label: 'bottom bar', key: 'ArrowDown', area: 'inset-x-0 bottom-0 h-24', contains: ({ y }) => y >= window.innerHeight - 96 },
  { position: 'sidebar', label: 'left sidebar', key: 'ArrowLeft', area: 'left-0 inset-y-24 w-[min(248px,30vw)]', contains: ({ x }) => x <= Math.min(248, window.innerWidth * 0.3) },
]

export default function NavigationGrip({ position, onDock }) {
  const {t:uiT} = useUiI18n()

  const themeVariables=useThemeVariables()
  const [drag, setDrag] = useState(null)
  const next = zones[(zones.findIndex((zone) => zone.position === position) + 1) % zones.length]
  const dropTarget = (point) => {
    if (point.x < 0 || point.x >= window.innerWidth || point.y < 0 || point.y >= window.innerHeight) return null
    const candidates = point.y <= 96 || point.y >= window.innerHeight - 96
      ? zones.filter((zone) => zone.position === 'top' || zone.position === 'bottom')
      : zones.filter((zone) => zone.position === 'sidebar' || zone.position === 'right')
    return candidates.find((zone) => zone.position !== position && zone.contains(point))
  }
  const moving = drag && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > 8
  const nearbyZone = moving ? dropTarget(drag) : null

  function dock(zone) {
    onDock(zone.position)
    requestAnimationFrame(() => document.querySelector('[data-navigation-grip]')?.focus())
  }

  return <>
    <button type="button" data-navigation-grip aria-label={uiT("Move navigation")} title={uiT("Drag to an edge or click to move to the {value1}", {value1: uiT(next.label)})}
      className={`grid size-9 shrink-0 touch-none place-items-center rounded-lg text-current hover:bg-current/10 ${moving ? 'cursor-grabbing!' : 'cursor-grab!'}`}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        setDrag({ startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY })
      }}
      onPointerMove={(event) => {
        const { clientX: x, clientY: y } = event
        setDrag((item) => item ? { ...item, x, y } : item)
      }}
      onPointerUp={(event) => {
        if (!drag) return
        const point = { x: event.clientX, y: event.clientY }
        const moved = Math.hypot(point.x - drag.startX, point.y - drag.startY) > 8
        setDrag(null)
        const target = moved ? dropTarget(point) : next
        if (target) dock(target)
      }}
      onLostPointerCapture={() => setDrag(null)}
      onKeyDown={(event) => {
        if (drag && event.key === 'Escape') setDrag(null)
        const target = zones.find((zone) => zone.key === event.key && zone.position !== position)
        if (target) {
          event.preventDefault()
          setDrag(null)
          dock(target)
        }
      }}
      onClick={(event) => { if (event.detail === 0) dock(next) }}>
      <span aria-hidden="true" className="text-lg font-bold tracking-wider">::</span>
    </button>
    {moving && createPortal(<div aria-hidden="true" style={themeVariables} className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {nearbyZone && <div className={`absolute grid place-items-center border-2 border-dashed border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_20%,var(--theme-surface))] px-3 text-center text-sm font-semibold text-[var(--theme-text)] ${nearbyZone.area}`}>{uiT('Drop to move to {position}',{position:uiT(nearbyZone.label)})}
      </div>}
      <div className="absolute left-0 top-0 flex items-center gap-2 rounded-lg bg-[var(--primary)] px-3 py-2 text-xs font-medium text-[var(--theme-on-primary)] shadow-lg"
        style={{ transform: `translate(${drag.x + 10}px, ${drag.y + 10}px)` }}><span>::</span>{" " + uiT("Chunked navigation")}</div>
    </div>, document.body)}
  </>
}
