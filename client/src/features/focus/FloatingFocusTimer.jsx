import { useI18n as useUiI18n } from '../locale/useI18n'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import Icon from '../../components/ui/Icon'
import { nearestTimerDock, timerAnchors, timerDockPosition } from './timerDock'

export default function FloatingFocusTimer({ path, time, title, running, paused, canPause, canResume, canStop, controlsDisabled, controlReason, onPause, onResume, onStop, onDismiss }) {
  const {t:uiT} = useUiI18n()


  const [confirmHide, setConfirmHide] = useState(false)
  const [pending, setPending] = useState(false)
  const [anchor, setAnchor] = useState('bottom-right')
  const [dragPosition, setDragPosition] = useState(null)
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }))
  const [size, setSize] = useState({ width: 192, height: 120 })
  const card = useRef(null)
  const drag = useRef(null)
  const closeButton = useRef(null)
  const confirmation = useRef(null)
  const confirmationId = useId()

  useEffect(() => {

    const element = card.current
    function measure() {
      setViewport({ width: window.innerWidth, height: window.innerHeight })
      if (element) setSize({ width: element.offsetWidth, height: element.offsetHeight })
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (element) observer.observe(element)
    window.addEventListener('resize', measure)
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  useEffect(() => {
    if (!confirmHide) return
    confirmation.current?.querySelector('button:not(:disabled)')?.focus()
    function outside(event) { if (!card.current?.contains(event.target)) setConfirmHide(false) }
    function escape(event) {
      if (event.key !== 'Escape') return
      event.preventDefault(); event.stopPropagation()
      setConfirmHide(false); closeButton.current?.focus()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape, true)
    }
  }, [confirmHide])

  async function timerCommand(kind) {
    if (pending || controlsDisabled || (kind === 'stop' ? !canStop : kind === 'resume' ? !canResume : !canPause)) return
    setPending(true)
    try {
      const saved = await (kind === 'stop' ? onStop() : kind === 'resume' ? onResume() : onPause())
      if (saved !== true) { toast.error(`Could not ${kind} the timer. Try again.`); return }
      if (kind === 'stop') onDismiss()
      setConfirmHide(false)
    } catch { toast.error(`Could not ${kind} the timer. Try again.`) }
    finally { setPending(false) }
  }

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return
    setConfirmHide(false)
    const rect = card.current.getBoundingClientRect()
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, width: rect.width, height: rect.height }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragPosition({ left: rect.left, top: rect.top })
  }

  function pointFrom(event) {
    const initial = drag.current
    return {
      left: Math.max(0, Math.min(window.innerWidth - initial.width, initial.left + event.clientX - initial.x)),
      top: Math.max(0, Math.min(window.innerHeight - initial.height, initial.top + event.clientY - initial.y)),
    }
  }

  function moveDrag(event) {
    if (drag.current?.id === event.pointerId) setDragPosition(pointFrom(event))
  }

  function endDrag(event) {
    if (drag.current?.id !== event.pointerId) return
    setAnchor(nearestTimerDock(pointFrom(event), { width: window.innerWidth, height: window.innerHeight }, drag.current))
    drag.current = null
    setDragPosition(null)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  function cancelDrag() { drag.current = null; setDragPosition(null) }

  function keyboardMove(event) {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    if (!direction) return
    event.preventDefault()
    const current = timerAnchors.find((item) => item.id === anchor)
    const candidates = timerAnchors.filter((item) => direction[0] ? (item.x - current.x) * direction[0] > 0 : (item.y - current.y) * direction[1] > 0)
    const perpendicular = (item) => direction[0] ? Math.abs(item.y - current.y) : Math.abs(item.x - current.x)
    const next = candidates.sort((a, b) => perpendicular(a) - perpendicular(b) || Math.hypot(a.x - current.x, a.y - current.y) - Math.hypot(b.x - current.x, b.y - current.y))[0]
    if (next) setAnchor(next.id)
  }

  const timerLabel = running ? 'Pause timer' : paused ? 'Resume timer' : 'Start timer'
  const position = dragPosition ?? timerDockPosition(anchor, viewport, size)
  const belowSpace = viewport.height - position.top - size.height
  const showAbove = position.top >= 170 || position.top > belowSpace
  const popupSpace = Math.max(48, (showAbove ? position.top : belowSpace) - 20)
  return <aside ref={card} className={`focus-mini-timer${dragPosition ? ' is-dragging' : ''}`} style={position} aria-label={uiT("Floating focus timer")}>
    {confirmHide && <div ref={confirmation} id={confirmationId} role="dialog" aria-label={uiT("Hide timer?")} className="focus-mini-timer__confirmation" data-placement={showAbove ? 'above' : 'below'} style={{ maxHeight: popupSpace }}>
      <p>{uiT("Hide timer?")}</p>
      <button type="button" disabled={pending || controlsDisabled || !canStop} title={controlReason || uiT("Stop the current timer and hide it")} onClick={() => timerCommand('stop')}>{uiT("Stop and hide")}</button>
      <button type="button" disabled={pending} onClick={onDismiss}>{uiT("Just hide")}</button>
      {controlReason && <small>{controlReason}</small>}
    </div>}
    <div className="focus-mini-timer__header">
      <button type="button" className="focus-mini-timer__drag" aria-label={uiT("Move timer. Drag or use arrow keys.")} title={uiT("Drag to an edge")} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag} onKeyDown={keyboardMove}><Icon name="move" size={14} /><span>{title}</span></button>
      <button ref={closeButton} type="button" className="focus-mini-timer__close" aria-label={uiT("Hide floating timer")} title={uiT("Hide timer")} aria-haspopup="dialog" aria-expanded={confirmHide} aria-controls={confirmHide ? confirmationId : undefined} disabled={pending} onClick={() => setConfirmHide((open) => !open)}><Icon name="close" size={14} /></button>
    </div>
    <div className="focus-mini-timer__actions">
      <Link to={path} className="focus-mini-timer__return" aria-label={uiT("Return to {value1}, {value2} remaining", {value1: title, value2: time})}><strong role="timer">{time}</strong><small>{paused ? uiT("Paused - return to room") : uiT("Return to room")}</small></Link>
      <button type="button" className="focus-mini-timer__pause" aria-label={timerLabel} title={controlReason || timerLabel} disabled={pending || controlsDisabled || (running ? !canPause : !canResume)} onClick={() => timerCommand(running ? 'pause' : 'resume')}><Icon name={running ? 'pause' : 'play'} size={18} /></button>
    </div>
  </aside>
}
