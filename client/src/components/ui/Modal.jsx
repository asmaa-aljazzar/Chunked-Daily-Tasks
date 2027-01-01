import { lazy, Suspense, useContext, useEffect, useId, useLayoutEffect, useRef } from 'react'
import SurfaceVisibilityContext from './SurfaceVisibilityContext'
import { focusInitialModalField } from './modalInitialFocus'
import { fitVisualViewport } from './fitVisualViewport'
import { createPortal } from 'react-dom'
import SproutMascot from '../user/SproutMascot'
import { useI18n } from '../../features/locale/useI18n'
import { useThemeVariables } from '../../features/theme/ThemeContext'
import { useDecoration } from '../../features/decorations/decorationContext'
const ModalDecorationAccent = lazy(() => import('../../features/decorations/ModalDecorationAccent'))

const exitTiming = { duration: 180, easing: 'ease-in' }
const modalStack = []
let unlockedOverflow = ''

function animateExit(backdrop) {
  if (!backdrop || matchMedia('(prefers-reduced-motion: reduce)').matches || !backdrop.animate) return
  const snapshot = backdrop.cloneNode(true)
  const panel = snapshot.firstElementChild
  snapshot.inert = true
  snapshot.setAttribute('aria-hidden', 'true')
  snapshot.style.pointerEvents = 'none'
  snapshot.style.zIndex = '99'
  const filterIds = new Map()
  snapshot.querySelectorAll('filter[id]').forEach((element) => { const before = element.id; element.id = `exit-${crypto.randomUUID()}`; filterIds.set(before, element.id) })
  snapshot.querySelectorAll('[style]').forEach((element) => { for (const [before, after] of filterIds) element.style.cssText = element.style.cssText.replaceAll(`#${before}`, `#${after}`) })
  snapshot.querySelectorAll('[id]:not(filter)').forEach((element) => element.removeAttribute('id'))
  const theme = window.getComputedStyle(backdrop)
  const themeVariables = [...theme].filter((name) => name.startsWith('--')).map((name) => [name, theme.getPropertyValue(name)])
  const scrollTop = backdrop.firstElementChild?.firstElementChild?.scrollTop ?? 0
  const originalCanvases = backdrop.querySelectorAll('canvas')
  snapshot.querySelectorAll('canvas').forEach((canvas, index) => {
    if (canvas.width && canvas.height) canvas.getContext('2d')?.drawImage(originalCanvases[index], 0, 0)
  })

  // Strict Mode can replay effect cleanup while the original dialog is still mounted.
  queueMicrotask(() => {
    if (backdrop.isConnected) return
    // Replacing a setup step must not leave a second dimming layer over its successor.
    if (document.querySelector('.dialog-backdrop:not([aria-hidden="true"])')) return
    const shell = document.createElement('div')
    shell.className = 'chunked-user-shell contents'
    for (const [name, value] of themeVariables) shell.style.setProperty(name, value)
    shell.append(snapshot)
    document.body.append(shell)
    if (panel?.firstElementChild) panel.firstElementChild.scrollTop = scrollTop
    const drawer = panel?.classList.contains('focus-media__drawer')
    panel?.animate(drawer
      ? [{ transform: 'translateX(0)' }, { transform: theme.direction === 'rtl' ? 'translateX(-100%)' : 'translateX(100%)' }]
      : [{ transform: 'translateY(0)' }, { transform: 'translateY(-12px)' }], exitTiming)
    snapshot.animate([{ opacity: 1 }, { opacity: 0 }], exitTiming).finished
      .then(() => shell.remove(), () => shell.remove())
  })
}

export default function Modal(props) {
  const visible = useContext(SurfaceVisibilityContext)
  return visible ? <ModalContent {...props} /> : null
}

function ModalContent({ eyebrow, title, translateTitle = true, titleAside, mascot = <SproutMascot />, titleClassName = 'mt-2 text-3xl font-normal text-[var(--theme-text,#253a30)]', onClose, onCloseAll, onBack, children, footer, className = '', contentClassName = '', rightInset, dismissOnBackdrop = true, dismissOnEscape = true, keyboardAware = false }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const themeVariables=useThemeVariables()
  const { active: activeDecoration, motion: decorationMotion } = useDecoration() || {}
  const titleId = useId()
  const dialogRef = useRef(null)
  const backdropRef = useRef(null)
  const closeRef = useRef(onCloseAll ?? onClose)
  const escapeRef = useRef(dismissOnEscape)

  useLayoutEffect(() => {
    if (keyboardAware) return fitVisualViewport(backdropRef.current)
  }, [keyboardAware])

  useLayoutEffect(() => {
    const backdrop = backdropRef.current
    return () => animateExit(backdrop)
  }, [])

  useLayoutEffect(() => {
    closeRef.current = onCloseAll ?? onClose
    escapeRef.current = dismissOnEscape
  }, [onClose, onCloseAll, dismissOnEscape])

  useEffect(() => {
    const previouslyFocused = document.activeElement
    // Lock the viewport without making body a new scroll container for
    // sticky elements such as the navigation sidebar.
    const scrollRoot = document.documentElement
    const dialog = dialogRef.current
    if (!modalStack.length) unlockedOverflow = scrollRoot.style.overflow
    modalStack.push(dialog)
    scrollRoot.style.overflow = 'hidden'
    if (!focusInitialModalField(dialog)) dialog?.focus({ preventScroll: true })
    const closeOnEscape = (event) => {
      if (modalStack.at(-1) !== dialog) return
      if (event.key === 'Escape' && escapeRef.current) closeRef.current()
      if (event.key === 'Tab') {
        const focusable = [...(dialogRef.current?.querySelectorAll('button, a[href], input, select, textarea, [tabindex="0"]') ?? [])]
          .filter((element) => !element.matches(':disabled') && element.getClientRects().length > 0)
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (!first) {
          event.preventDefault()
        } else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialogRef.current)) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      const index = modalStack.indexOf(dialog)
      if (index !== -1) modalStack.splice(index, 1)
      if (!modalStack.length) scrollRoot.style.overflow = unlockedOverflow
      previouslyFocused?.focus?.({ preventScroll: true })
    }
  }, [])

  // Keep the overlay outside page containers that can clip or transform it.
  return createPortal(
    <div className="chunked-user-shell contents" style={themeVariables}>
    <div ref={backdropRef} data-keyboard-aware={keyboardAware || undefined} className={`dialog-backdrop fixed inset-0 z-[100] grid place-items-center overflow-x-hidden overflow-y-auto overscroll-contain p-4 ${rightInset == null ? 'bg-black/40 backdrop-blur-sm' : 'bg-black/25 sm:justify-items-end sm:pr-[var(--dialog-right)]'}`}
      style={rightInset == null ? undefined : { '--dialog-right': `clamp(1rem, ${rightInset}px, 50vw)` }}
      onMouseDown={(event) => { if (dismissOnBackdrop && event.target === event.currentTarget) (onCloseAll ?? onClose)() }}>
      <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className={`surface flex max-h-[calc(100dvh-2rem)] min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-[22px] border border-soft p-2 shadow-2xl outline-none [overflow-wrap:anywhere] ${activeDecoration ? 'modal-decorated-panel' : ''} ${className}`}>
        <div className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain rounded-[14px] p-3 sm:p-5 ${activeDecoration ? 'modal-decorated-content' : ''} ${contentClassName}`}>
        {eyebrow && !activeDecoration && <div className="mono text-[10px] uppercase tracking-[.15em] text-muted">{t(eyebrow)}</div>}
        <div className="modal-decorated-heading flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {activeDecoration && <Suspense fallback={null}><ModalDecorationAccent decoration={activeDecoration} motion={decorationMotion}/></Suspense>}
          {eyebrow && activeDecoration && <div className="mono basis-full text-[10px] uppercase tracking-[.15em] text-muted">{t(eyebrow)}</div>}
          {onBack && <button type="button" aria-label={uiT("Back to previous step")} onClick={onBack} className="grid size-9 pointer-coarse:size-11 shrink-0 place-items-center rounded-full hover:bg-[var(--theme-tint)]"><span aria-hidden="true" className="inline-block rtl:rotate-180">←</span></button>}
          <h2 id={titleId} className={`min-w-0 flex-1 ${titleClassName}`}>{translateTitle && typeof title === 'string' ? t(title) : title}</h2>
          {mascot}
          {titleAside}
          {!titleAside && <button type="button" aria-label={uiT("Close dialog")} onClick={() => (onCloseAll ?? onClose)()} className="grid size-9 pointer-coarse:size-11 shrink-0 place-items-center rounded-full hover:bg-[var(--theme-tint)]"><span aria-hidden="true">×</span></button>}
        </div>
        {children}
        </div>
        {footer && <footer className="shrink-0 border-t border-soft px-3 py-3 sm:px-5">{footer}</footer>}
      </section>
    </div>
    </div>,
    document.fullscreenElement || document.body,
  )
}
