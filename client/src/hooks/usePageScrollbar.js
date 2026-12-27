import { useEffect } from 'react'

// Use the native scrollbar; reveal its thumb only when the page needs it.
export default function usePageScrollbar() {
  useEffect(() => {
    const root = document.documentElement
    let timeout
    let dragging = false
    function reveal() {
      root.dataset.pageScrolling = 'true'
      clearTimeout(timeout)
      if (!dragging) timeout = setTimeout(() => { delete root.dataset.pageScrolling }, 1100)
    }
    function pageScroller() {
      const main = document.querySelector('.chunked-user-shell .main-canvas')
      return main && main.scrollHeight > main.clientHeight && /auto|scroll/.test(getComputedStyle(main).overflowY)
        ? main : document.scrollingElement
    }
    function nearEdge(event) {
      const scroller = pageScroller()
      if (!scroller || scroller.scrollHeight <= scroller.clientHeight) return false
      const box = scroller === document.scrollingElement ? { left: 0, right: window.innerWidth } : scroller.getBoundingClientRect()
      return Math.abs(event.clientX - box.left) <= 12 || Math.abs(event.clientX - box.right) <= 12
    }
    function scroll(event) {
      if (event.target === document || event.target === pageScroller()) reveal()
    }
    function pointerMove(event) { if (nearEdge(event)) reveal() }
    function pointerDown(event) { if (nearEdge(event)) { dragging = true; reveal() } }
    function pointerUp() { if (dragging) { dragging = false; reveal() } }
    document.addEventListener('scroll', scroll, { capture: true, passive: true })
    window.addEventListener('pointermove', pointerMove, { passive: true })
    window.addEventListener('pointerdown', pointerDown, { passive: true })
    window.addEventListener('pointerup', pointerUp, { passive: true })
    window.addEventListener('pointercancel', pointerUp, { passive: true })
    window.addEventListener('blur', pointerUp)
    return () => {
      clearTimeout(timeout)
      delete root.dataset.pageScrolling
      document.removeEventListener('scroll', scroll, true)
      window.removeEventListener('pointermove', pointerMove)
      window.removeEventListener('pointerdown', pointerDown)
      window.removeEventListener('pointerup', pointerUp)
      window.removeEventListener('pointercancel', pointerUp)
      window.removeEventListener('blur', pointerUp)
    }
  }, [])
}
