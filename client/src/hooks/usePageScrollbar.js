import { useEffect } from 'react'

// Keep the native, edge-aligned scrollbar without forcing a style/layout
// calculation for every pointer event or every pixel of scrolling.
export default function usePageScrollbar() {
  useEffect(() => {
    const root = document.documentElement
    let timeout, dragging = false, frame = 0, pointer = null
    let cachedMain = null, checkedAt = -Infinity, edge = null
    function reveal() {
      if (root.dataset.pageScrolling !== 'true') root.dataset.pageScrolling = 'true'
      clearTimeout(timeout)
      if (!dragging) timeout = setTimeout(() => { delete root.dataset.pageScrolling }, 1100)
    }
    function nearEdge(event, force = false) {
      const now = performance.now()
      if (force || now - checkedAt >= 100 || !cachedMain?.isConnected) {
        if (!cachedMain?.isConnected) cachedMain = document.querySelector('.chunked-user-shell .main-canvas')
        const scroller = cachedMain || document.scrollingElement
        const box = scroller === document.scrollingElement ? {left:0,right:window.innerWidth} : scroller?.getBoundingClientRect()
        edge = box && scroller.scrollHeight > scroller.clientHeight ? {left:box.left,right:box.right} : null
        checkedAt = now
      }
      return edge && (Math.abs(event.clientX-edge.left)<=12 || Math.abs(event.clientX-edge.right)<=12)
    }
    function scroll(event) {
      if (event.target === document || event.target === document.scrollingElement || event.target?.classList?.contains('main-canvas')) reveal()
    }
    function pointerMove(event) {
      if(event.pointerType==='touch')return
      pointer=event
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(pointer&&nearEdge(pointer))reveal()})
    }
    function pointerDown(event) { if (nearEdge(event,true)) { dragging = true; reveal() } }
    function pointerUp() { if (dragging) { dragging = false; reveal() } }
    function invalidate(){checkedAt=-Infinity}
    document.addEventListener('scroll', scroll, { capture: true, passive: true })
    window.addEventListener('pointermove', pointerMove, { passive: true })
    window.addEventListener('pointerdown', pointerDown, { passive: true })
    window.addEventListener('pointerup', pointerUp, { passive: true })
    window.addEventListener('pointercancel', pointerUp, { passive: true })
    window.addEventListener('resize', invalidate, {passive:true})
    window.addEventListener('blur', pointerUp)
    return () => {
      clearTimeout(timeout);cancelAnimationFrame(frame)
      delete root.dataset.pageScrolling
      document.removeEventListener('scroll', scroll, true)
      window.removeEventListener('pointermove', pointerMove)
      window.removeEventListener('pointerdown', pointerDown)
      window.removeEventListener('pointerup', pointerUp)
      window.removeEventListener('pointercancel', pointerUp)
      window.removeEventListener('resize', invalidate)
      window.removeEventListener('blur', pointerUp)
    }
  }, [])
}
