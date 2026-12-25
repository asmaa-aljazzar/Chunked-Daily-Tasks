import { useEffect, useId, useRef, useState } from 'react'
import { useOutletContext } from 'react-router'
import { toast } from 'sonner'
import DropdownMenu from '../../components/ui/DropdownMenu'
import Icon from '../../components/ui/Icon'
import UserNavigation from '../../components/user/UserNavigation'

const views = { full: 'Full view', scene: 'Scene only', timer: 'Timer only', sceneTimer: 'Scene + timer' }

function canvasTextColor(color) {
  const channels = [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16) / 255)
  const linear = channels.map((value) => value < 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2] > 0.179 ? '#111' : '#fff'
}

export default function FocusStage({ title, headerDetail, backdrop, backdropActive, backdropColor, timer, time, timerAction, panel, panelLabel, panelSubtitle, panelSubtitleTitle, actions, settings, sound, status }) {
  const [view, setView] = useState('full')
  const [hidePet, setHidePet] = useState(false)
  const [hideEdgeTimer, setHideEdgeTimer] = useState(false)
  const [hideViewMenu, setHideViewMenu] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [edgeOpen, setEdgeOpen] = useState(false)
  const { navPosition, collapsedSidebar } = useOutletContext()
  const titleId = useId()
  const panelId = useId()
  const viewMenu = useRef(null)
  const panelAnchor = useRef(null)
  const sceneOnly = view === 'scene'
  const timerOnly = view === 'timer'
  const sceneView = sceneOnly || view === 'sceneTimer'
  const compact = view !== 'full'

  useEffect(() => {
    if (!panelOpen || compact) return
    function closePanel(event) {
      if (panelAnchor.current?.contains(event.target) || event.target.closest?.('.dialog-backdrop')) return
      setPanelOpen(false)
    }
    document.addEventListener('pointerdown', closePanel, true)
    return () => document.removeEventListener('pointerdown', closePanel, true)
  }, [compact, panelOpen])

  useEffect(() => {
    if (!compact && !hideViewMenu) return
    function reveal(event) {
      if (event.key !== 'Escape') return
      if (hideViewMenu) {
        setHideViewMenu(false)
        requestAnimationFrame(() => viewMenu.current?.querySelector('button')?.focus())
        return
      }
      if (edgeOpen) {
        setEdgeOpen(false)
        viewMenu.current?.querySelector('button')?.focus()
        return
      }
      setView('full')
      viewMenu.current?.querySelector('button')?.focus()
    }
    window.addEventListener('keydown', reveal)
    return () => window.removeEventListener('keydown', reveal)
  }, [compact, edgeOpen, hideViewMenu])

  function changeView(next) {
    if (next !== view) setHideEdgeTimer(false)
    setView(next)
    setEdgeOpen(false)
  }

  return <section className={`focus-room${compact ? ' focus-room--compact' : ''}${sceneOnly ? ' focus-room--scene-only' : ''}${timerOnly ? ' focus-room--timer-only' : ''}${hidePet ? ' focus-room--hide-pet' : ''}`}
    style={backdropColor && !timerOnly ? { backgroundColor: backdropColor, color: canvasTextColor(backdropColor) } : undefined}
    data-nav-dock={navPosition} data-solo={panelLabel === 'Current chunk' || undefined} aria-labelledby={titleId}>
    <header className={`focus-room__header${collapsedSidebar && navPosition === 'sidebar' ? ' focus-room__header--offset' : ''}`} hidden={compact}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h1 id={titleId}>{title}</h1>
        {headerDetail}
      </div>
      <div className="focus-room__header-actions">
        {actions}
        {settings?.length > 0 && <DropdownMenu portal label="Focus Room settings"
          triggerClassName="focus-room__secondary focus-room__icon" trigger={<Icon name="settings" size={18} />}
          menuClassName="w-56" items={settings} />}
      </div>
    </header>
    {status && <div className="focus-room__status" hidden={compact}>{status}</div>}
    <div className={`focus-room__desk${backdropActive && !timerOnly ? ' focus-room__desk--scene' : ''}`}>
      {backdrop}
      <div className="focus-room__controls">
      <div className="focus-room__stage-timer" hidden={sceneOnly}>{timer}</div>
      {panel && <div ref={panelAnchor} className="focus-room__chunk-anchor" hidden={compact}>
        <button type="button" className="focus-room__secondary focus-room__panel-toggle"
          aria-expanded={panelOpen} aria-controls={panelId} hidden={compact}
          onClick={() => setPanelOpen((open) => !open)}>
          <Icon name={panelOpen ? 'right' : 'left'} size={15} />
          <span className="min-w-0">
            {panelLabel}
            {panelSubtitle && <span className="focus-room__panel-subtitle" title={panelSubtitleTitle}>{panelSubtitle}</span>}
          </span>
        </button>
        <aside className="focus-room__chunk" id={panelId} hidden={compact || !panelOpen}>{panel}</aside>
      </div>}
      {sceneOnly && time && !hideEdgeTimer && <div className="focus-room__edge-timer">
        <div className="focus-room__edge-time">
          <span role="timer" aria-label="Focus countdown">{time}</span>
          {timerAction && <button type="button" onClick={timerAction.onClick} disabled={timerAction.disabled}>{timerAction.label}</button>}
          <button type="button" className="focus-room__inline-dismiss" aria-label="Hide scene timer"
          onClick={() => {
            setHideEdgeTimer(true)
            viewMenu.current?.querySelector('button')?.focus({ preventScroll: true })
            toast('Scene timer hidden', {
              description: 'Switch away from Scene only and back to bring it back.',
              action: { label: 'Restore', onClick: () => setHideEdgeTimer(false) },
            })
          }}><Icon name="close" size={15} /></button>
        </div>
      </div>}
      {sceneView && <div className="focus-room__scene-navigation" data-dock={navPosition === 'sidebar' ? 'left' : navPosition}
        data-open={edgeOpen} onPointerEnter={(event) => { if (event.pointerType === 'mouse') setEdgeOpen(true) }}
        onPointerLeave={(event) => {
          if (!event.currentTarget.contains(document.activeElement)) setEdgeOpen(false)
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(':hover')) setEdgeOpen(false)
        }}>
        <button type="button" className="focus-room__navigation-edge" aria-label="Toggle navigation"
          aria-expanded={edgeOpen} onClick={() => setEdgeOpen((open) => !open)} />
        <aside className="focus-room__scene-sidebar" aria-label="Focus Room navigation" inert={!edgeOpen}>
          <UserNavigation horizontal={navPosition === 'top' || navPosition === 'bottom'} onNavigate={() => setEdgeOpen(false)} />
        </aside>
      </div>}
      </div>
      <div className="focus-room__media-controls">
      {sound && <div className="focus-room__music-slot" hidden={compact}>{sound}</div>}
      {!hideViewMenu && <div ref={viewMenu} className="focus-room__view-menu">
        <DropdownMenu portal label={`Focus Room view · ${views[view]}`}
          triggerClassName="focus-room__view-trigger inline-flex items-center gap-1.5"
          trigger={<>{views[view]} <Icon name="chevron-down" size={16} /></>}
          items={[
            ...Object.entries(views).map(([id, label]) => ({
              label, icon: view === id ? 'check' : undefined, onSelect: () => changeView(id),
            })),
            { label: 'Hide pet', icon: hidePet ? 'check' : undefined, onSelect: () => setHidePet((hidden) => !hidden) },
          ]} />
        <button type="button" className="focus-room__inline-dismiss" aria-label="Hide view button. Press Escape to restore."
          onClick={() => {
            setHideViewMenu(true)
            toast('View button hidden', {
              description: 'Press Esc to bring it back.',
              action: { label: 'Restore', onClick: () => setHideViewMenu(false) },
            })
          }}><Icon name="close" size={15} /></button>
      </div>}
      </div>
    </div>
  </section>
}
