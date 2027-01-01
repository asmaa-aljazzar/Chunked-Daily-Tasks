/** Keep a fixed dialog in the visible viewport, including software keyboard and browser chrome. */
export function fitVisualViewport(element, win = window) {
  if (!element) return () => {}
  const mobile = win.matchMedia('(pointer: coarse), (max-width: 640px)')
  const viewport = win.visualViewport
  const style = element.style
  const clear = () => {
    style.removeProperty('--dialog-visible-top')
    style.removeProperty('--dialog-visible-height')
  }
  const update = () => {
    if (!mobile.matches) { clear(); return }
    const height = viewport?.height ?? win.innerHeight
    const top = viewport?.offsetTop ?? 0
    if (height > 0) {
      style.setProperty('--dialog-visible-top', Math.max(0, top) + 'px')
      style.setProperty('--dialog-visible-height', height + 'px')
    }
  }
  update()
  viewport?.addEventListener('resize', update)
  viewport?.addEventListener('scroll', update)
  win.addEventListener('resize', update)
  mobile.addEventListener?.('change', update)
  return () => {
    viewport?.removeEventListener('resize', update)
    viewport?.removeEventListener('scroll', update)
    win.removeEventListener('resize', update)
    mobile.removeEventListener?.('change', update)
    clear()
  }
}