import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import FocusRoom from '../../pages/user/FocusRoom'
import { FocusSessionContext, FocusSnapshotContext } from './FocusSessionContext'
import SurfaceVisibilityContext from '../../components/ui/SurfaceVisibilityContext'
import { focusSessionPath } from './focusSessionPath'
import FloatingFocusTimer from './FloatingFocusTimer'

// The session owns devices and heartbeat polling, so changing app pages must not unmount it.
export default function PersistentFocusSession({ workspace, children, onPathChange }) {
  const { pathname } = useLocation()
  const destination = focusSessionPath(pathname)
  const inRoom = Boolean(destination)
  const [path, setPath] = useState(destination)
  const [snapshot, setSnapshot] = useState(null)
  const timerControls = useRef(null)
  const registerTimerControls = useCallback((controls) => {
    timerControls.current = controls
    return () => { if (timerControls.current === controls) timerControls.current = null }
  }, [])
  if (inRoom && path !== destination) setPath(destination)
  const currentPath = inRoom ? destination : path
  const session = useMemo(() => ({ workspace, path: currentPath, visible: inRoom, report: setSnapshot, registerTimerControls }), [workspace, currentPath, inRoom, registerTimerControls])
  useEffect(() => { onPathChange(currentPath || '/focus-room') }, [currentPath, onPathChange])
  return <FocusSessionContext.Provider value={session}><FocusSnapshotContext.Provider value={snapshot}>
    {currentPath && <div className="focus-session-surface" hidden={!inRoom} inert={!inRoom}>
      <SurfaceVisibilityContext.Provider value={inRoom}>
      <FocusRoom invite={currentPath.split('/')[2]} />
      </SurfaceVisibilityContext.Provider>
    </div>}
    {children}
    {!inRoom && snapshot?.running && snapshot.time && currentPath && <FloatingFocusTimer path={currentPath} title={snapshot.title} time={snapshot.time}
      canPause={snapshot.canPause} canStop={snapshot.canStop} controlsDisabled={snapshot.controlsDisabled} controlReason={snapshot.controlReason}
      onPause={() => timerControls.current?.pause?.()} onStop={() => timerControls.current?.stop?.()} />}
  </FocusSnapshotContext.Provider></FocusSessionContext.Provider>
}
