import { useLayoutEffect, useRef } from 'react'
import { focusTooltipPosition } from './focusTooltipPosition'
import './focusChartTooltip.css'

export default function FocusChartTooltip({ id, anchor, date, duration, onDismiss }) {
  const popupRef = useRef(null)
  useLayoutEffect(() => {
    const popup = popupRef.current
    if (!anchor?.isConnected || !popup) return
    if (typeof popup.showPopover === 'function') popup.showPopover()
    function reposition() {
      if (!anchor.isConnected) return
      const rect = anchor.getBoundingClientRect()
      if (rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth) {
        onDismiss()
        return
      }
      const bar = anchor.firstElementChild?.getBoundingClientRect() ?? rect
      const { left, top } = focusTooltipPosition(bar, popup.offsetWidth, popup.offsetHeight, window.innerWidth, window.innerHeight)
      popup.style.left = left + 'px'
      popup.style.top = top + 'px'
    }
    function dismissOutside(event) {
      if (!anchor.contains(event.target)) onDismiss()
    }
    reposition()
    window.addEventListener('resize', reposition)
    document.addEventListener('scroll', reposition, true)
    document.addEventListener('pointerdown', dismissOutside, true)
    return () => {
      if (typeof popup.hidePopover === 'function') popup.hidePopover()
      window.removeEventListener('resize', reposition)
      document.removeEventListener('scroll', reposition, true)
      document.removeEventListener('pointerdown', dismissOutside, true)
    }
  }, [anchor, onDismiss])
  return <div ref={popupRef} id={id} role="tooltip" popover="manual" dir="auto" className="focus-chart-tooltip">
    <span className="focus-chart-tooltip__date">{date}</span>
    <strong className="focus-chart-tooltip__duration"><span aria-hidden="true" />{duration}</strong>
  </div>
}