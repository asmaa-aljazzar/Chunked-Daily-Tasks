import { useI18n } from '../locale/useI18n'
import { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { FocusSessionContext, useFocusWorkspace } from './FocusSessionContext'
import { toast } from 'sonner'
import DropdownMenu from '../../components/ui/DropdownMenu'
import Icon from '../../components/ui/Icon'
import UserNavigation from '../../components/user/UserNavigation'
import SurfaceVisibilityContext from '../../components/ui/SurfaceVisibilityContext'
import useTimerSounds from './useTimerSounds'
import RoomDecorations from '../decorations/RoomDecorations'
import { useDecoration } from '../decorations/DecorationProvider'

const views = { full: 'Full view', scene: 'Scene only', timer: 'Timer only', sceneTimer: 'Scene + timer' }

function canvasTextColor(color) {
  const channels = [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16) / 255)
  const linear = channels.map((value) => value < 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2] > 0.179 ? '#111' : '#fff'
}

export default function FocusStage({ title, headerDetail, backdrop, backdropActive, backdropColor, timer, time, timerAction, panel, panelLabel, panelSubtitle, panelSubtitleTitle, actions, settings, sound, status, cameraGrid, roomControls, speakerSlot, running = false, paused = false, onPauseTimer, onResumeTimer, onStopTimer, timerControlsDisabled = false, timerControlReason = '', watch, openWatch, timerPhase = 'focus', completedSessions = 0, sessionGoal = 0, soundPreferences = {}, participants, joinCue = 0 }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const decoration = useDecoration()
  const [view, setView] = useState('full')
  const [hidePet, setHidePet] = useState(false)
  const [hideEdgeTimer, setHideEdgeTimer] = useState(false)
  const [hideViewMenu, setHideViewMenu] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [edgeOpen, setEdgeOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [cameraControlsOpen, setCameraControlsOpen] = useState(false)
  const { navPosition, collapsedSidebar, celebrateGoal, muted, soundVolume } = useFocusWorkspace()
  const previousCompleted = useRef(null)
  useTimerSounds({ joinCue, running, phase: timerPhase, cues: soundPreferences.cues !== false, clockTick: soundPreferences.clockTick, muted, volume: (soundVolume ?? 40) / 100 })
  useEffect(() => {
    document.title = running && time ? `${time} · ${timerPhase === 'short' ? 'Short break' : timerPhase === 'long' ? 'Long break' : 'Focus'} — Chunked` : 'Chunked'
  }, [running, time, timerPhase])
  useEffect(() => () => { document.title = 'Chunked' }, [])
  useEffect(() => {
    if (!sessionGoal) return
    const before = previousCompleted.current
    previousCompleted.current = completedSessions
    if (before !== null && completedSessions > before && before < sessionGoal && completedSessions >= sessionGoal) celebrateGoal?.('Focus session goal reached')
  }, [completedSessions, sessionGoal, celebrateGoal])
  const goalExceeded = sessionGoal > 0 && (completedSessions > sessionGoal || (completedSessions === sessionGoal && running && timerPhase === 'focus'))
  const session = useContext(FocusSessionContext)
  const report = session?.report
  const visible = session?.visible !== false
  const registerTimerControls = session?.registerTimerControls
  const canPause = Boolean(onPauseTimer)
  const canResume = Boolean(onResumeTimer)
  const canStop = Boolean(onStopTimer)
  useLayoutEffect(() => {
    return registerTimerControls?.({ pause: onPauseTimer, resume: onResumeTimer, stop: onStopTimer })
  }, [registerTimerControls, onPauseTimer, onResumeTimer, onStopTimer])
  useEffect(() => { report?.({ title, time, running, paused, canPause, canResume, canStop, controlsDisabled: timerControlsDisabled, controlReason: timerControlReason }) }, [report, title, time, running, paused, canPause, canResume, canStop, timerControlsDisabled, timerControlReason])
  const titleId = useId()
  const panelId = useId()
  const viewMenu = useRef(null)
  const panelAnchor = useRef(null)
  const stage = useRef(null)
  const cameraPopover = useRef(null)
  useEffect(() => {
    const changed = () => setFullscreen(Boolean(document.fullscreenElement?.contains(stage.current)))
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])
  useEffect(() => {
    if (!visible && document.fullscreenElement?.contains(stage.current)) document.exitFullscreen()?.catch(() => {})
  }, [visible])
  const sceneOnly = view === 'scene'
  const timerOnly = view === 'timer'
  const sceneView = sceneOnly || view === 'sceneTimer'
  const compact = view !== 'full'
  const hasCameras = Boolean(cameraGrid || watch)
  useEffect(() => {
    if (!hasCameras || !sceneOnly || !cameraControlsOpen || !visible) return
    function dismiss(event) {
      if (cameraPopover.current?.contains(event.target) || event.target.closest?.('[role="menu"], .dialog-backdrop')) return
      setCameraControlsOpen(false)
    }
    document.addEventListener('pointerdown', dismiss, true)
    return () => document.removeEventListener('pointerdown', dismiss, true)
  }, [hasCameras, sceneOnly, cameraControlsOpen, visible])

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
    if (!visible || (!compact && !hideViewMenu)) return
    function reveal(event) {
      if (event.key !== 'Escape') return
      if (fullscreen) return
      if (cameraControlsOpen) { setCameraControlsOpen(false); return }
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
  }, [compact, edgeOpen, hideViewMenu, visible, fullscreen, cameraControlsOpen])

  function changeView(next) {
    if (next !== view) setHideEdgeTimer(false)
    setView(next)
    setEdgeOpen(false)
    setCameraControlsOpen(false)
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (stage.current?.requestFullscreen) await (stage.current.closest('.focus-session-surface') || stage.current).requestFullscreen()
      else toast.info('Fullscreen is unavailable in this browser. Use its fullscreen shortcut instead.')
    } catch { toast.error('Could not enter fullscreen. Try your browser fullscreen shortcut.') }
  }

  if (cameraGrid || watch) return <section ref={stage} className={`focus-room focus-room--camera${watch ? ' focus-room--watch' : ''}${hidePet ? ' focus-room--hide-pet' : ''}`} data-camera-view={view} data-nav-dock={navPosition} data-goal-exceeded={goalExceeded || undefined} style={backdropColor ? { backgroundColor: backdropColor, color: canvasTextColor(backdropColor) } : undefined} aria-labelledby={titleId}>
    <header className={`focus-room__header${collapsedSidebar && navPosition === 'sidebar' ? ' focus-room__header--offset' : ''}`}>
      <div className="flex min-w-0 flex-1 flex-wrap items-start gap-2"><div className="order-2 basis-full text-sm">{headerDetail}</div><h1 className="order-1 break-words" id={titleId}>{title}</h1></div>
      <div className="focus-room__header-actions">{actions}{settings?.length > 0 && <DropdownMenu portal label={uiT("Study room settings")} triggerClassName="focus-room__secondary focus-room__icon" trigger={<Icon name="settings" size={18} />} menuClassName="w-56" items={settings} />}</div>
    </header>
    {status && <div className="focus-room__status">{status}</div>}
    <div className="focus-room__camera-scene">{backdrop}{visible && <RoomDecorations context={decoration} watch={Boolean(watch)} backdropActive={backdropActive}/>}</div>
    <div className="study-camera-layout"><main hidden={timerOnly}>{!timerOnly && <>{watch}{cameraGrid && (watch ? <details className="mt-4"><summary className="cursor-pointer text-sm font-semibold">{uiT("Cameras")}</summary>{cameraGrid}</details> : cameraGrid)}</>}</main><aside ref={cameraPopover} className="study-camera-layout__sidebar" aria-label={uiT("Room timer and controls")}>
      {sceneOnly && <button type="button" className="study-camera-layout__compact-timer" aria-label={uiT("{value1}, {value2} controls", {value1: time ?? 'Room timer', value2: cameraControlsOpen ? uiT("hide") : uiT("show")})} aria-expanded={cameraControlsOpen} onClick={() => setCameraControlsOpen((open) => !open)}><Icon name="clock" size={16} /><span role="timer">{time}</span><Icon name={cameraControlsOpen ? 'chevron-down' : 'settings'} size={15} /></button>}
      <div className="study-camera-layout__scroll" hidden={sceneOnly && !cameraControlsOpen}>{timer}{speakerSlot}{panel && <><button type="button" className="focus-room__secondary mt-2 w-full" aria-expanded={panelOpen} onClick={() => setPanelOpen(!panelOpen)}>{panelLabel || uiT("Tasks")}</button>{panelOpen && <div ref={panelAnchor} className="mt-3">{panel}</div>}</>}</div>
      <div className="study-camera-layout__dock focus-room__room-tools" hidden={sceneOnly && !cameraControlsOpen}><SurfaceVisibilityContext.Provider value={visible && (!sceneOnly || cameraControlsOpen)}>{roomControls}</SurfaceVisibilityContext.Provider></div>
    </aside></div>
    {sound && <div className="focus-room__music-slot">{sound}</div>}
    <div ref={viewMenu} className={`focus-room__view-menu${watch ? ' focus-room__view-menu--watch' : ''}`}><DropdownMenu portal label={uiT("Room view")} triggerClassName="focus-room__view-trigger inline-flex items-center gap-1.5" trigger={<>{view === 'scene' ? (watch ? uiT("Watch only") : uiT("Cameras only")) : view === 'timer' ? uiT("Timer only") : uiT("Full view")} <Icon name="chevron-down" size={15} /></>} items={[
        { label: 'Full view', onSelect: () => changeView('full') },
        { label: watch ? 'Watch only' : 'Cameras only', onSelect: () => changeView('scene') },
        { label: 'Timer only', onSelect: () => changeView('timer') },
        { label: fullscreen ? 'Exit fullscreen' : 'Fullscreen', onSelect: toggleFullscreen },
        { label: 'Hide pet', icon: hidePet ? 'check' : undefined, onSelect: () => setHidePet((value) => !value) },
      ]} /><button type="button" className="focus-room__inline-dismiss" aria-label={fullscreen ? uiT("Exit fullscreen") : uiT("Enter fullscreen")} title={fullscreen ? uiT("Exit fullscreen") : uiT("Enter fullscreen")} onClick={toggleFullscreen}><Icon name="fullscreen" size={17} /></button></div>
    {watch && <button type="button" className="focus-room__view-menu focus-room__view-trigger" onClick={openWatch}><Icon name="play" size={16} />{t("Videos")}</button>}
  </section>

  return <section ref={stage} className={`focus-room${compact ? ' focus-room--compact' : ''}${sceneOnly ? ' focus-room--scene-only' : ''}${timerOnly ? ' focus-room--timer-only' : ''}${hidePet ? ' focus-room--hide-pet' : ''}`}
    style={backdropColor && !timerOnly ? { backgroundColor: backdropColor, color: canvasTextColor(backdropColor) } : undefined}
    data-nav-dock={navPosition} data-goal-exceeded={goalExceeded || undefined} data-solo={panelLabel === 'Current chunk' || undefined} aria-labelledby={titleId}>
    <header className={`focus-room__header${collapsedSidebar && navPosition === 'sidebar' ? ' focus-room__header--offset' : ''}`} hidden={compact && !roomControls}>
      <div className="focus-room__heading">
        <h1 className="break-words" id={titleId}>{title}</h1>
        {headerDetail && <div className="focus-room__heading-detail">{headerDetail}</div>}
      </div>
      <div className="focus-room__header-stack">
        <div className="focus-room__header-actions">
          {actions}
          {settings?.length > 0 && <DropdownMenu portal label={uiT("Focus Room settings")}
            triggerClassName="focus-room__secondary focus-room__icon" trigger={<Icon name="settings" size={18} />}
            menuClassName="w-56" items={settings} />}
        </div>
        {panel && !compact && <div ref={panelAnchor} className="focus-room__header-chunk">
          <button type="button" className="focus-room__secondary focus-room__panel-toggle"
            aria-expanded={panelOpen} aria-controls={panelId} onClick={() => setPanelOpen((open) => !open)}>
            <Icon name={panelOpen ? 'chevron-up' : 'chevron-down'} size={18} />
            <span className="min-w-0">{t(panelLabel)}
              {panelSubtitle && <span className="focus-room__panel-subtitle" title={panelSubtitleTitle}>{panelSubtitle}</span>}
            </span>
          </button>
          <aside className="focus-room__chunk" id={panelId} hidden={!panelOpen}>{panel}</aside>
        </div>}
      </div>
    </header>
    {status && <div className="focus-room__status" hidden={compact}>{status}</div>}
    <div className={`focus-room__desk${backdropActive && !timerOnly ? ' focus-room__desk--scene' : ''}`}>
      {backdrop}
      {visible && <RoomDecorations context={decoration} backdropActive={backdropActive}/>}
      {participants && !timerOnly && <ul aria-label={uiT("Room participants")} className="focus-room__participant-names">{participants.map((member) => <li key={member.id} className="flex items-center gap-2"><Icon name="user" size={18} /><span className="truncate">{member.name}</span></li>)}</ul>}
      <div className="focus-room__controls">
      <div className="focus-room__stage-timer" hidden={sceneOnly}>{timer}{speakerSlot}</div>

      {sceneOnly && time && !hideEdgeTimer && <div className="focus-room__edge-timer">
        <div className="focus-room__edge-time">
          <span role="timer" aria-label={uiT("Focus countdown")}>{time}</span>
          {timerAction && <button type="button" onClick={timerAction.onClick} disabled={timerAction.disabled}>{t(timerAction.label)}</button>}
          <button type="button" className="focus-room__inline-dismiss" aria-label={uiT("Hide scene timer")}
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
        <button type="button" className="focus-room__navigation-edge" aria-label={uiT("Toggle navigation")}
          aria-expanded={edgeOpen} onClick={() => setEdgeOpen((open) => !open)} />
        <aside className="focus-room__scene-sidebar" aria-label={uiT("Focus Room navigation")} inert={!edgeOpen}>
          <UserNavigation horizontal={navPosition === 'top' || navPosition === 'bottom'} onNavigate={() => setEdgeOpen(false)} />
        </aside>
      </div>}
      </div>
      <div className="focus-room__media-controls">
      {roomControls && <div className="focus-room__room-tools">{roomControls}</div>}
      {sound && <div className="focus-room__music-slot" hidden={compact}>{sound}</div>}
      {!hideViewMenu && <div ref={viewMenu} className="focus-room__view-menu">
        <DropdownMenu portal label={uiT("Focus Room view · {value1}", {value1: uiT(views[view])})}
          triggerClassName="focus-room__view-trigger inline-flex items-center gap-1.5"
          trigger={<>{t(views[view])} <Icon name="chevron-down" size={16} /></>}
          items={[
            ...Object.entries(views).map(([id, label]) => ({
              label, icon: view === id ? 'check' : undefined, onSelect: () => changeView(id),
            })),
            { label: 'Hide pet', icon: hidePet ? 'check' : undefined, onSelect: () => setHidePet((hidden) => !hidden) },
            { label: fullscreen ? 'Exit fullscreen' : 'Fullscreen', onSelect: toggleFullscreen },
          ]} />
        <button type="button" className="focus-room__inline-dismiss" aria-label={fullscreen ? uiT("Exit fullscreen") : uiT("Enter fullscreen")} title={fullscreen ? uiT("Exit fullscreen") : uiT("Enter fullscreen")} onClick={toggleFullscreen}><Icon name="fullscreen" size={17} /></button>
        <button type="button" className="focus-room__inline-dismiss" aria-label={uiT("Hide view button. Press Escape to restore.")}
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
