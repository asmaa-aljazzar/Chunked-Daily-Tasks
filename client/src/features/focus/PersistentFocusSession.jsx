import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useI18n } from '../locale/useI18n'
// Its styles are also shared by controls outside the room; preserve them eagerly.
import '../../pages/user/focusRoom.css'
import { FocusSessionContext, FocusSnapshotContext } from './FocusSessionContext'
import SurfaceVisibilityContext from '../../components/ui/SurfaceVisibilityContext'
import { focusSessionPath, nextFloatingTimerState, showFloatingTimer } from './focusSessionPath'
import FloatingFocusTimer from './FloatingFocusTimer'

const FocusRoom = lazy(() => import('../../pages/user/FocusRoom'))

// The session owns devices and heartbeat polling, so changing app pages must not unmount it.
export default function PersistentFocusSession({ workspace, children, onPathChange }) {
  const { pathname } = useLocation()
  const { t } = useI18n()
  const destination = focusSessionPath(pathname)
  const inRoom = Boolean(destination)
  const [path, setPath] = useState(destination)
  const [floating, setFloating] = useState(null)
  const timerControls = useRef(null)
  const registerTimerControls = useCallback((controls) => {
    timerControls.current = controls
    return () => { if (timerControls.current === controls) timerControls.current = null }
  }, [])
  if (inRoom && path !== destination) setPath(destination)
  const currentPath = inRoom ? destination : path
  const snapshot = floating?.path === currentPath ? floating.snapshot : null
  const report = useCallback((next) => setFloating((previous) => nextFloatingTimerState(previous, currentPath, next, inRoom)), [currentPath, inRoom])
  const dismiss = useCallback(() => setFloating((previous) => previous ? { ...previous, dismissed: true } : previous), [])
  const session = useMemo(() => ({ workspace, path: currentPath, visible: inRoom, report, registerTimerControls }), [workspace, currentPath, inRoom, report, registerTimerControls])
  useEffect(() => { onPathChange(currentPath || '/focus-room') }, [currentPath, onPathChange])
  return <FocusSessionContext.Provider value={session}><FocusSnapshotContext.Provider value={snapshot}>
    {currentPath && <div className="focus-session-surface" hidden={!inRoom} inert={!inRoom}>
      <SurfaceVisibilityContext.Provider value={inRoom}>
      <Suspense fallback={<div role="status" aria-label={t('Loading')} className="mx-auto max-w-5xl px-5 py-8"><div className="h-8 w-44 rounded-lg bg-[var(--theme-track)] motion-safe:animate-pulse" /><div className="mt-6 h-56 rounded-xl bg-[var(--theme-track)] motion-safe:animate-pulse" /></div>}>
        <FocusRoom invite={currentPath.split('/')[2]} />
      </Suspense>
      </SurfaceVisibilityContext.Provider>
    </div>}
    {children}
    {showFloatingTimer(floating, currentPath, inRoom) && <FloatingFocusTimer path={currentPath} title={snapshot.title} time={snapshot.time}
      running={snapshot.running} paused={snapshot.paused} canResume={snapshot.canResume}
      canPause={snapshot.canPause} canStop={snapshot.canStop} controlsDisabled={snapshot.controlsDisabled} controlReason={snapshot.controlReason}
      onDismiss={dismiss} onPause={() => timerControls.current?.pause?.()} onResume={() => timerControls.current?.resume?.()} onStop={() => timerControls.current?.stop?.()} />}
  </FocusSnapshotContext.Provider></FocusSessionContext.Provider>
}
