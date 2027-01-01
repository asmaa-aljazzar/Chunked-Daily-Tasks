import { useContext, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../../components/ui/Icon'
import SurfaceVisibilityContext from '../../components/ui/SurfaceVisibilityContext'
import { useI18n } from '../locale/useI18n'
import { useThemeVariables } from '../theme/ThemeContext'
import { roomNoticePlacement } from './roomNoticePlacement'

export default function RoomMediaNotice({ feedback, failure, connecting, retryLabel, onRetry }) {
  const { t, direction } = useI18n()
  const theme = useThemeVariables()
  const visible = useContext(SurfaceVisibilityContext)
  const [open, setOpen] = useState(false)
  const anchorRef = useRef(null)
  const popupRef = useRef(null)
  const id = useId()
  useLayoutEffect(() => {
    if (!open || !visible) return
    const anchor = anchorRef.current
    const popup = popupRef.current
    if (!anchor || !popup) return
    const workspace = anchor.closest('.user-workspace')
    function position() {
      if (!anchor.getClientRects().length) { setOpen(false); return }
      const viewport = window.visualViewport
      const left = viewport?.offsetLeft ?? 0, top = viewport?.offsetTop ?? 0
      const bounds = { left, top, right: left + (viewport?.width ?? window.innerWidth), bottom: top + (viewport?.height ?? window.innerHeight) }
      const rect = anchor.getBoundingClientRect()
      const work = workspace?.getBoundingClientRect()
      const rtl = getComputedStyle(anchor).direction === 'rtl'
      popup.style.width = roomNoticePlacement(rect, bounds, work, 0, rtl).width + 'px'
      const placement = roomNoticePlacement(rect, bounds, work, popup.scrollHeight + 2, rtl)
      for (const [key, value] of Object.entries(placement)) popup.style[key] = value + 'px'
      popup.style.visibility = 'visible'
    }
    function dismiss(event) {
      if (!anchor.contains(event.target) && !popup.contains(event.target)) setOpen(false)
    }
    function escape(event) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); anchor.focus({ preventScroll: true }) }
    }
    position()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(position) : null
    if (workspace) observer?.observe(workspace)
    observer?.observe(anchor)
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('keydown', escape, true)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    window.visualViewport?.addEventListener('resize', position)
    window.visualViewport?.addEventListener('scroll', position)
    return () => {
      observer?.disconnect()
      document.removeEventListener('pointerdown', dismiss, true)
      document.removeEventListener('keydown', escape, true)
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      window.visualViewport?.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('scroll', position)
    }
  }, [open, visible, feedback, direction, retryLabel])
  return <div className="room-tools__notice">
    <button ref={anchorRef} type="button" className="room-tools__button room-tools__notice-trigger" title={feedback} aria-label={t("Media connection status")} aria-expanded={open && visible} aria-controls={open && visible ? id : undefined} onClick={() => setOpen((value) => !value)}><Icon name={connecting ? "repeat" : "info"} size={19}/></button>
    <span className="sr-only" role={failure ? "alert" : "status"}>{feedback}</span>
    {open && visible && createPortal(<div dir={direction} className="chunked-user-shell contents" style={theme}>
      <div ref={popupRef} id={id} role="region" aria-label={t("Media connection status")} className="room-tools__feedback room-tools__feedback-portal" style={{ visibility: 'hidden' }}>
        <p>{feedback}</p>
        {onRetry && <button type="button" className="room-tools__retry" onClick={() => { setOpen(false); onRetry() }}><Icon name="repeat" size={15}/>{" " + retryLabel}</button>}
      </div>
    </div>, document.fullscreenElement || document.body)}
  </div>
}