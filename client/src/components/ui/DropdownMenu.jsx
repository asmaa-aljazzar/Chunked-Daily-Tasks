import { useContext, useEffect, useId, useRef, useState } from 'react'
import SurfaceVisibilityContext from './SurfaceVisibilityContext'
import { createPortal } from 'react-dom'
import Icon from './Icon'
import { useI18n } from '../../features/locale/useI18n'
import { useThemeVariables } from '../../features/theme/ThemeContext'

function MenuEntries({ items, close }) {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(null)
  const parentButton = useRef(null)
  const childMenu = useRef(null)
  function open(item, button) {
    parentButton.current = button
    const rect = button.getBoundingClientRect()
    const width = Math.min(224, window.innerWidth - 24)
    const rtl = getComputedStyle(button).direction === 'rtl'
    const rightFits = rect.right + width + 8 < window.innerWidth - 12
    const leftFits = rect.left - width - 8 > 12
    const left = (rtl && leftFits) || !rightFits ? Math.max(12, rect.left - width - 6) : rect.right + 6
    setExpanded({ label: item.label, items: item.items, left: Math.min(left, window.innerWidth - width - 12), top: Math.max(12, Math.min(rect.top, window.innerHeight - Math.min(item.items.length * 36 + 12, 360) - 12)), width })
  }
  function closeChild() { setExpanded(null); parentButton.current?.focus() }
  return <>{items.map((item) => item.items ? <div key={item.label} role="none">
    <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={expanded?.label === item.label} onPointerEnter={(event) => { if (event.pointerType === 'mouse') open(item, event.currentTarget) }} onClick={(event) => expanded?.label === item.label ? closeChild() : open(item, event.currentTarget)} onKeyDown={(event) => { if (event.key === (getComputedStyle(event.currentTarget).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight')) { event.preventDefault(); event.stopPropagation(); open(item, event.currentTarget); requestAnimationFrame(() => childMenu.current?.querySelector('button')?.focus()) } }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-xs text-[var(--theme-text)] hover:bg-[var(--theme-tint)]">
      {item.icon && <Icon name={item.icon} size={13} />}<span className="flex-1">{item.translate === false ? item.label : t(item.label)}</span><Icon name="right" size={13} className="rtl:rotate-180" />
    </button>
  </div> : <button key={item.label} type="button" role={item.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'} aria-checked={item.checked} disabled={item.disabled} style={item.style} onPointerEnter={() => setExpanded(null)} onClick={() => { close(); item.onSelect() }} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-xs disabled:opacity-50 ${item.danger ? 'text-[var(--theme-danger)] hover:bg-[var(--theme-danger-tint)]' : 'text-[var(--theme-text)] hover:bg-[var(--theme-tint)]'}`}>
    {item.checked !== undefined ? <span className="grid size-3.5 place-items-center rounded border border-soft">{item.checked && <Icon name="check" size={11} />}</span> : item.icon && <Icon name={item.icon} size={13} />}{item.translate === false ? item.label : t(item.label)}
  </button>)}
  {expanded && <div ref={childMenu} role="menu" aria-label={expanded.label} style={{ left: expanded.left, top: expanded.top, width: expanded.width, maxHeight: 'min(360px, calc(100dvh - 24px))' }} className="surface fixed z-[125] overflow-y-auto rounded-xl border border-soft p-1.5 shadow-lg" onKeyDown={(event) => { if (event.key === 'Escape' || event.key === (document.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft')) { event.preventDefault(); event.stopPropagation(); closeChild() } }}><MenuEntries items={expanded.items} close={close} /></div>}
  </>
}
export default function DropdownMenu({ label, items, portal = false, portalScope = 'user', portalAlign = 'end', trigger, triggerClassName, summary, quickActions, menuClassName = '', keepOpenOnScroll = false }) {
  const {t:uiT, direction} = useI18n()

  const visible = useContext(SurfaceVisibilityContext)
  const themeVariables=useThemeVariables()
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const focusEdge = useRef('first')
  const touchTrigger = useRef(false)

  useEffect(() => {
    if (!open || !visible) return
    function positionMenu() {
      if (!portal || !menuRef.current || !triggerRef.current) return
      const menu = menuRef.current
      const anchor = triggerRef.current.getBoundingClientRect()
      if (!anchor.width || !anchor.height) { setOpen(false); return }
      if (portalScope === 'admin') {
        const adminRoot = triggerRef.current.closest('.chunked-admin')
        if (adminRoot) {
          const styles = window.getComputedStyle(adminRoot)
          const properties = ['--admin-canvas', '--admin-surface', '--admin-text', '--admin-muted', '--admin-line', '--admin-gold']
          properties.forEach((property) => menu.style.setProperty(property, styles.getPropertyValue(property)))
        }
      }
      menu.style.maxHeight = `${Math.max(0, window.innerHeight - 32)}px`
      menu.style.overflowY = 'auto'
      const bounds = menu.getBoundingClientRect()
      const rtl=getComputedStyle(triggerRef.current).direction==='rtl'
      const alignLeft=portalAlign==='left'||(portalAlign==='end'&&rtl)||(portalAlign==='start'&&!rtl)
      const anchorLeft = alignLeft ? anchor.left : anchor.right - bounds.width
      const left = Math.max(16, Math.min(anchorLeft, window.innerWidth - bounds.width - 16))
      const top = anchor.bottom + bounds.height + 8 <= window.innerHeight - 16
        ? anchor.bottom + 8 : Math.max(16, anchor.top - bounds.height - 8)
      menu.style.left = `${left}px`
      menu.style.top = `${top}px`
    }
    positionMenu()
    const buttons = menuRef.current?.querySelectorAll('button[role^="menuitem"]:not(:disabled)')
    const initial = focusEdge.current === 'last' ? buttons?.[buttons.length - 1] : buttons?.[0]
    // Touch activation must not force focus or scroll the viewport.
    if (!touchTrigger.current) initial?.focus({ preventScroll: true })

    function dismissOutside(event) {
      if (!containerRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false)
    }
    function dismissFocusOutside(event) {
      // A touch can blur a button without moving focus to another control.
      if (event.target !== document.body && event.target !== document.documentElement) dismissOutside(event)
    }
    function dismissEscape(event) {
      if (event.key !== 'Escape' || (event.target.closest?.('[role=menu]') && event.target.closest('[role=menu]') !== menuRef.current)) return
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      triggerRef.current?.focus()
    }

    document.addEventListener('pointerdown', dismissOutside, true)
    document.addEventListener('keydown', dismissEscape, true)
    document.addEventListener('focusin', dismissFocusOutside, true)
    function dismissOnScroll(event) {
      if (!portal || menuRef.current?.contains(event.target)) return
      if (keepOpenOnScroll) positionMenu()
      else setOpen(false)
    }
    window.addEventListener('resize', positionMenu)
    if (keepOpenOnScroll) window.visualViewport?.addEventListener('resize', positionMenu)
    // Account details can grow after toggling testing or changing language.
    const observer = keepOpenOnScroll && portal && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(positionMenu) : null
    if (observer && menuRef.current) observer.observe(menuRef.current)
    window.addEventListener('scroll', dismissOnScroll, true)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside, true)
      document.removeEventListener('keydown', dismissEscape, true)
      document.removeEventListener('focusin', dismissFocusOutside, true)
      window.removeEventListener('resize', positionMenu)
      if (keepOpenOnScroll) window.visualViewport?.removeEventListener('resize', positionMenu)
      observer?.disconnect()
      window.removeEventListener('scroll', dismissOnScroll, true)
    }
  }, [open, portal, portalScope, portalAlign, visible, keepOpenOnScroll, direction])

  function navigateMenu(event) {
    const owner = event.target.closest('[role=menu]') || menuRef.current
    const buttons = [...owner.querySelectorAll('button[role^="menuitem"]:not(:disabled)')].filter((button) => button.closest('[role=menu]') === owner)
    const index = buttons.indexOf(document.activeElement)
    let next
    if (event.key === 'ArrowDown') next = (index + 1) % buttons.length
    if (event.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = buttons.length - 1
    if (next != null) {
      event.preventDefault()
      buttons[next]?.focus()
    }
  }

  const menu = open && visible && <div ref={menuRef} id={menuId} role="menu" aria-label={uiT(label)} onKeyDown={navigateMenu} className={`surface max-w-[calc(100dvw-2rem)] rounded-xl border border-soft shadow-lg ${portalScope === 'admin' ? 'admin-theme-dropdown' : ''} ${quickActions ? `grid ${menuClassName || 'w-48'} gap-1.5 p-2.5` : `p-1.5 ${menuClassName || 'w-44'}`} ${portal ? 'fixed z-[120]' : 'absolute end-0 top-full z-30 mt-1'}`}>
    {summary && <div role="presentation" className="border-b border-soft px-1 pb-2">{summary}</div>}
    {quickActions && <div role="group" aria-label={uiT("Quick settings")} className="flex flex-wrap gap-2 border-b border-soft px-1 py-2">
      {quickActions.map(({ id, label, icon, disabled, onSelect, checked }) => <button key={id} type="button" role={checked===undefined?'menuitem':'menuitemcheckbox'} aria-checked={checked}
        aria-label={uiT(label)} title={uiT(label)} aria-disabled={disabled || undefined}
        onClick={() => { if (!disabled) onSelect() }}
        className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border text-[var(--theme-text)] hover:bg-[var(--theme-tint)] aria-disabled:opacity-50 ${checked===undefined?'w-9':'px-2 text-xs font-semibold'} ${checked?'border-[var(--primary)] bg-[var(--theme-tint-strong)]':'border-soft'}`}>
        <Icon name={icon} size={16} />{id==='appearance-testing'&&<span>{uiT("Testing") + " "}{checked?uiT("On"):uiT("Off")}</span>}
      </button>)}
    </div>}
    <MenuEntries items={items} close={() => { triggerRef.current?.focus({ preventScroll: true }); setOpen(false) }} />
  </div>

  return (
    <div ref={containerRef} className={`relative ${triggerClassName ? 'inline-block align-middle' : trigger ? 'min-w-0' : 'shrink-0'}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={uiT(label)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onPointerDown={(event) => { touchTrigger.current = event.pointerType === 'touch' || event.pointerType === 'pen' }}
        onClick={(event) => { if (event.detail === 0) touchTrigger.current = false; focusEdge.current = 'first'; setOpen((value) => !value) }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            touchTrigger.current = false
            focusEdge.current = event.key === 'ArrowUp' ? 'last' : 'first'
            setOpen(true)
          }
        }}
        className={triggerClassName ?? (trigger ? 'max-w-full rounded-lg p-1 hover:bg-[var(--theme-tint-strong)]' : 'rounded-lg p-1.5 text-muted opacity-60 hover:bg-[var(--theme-tint-strong,#e6e8de)] hover:opacity-100')}
      >
        {trigger ?? <Icon name="more" size={16} />}
      </button>
      {portal ? createPortal(<div dir={direction} className={portalScope === 'admin' ? 'contents' : 'chunked-user-shell contents'} style={portalScope==='user'?themeVariables:undefined}>{menu}</div>, document.fullscreenElement || document.body) : menu}
    </div>
  )
}
