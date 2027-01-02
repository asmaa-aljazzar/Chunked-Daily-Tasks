import FocusSessionProgress from './FocusSessionProgress'
import Select from '../../components/ui/Select'
import { modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { useI18n } from '../locale/useI18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useSelector } from 'react-redux'
import { toast } from 'sonner'
import api from '../../api'
import Modal from '../../components/ui/Modal'
import SproutMascot from '../../components/user/SproutMascot'
import useFocusTimer, { phases } from './useFocusTimer'
import RoomCommunication from './RoomCommunication'
import { roomShareUrl } from './roomInvite'
import FocusStage from './FocusStage'
import Icon from '../../components/ui/Icon'
import RoomTasks from './RoomTasks'
import RoomTasksPanel from './RoomTasksPanel'
import RoomCurrentChunk, { useRoomCurrentChunk } from './RoomCurrentChunk'
import TimerSettings from './TimerSettings'
import RoomSettingsPanel from './RoomSettingsPanel'
import FocusWatch from './FocusWatch'
import WatchQueueEditor from './WatchQueueEditor'
import ResetTimerDialog from './ResetTimerDialog'
import { syncFocusHistory } from './focusHistory'
import CameraPreview from './media/CameraPreview'
import CameraGrid from './media/CameraGrid'
import useStudyMedia from './media/useStudyMedia'
import useRoomProfilePreview from './media/useRoomProfilePreview'
import { createApprovedCamera, deviceError } from './media/studyMedia'
import './media/studyMedia.css'
import './roomCommunication.css'

const endpoint = '/api/focus-rooms'
const invitePattern = /^(?:[a-zA-Z0-9]{40}|[A-Z]{6})$/

export { default as StudyTogether } from './StudyTogether'

export default function SharedFocusRoom({ invite, openMedia, backdrop, backdropActive, backdropColor, sound, watch, openWatch, personalWatchState }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const navigate = useNavigate()
  const userId = useSelector((state) => state.auth.user?.id)
  const chunkContext = useRoomCurrentChunk()
  const [room, setRoom] = useState(null)
  const [reentry, setReentry] = useState(() => performance.getEntriesByType('navigation')[0]?.type === 'reload')
  const [joinCue, setJoinCue] = useState(0)
  const [error, setError] = useState(() => invitePattern.test(invite) ? '' : 'This invite link is invalid.')
  const [showInvite, setShowInvite] = useState(false)
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now)
  const personal = useFocusTimer(userId)
  const [followRoom, setFollowRoom] = useState(() => !personal.running)
  const following = useRef(followRoom)
  const [showTimerSettings, setShowTimerSettings] = useModalDraft(modalDraftKey(userId, `room-${invite}`), 'timer-settings', false)
  const [showPersonalSettings, setShowPersonalSettings] = useModalDraft(modalDraftKey(userId, `room-${invite}`), 'personal-settings', false)
  const [resetOpen, setResetOpen] = useState(false)
  const [showRoomSettings, setShowRoomSettings] = useState(false)
  const [speakerTarget, setSpeakerTarget] = useState(null)
  const [taskList, setTaskList] = useModalDraft(modalDraftKey(userId, `room-${invite}`), 'tasks', null)
  const [previewPolicy, setPreviewPolicy] = useState(null)
  const [confirmExit, setConfirmExit] = useState(null)
  const [transferTo, setTransferTo] = useState('')
  const [roomWatchOpen, setRoomWatchOpen] = useState(false)
  const [roomPlaylist, setRoomPlaylist] = useState(null)
  const followWatchKey = `chunked:room-watch:${userId}:${invite}`
  const [watchHidden, setWatchHidden] = useState(false)
  const [followWatch, setFollowWatch] = useState(() => { try { return localStorage.getItem(followWatchKey) !== 'false' } catch { return true } })
  useEffect(() => { try { localStorage.setItem(followWatchKey, String(followWatch)) } catch { /* Keep this visit usable. */ } }, [followWatchKey, followWatch])
  const approved = useRef(null)
  const admissionApproved = useRef(false)
  const [cameraPreferences, setCameraPreferences] = useState({ camera: '', effect: 'none' })
  const captureRequest = useRef(0)
  const roomSnapshot = useRef(null)
  const [cameraBusy, setCameraBusy] = useState(false)
  const writing = useRef(false)
  const revision = useRef(0)
  const url = `${endpoint}/${invite}`
  const inviteLink = roomShareUrl(window.location.origin, room?.invite, room?.share_origin)
  const media = useStudyMedia(url, room?.media?.epoch, Boolean(room?.media?.enabled))
  useRoomProfilePreview(url, room?.camera_policy !== 'disabled' ? room?.members?.find(member => member.id === userId)?.media_identity : null)
  const publishCamera = media.publishCamera
  useEffect(() => {
    if (media.connection !== 'connected' || !approved.current) return
    const track = approved.current
    approved.current = null
    if (room?.camera_policy === 'disabled') track.stop()
    else publishCamera(track)
  }, [media.connection, publishCamera, room?.camera_policy])
  useEffect(() => () => { approved.current?.stop(); captureRequest.current++ }, [])
  useEffect(() => {
    if (media.connection === 'disconnected' && media.error && approved.current) { approved.current.stop(); approved.current = null }
  }, [media.connection, media.error])

  const receive = useCallback((data) => {
    const before = roomSnapshot.current
    if (before && data.visibility === 'private' && !data.is_fixed && data.host_id === userId && data.members.some((member) => !before.members.some((previous) => previous.id === member.id))) setJoinCue((value) => value + 1)
    roomSnapshot.current = data
    if (data.camera_policy === 'disabled') { setPreviewPolicy(null); setCameraBusy(false); captureRequest.current++ }
    const time = Date.now()
    setNow(time)
    setRoom({ ...data, localEnd: data.ends_at === null ? null : time + Math.max(0, data.ends_at - data.server_time) * 1000 })
  }, [userId])

  async function toggleRoomMicrophone() {
    if (!room?.voice_open || media.connection !== 'connected' || media.working) return
    if (!media.voiceJoined) media.joinVoice()
    await media.toggleMicrophone()
  }

  async function toggleCamera() {
    if (!room || room.camera_policy === 'disabled' || cameraBusy) return
    if (media.localVideo) {
      if (room.camera_policy === 'required') { toast.info('This room requires your camera.', { action: { label: 'Leave room', onClick: () => setConfirmExit('leave') } }); return }
      await media.stopCamera(); return
    }
    if (!admissionApproved.current) { setPreviewPolicy(room.camera_policy); return }
    const request = ++captureRequest.current
    const epoch = room.media.epoch
    setCameraBusy(true)
    try {
      const track = await createApprovedCamera(cameraPreferences)
      if (request !== captureRequest.current || roomSnapshot.current?.media?.epoch !== epoch || roomSnapshot.current?.camera_policy === 'disabled') { track.stop(); return }
      await media.publishCamera(track)
    } catch (failure) { if (request === captureRequest.current) toast.error(deviceError(failure)) }
    finally { if (request === captureRequest.current) setCameraBusy(false) }
  }

  useEffect(() => {
    if (!invitePattern.test(invite) || reentry) return
    const controller = new AbortController()
    let timer
    async function sync() {
      const version = revision.current
      try {
        if (writing.current) return
        const { data } = await api.get(url, { params: { following: following.current ? 1 : 0 }, signal: controller.signal })
        if (controller.signal.aborted || version !== revision.current) return
        receive(data)
        setError('')
      } catch (failure) {
        if (controller.signal.aborted || version !== revision.current) return
        if ([401, 403, 404, 409, 410].includes(failure.response?.status)) {
          setRoom(null)
          setError(failure.response?.data?.message || 'Your room access ended. You can return to Focus Room and join again.')
          controller.abort()
        } else {
          setError('Connection interrupted. Reconnecting…')
        }
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(sync, 2500)
      }
    }
    async function start() {
      try {
        const preview = await api.get(`${url}/preview`, { signal: controller.signal })
        if (controller.signal.aborted) return
        if (preview.data.camera_policy !== 'disabled' && !preview.data.media_enabled) { setError('Camera rooms are temporarily unavailable. Please try again later.'); return }
        if (preview.data.camera_policy !== 'disabled' && !admissionApproved.current) {
          setPreviewPolicy(preview.data.camera_policy)
          return
        }
        const { data } = await api.post(`${url}/join`, {}, { signal: controller.signal })
        if (controller.signal.aborted) return
        receive(data)
        setError('')
        timer = window.setTimeout(() => sync(), 2500)
      } catch (failure) {
        approved.current?.stop(); approved.current = null
        if (!controller.signal.aborted) setError(failure.response?.status === 409 ? 'This room is full.'
          : failure.response?.status === 404 ? 'This room is closed or the invite no longer works.' : failure.response?.data?.message || 'Could not join the room. Try again.')
      }
    }
    start()
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [url, invite, retry, reentry, receive])

  const localEnd = room?.localEnd
  useEffect(() => {
    if (localEnd == null) return
    const tick = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(tick)
  }, [localEnd])

  async function action(command, input) {
    if (writing.current) return false
    writing.current = true
    revision.current++
    setBusy(true)
    setError('')
    try {
      if (command === 'leave' || command === 'close') {
        await api.delete(command === 'leave' ? `${url}/membership` : url, { data: input })
        navigate('/focus-room', { replace: true })
      } else {
        const { data } = command === 'watch' ? await api.put(`${url}/watch`, input)
          : command === 'background' ? await api.patch(`${url}/background`, input)
          : command === 'background-file' ? await api.post(`${url}/background-file`, input)
          : command === 'settings' ? await api.patch(`${url}/settings`, input)
          : command === 'timer-settings' ? await api.patch(`${url}/timer-settings`, input)
          : command === 'tasks' ? await api.put(`${url}/tasks`, input)
          : command === 'day-tasks' ? await api.patch(`${url}/day-tasks`, input)
          : command === 'remove-member' ? await api.delete(url + '/members/' + input.userId)
          : command === 'messages' ? await api.post(`${url}/messages`, input)
          : await api.patch(`${url}/timer`, { action: command, phase: input })
        receive(data)
        if (command === "remove-member") toast.success(t("Member removed"))
      }
      return true
    } catch (failure) {
      const message = failure.response?.data?.message
      const feedback = failure.response?.status === 403 && command === 'messages' ? 'The host closed chat.'
        : failure.response?.status === 422 && message ? message : 'Couldn’t save that room action. Try again.'
      if (['tasks', 'timer-settings', 'background', 'background-file', 'remove-member', 'watch'].includes(command)) toast.error(message || feedback)
      else setError(feedback)
      return false
    } finally {
      revision.current++
      writing.current = false
      setBusy(false)
    }
  }

  async function copyInvite() {
    if (!inviteLink) return
    try {
      await navigator.clipboard.writeText(inviteLink)
      toast.success(t('Invite link copied.'))
    } catch {
      setShowInvite(true)
      toast.info(t('Select the invite link to copy it manually.'))
    }
  }

  async function copyCode() {
    try { await navigator.clipboard.writeText(room.join_code); toast.success(t('Room code copied')) }
    catch { toast.info(`${t('Room code')}: ${room.join_code}`) }
  }

  const running = followRoom ? localEnd != null : personal.running
  const seconds = followRoom ? (room ? (running ? Math.max(0, Math.ceil((localEnd - now) / 1000)) : room.remaining) : 0) : personal.seconds
  const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const host = room?.host_id === userId
  const phase = followRoom ? room?.phase : personal.timer.mode
  const completed = followRoom ? room?.completed : personal.timer.completed
  const goal = followRoom ? room?.settings.goal : personal.settings.goal
  const controlsTimer = !followRoom || host
  const paused = room && (followRoom ? room.remaining < room.settings[phase] * 60 : personal.timer.remaining < personal.timer.duration)
  const timerAction = controlsTimer ? {
    label: running ? 'Pause' : paused ? 'Resume' : 'Start',
    onClick: () => followRoom ? action(running ? 'pause' : 'start') : personal.toggle(),
    disabled: followRoom && busy,
  } : null

  const settings = [
    { label: 'Personal', icon: 'user', items: [
      { label: 'Background', icon: 'image', onSelect: () => openMedia('background') },
      { label: 'Sound', icon: 'music', onSelect: () => openMedia('sound') },
      { label: 'Timer settings', icon: 'clock', onSelect: () => setShowPersonalSettings(true) },
      { label: 'Follow room timer', checked: followRoom, onSelect: () => {
        if (!followRoom && personal.running) personal.toggle()
        following.current = !followRoom; setFollowRoom(!followRoom)
      } },
      ...(room?.camera_policy !== 'disabled' && room ? [{ label: 'Camera & background', icon: 'camera', onSelect: () => setPreviewPolicy(room.camera_policy) }] : []),
    ] },
    { label: 'Watch', icon: 'play', items: [
      ...(!room?.is_fixed ? [{ label: 'Watch together', checked:followWatch, onSelect: () => { setWatchHidden(false); setFollowWatch(true); setRoomWatchOpen(true) } }] : []),
      { label: 'My videos (only me)', checked: !followWatch || Boolean(room?.is_fixed), onSelect: () => { setWatchHidden(false); setFollowWatch(false); openWatch() } },
    ] },
    { label: 'Tasks', icon: 'check', items: [
      { label: 'My Day tasks', onSelect: () => setTaskList('my') },
      { label: 'Shared room tasks', onSelect: () => setTaskList('room') },
      ...(room?.shared_tasks ?? []).map((list) => ({ label: `${list.name}'s tasks`, onSelect: () => setTaskList(list.user_id) })),
    ] },
    ...(host ? [{ label: 'Room settings', icon: 'settings', items: [
      { label: 'Shared timer', onSelect: () => setShowTimerSettings(true) },
      { label: 'Permissions & room', onSelect: () => setShowRoomSettings(true) },
      { label: 'Close room', danger: true, disabled: busy, onSelect: () => setConfirmExit('close') },
    ] }] : []),
    { label: 'Leave room', icon: 'logout', danger: true, disabled: busy, onSelect: () => setConfirmExit('leave') },
  ]
  const otherList = room?.shared_tasks.find((list) => list.user_id === taskList)
  const showingList = room && (taskList === 'my' || taskList === 'room' || otherList)

  const me = room?.members.find((member) => member.id === userId)
  const personalWatch = !watchHidden && (!followWatch || room?.is_fixed) ? watch : null
  const sharedWatch = !watchHidden && followWatch && room?.watch_state?.enabled !== false && room?.watch_state?.items?.length
  return <><FocusStage title={room?.name ?? uiT("Study room")} backdrop={backdrop} backdropActive={backdropActive} backdropColor={backdropColor} sound={sound} time={room ? time : null}
    headerDetail={<><RoomCurrentChunk chunk={chunkContext.currentChunk} {...chunkContext} />{inviteLink && <button type="button" className="inline-flex min-h-9 pointer-coarse:min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-soft bg-[var(--theme-surface)] px-2 py-1 text-xs font-semibold text-[var(--theme-text)]" title={uiT("Share invite link")} onClick={() => setShowInvite(true)}><Icon name="link" size={15} />{uiT("Invite")}</button>}</>}
    watch={watchHidden ? null : sharedWatch ? <FocusWatch onEnd={async () => { if (!host || await action('watch', { ...room.watch_state, enabled: false, playing: false })) setWatchHidden(true) }} shared onPlaylist={setRoomPlaylist} editable={host} state={room.watch_state} onQueue={() => setRoomWatchOpen(true)} onChange={(state) => action('watch', state)} /> : personalWatch}
    openWatch={sharedWatch ? () => setRoomWatchOpen(true) : openWatch}
    timerPhase={phase} completedSessions={completed} sessionGoal={goal} soundPreferences={personal.settings} joinCue={joinCue}
    participants={room?.camera_policy === 'disabled' ? room.members : null}
    running={Boolean(room && running)} paused={Boolean(!running && paused)} timerControlsDisabled={followRoom && busy}
    timerControlReason={controlsTimer ? '' : room?.is_fixed ? 'This shared timer runs automatically. Choose your own timer in the room to control it.' : 'The host controls this shared timer.'}
    onPauseTimer={controlsTimer ? async () => { if (!running) return true; if (followRoom) return action('pause'); personal.toggle(); return true } : undefined}
    onResumeTimer={controlsTimer ? async () => { if (running) return true; if (followRoom) return action("start"); personal.toggle(); return true } : undefined}
    onStopTimer={controlsTimer ? async () => { if (followRoom) return action('reset'); personal.selectMode(phase); return true } : undefined}
    speakerSlot={room?.camera_policy === 'disabled' ? <div ref={setSpeakerTarget} className="room-session-speakers" /> : null}
    cameraGrid={room?.camera_policy !== 'disabled' && room ? <CameraGrid watchMode={Boolean(!watchHidden && (sharedWatch || personalWatch))} members={room.members} userId={userId} media={media} onCameraSettings={() => setPreviewPolicy(room.camera_policy)} onToggleMicrophone={toggleRoomMicrophone} microphoneDisabled={!room.voice_open || media.connection !== "connected" || media.working} /> : null}
    timerAction={timerAction}
    settings={room ? settings : []}
    actions={room ? <>
      {!room.is_fixed && <button type="button" className="focus-room__secondary inline-flex items-center gap-2" aria-haspopup="dialog" disabled={busy} onClick={()=>{setWatchHidden(false);setFollowWatch(true);setRoomWatchOpen(true)}}><Icon name="play" size={17}/>{t("Watch together")}</button>}
      <button type="button" className="focus-room__secondary inline-flex items-center gap-2" aria-haspopup="dialog" disabled={busy} onClick={() => setTaskList('room')}><Icon name="check" size={18} />{t("Tasks")}</button>
    </> : <Link className="focus-room__secondary" to="/focus-room">{uiT("Back to Focus Room")}</Link>}
    status={error || (room?.camera_policy === 'required' && !media.localVideo) ? <>{error && <p role="alert">{t(error)} {!room && error !== "You were removed from this room by the owner." && invitePattern.test(invite) &&
      <button type="button" onClick={() => { setError(''); admissionApproved.current = false; setRetry((value) => value + 1) }}>{t("Retry")}</button>}</p>}
      {room?.camera_policy === 'required' && !media.localVideo && <p role="alert">{uiT("This room requires a camera.") + " "}{me?.camera_deadline && uiT("Enable it before {value1} or leave the room.", {value1: new Date(me.camera_deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })})} <button type="button" className="underline" onClick={toggleCamera}>{uiT("Enable camera")}</button> · <button type="button" className="underline" onClick={() => setConfirmExit('leave')}>{uiT("Leave")}</button></p>}</> : null}
    timer={room ? <section className="focus-room__timer" aria-label={followRoom ? uiT("Shared focus timer") : uiT("Personal focus timer")}>
        <SproutMascot className="focus-room__sprout" mood={running && phase !== 'focus' ? 'sleep' : 'idle'} />
        <div className="focus-room__phases" aria-label={uiT("Timer phase")}>
          {Object.entries(phases).map(([key, label]) => <button type="button" key={key} aria-pressed={phase === key}
            disabled={!controlsTimer || busy || running} onClick={() => followRoom ? action('phase', key) : personal.selectMode(key)}>{t(label)}</button>)}
        </div>
        {!followRoom && <span className="focus-room__timer-mode">{uiT("Personal timer")}</span>}
        <div className="focus-room__time" role="timer" aria-label={t(phases[phase])}>{time}</div>
        {controlsTimer ? <div className="flex flex-wrap gap-2">
          <button type="button" className="focus-room__primary" disabled={busy}
            onClick={() => followRoom ? action(running ? 'pause' : 'start') : personal.toggle()}>{running ? uiT("Pause") : uiT("Start")}</button>
          <button type="button" className="focus-room__secondary" disabled={busy}
            onClick={() => running ? setResetOpen(true) : followRoom ? action('reset') : personal.selectMode(phase)}>{t("Reset")}</button>
        </div> : <p>{room.is_fixed ? uiT("This shared timer runs automatically.") : uiT("The host controls this timer.")}</p>}
        <FocusSessionProgress completed={completed} goal={goal}/>
      </section> : !error && <p className="focus-room__timer" role="status">{uiT("Joining room…")}</p>}
      roomControls={room && <RoomCommunication room={room} busy={busy} url={url} action={action} media={media} userId={userId} speakerTarget={speakerTarget} onCopyInvite={() => setShowInvite(true)} onCameraToggle={toggleCamera} cameraBusy={cameraBusy} />} />
    {reentry && <Modal title={uiT("Enter this room again?")} mascot={null} className="max-w-md" onClose={() => navigate('/focus-room', { replace: true })}>
      <p className="mt-3 text-sm text-muted">{uiT("Rejoin with your microphone muted. You can check your camera before entering.")}</p>
      <div className="mt-5 flex justify-end gap-2"><button type="button" className="focus-room__secondary" onClick={() => navigate('/focus-room', { replace: true })}>{uiT("Back to solo")}</button><button type="button" className="focus-room__primary" onClick={() => setReentry(false)}>{uiT("Enter room")}</button></div>
    </Modal>}
    {previewPolicy && <CameraPreview policy={previewPolicy} preferences={cameraPreferences} liveRoom={Boolean(room)} liveCamera={media.localVideo} liveMicrophoneOn={Boolean(room && media.voiceJoined && !media.muted)} liveMicrophoneDisabled={!room?.voice_open || media.connection !== "connected" || media.working} onToggleLiveMicrophone={toggleRoomMicrophone} onStopLiveCamera={media.stopCamera} onClose={() => { setPreviewPolicy(null); if (!room) navigate('/focus-room', { replace: true }) }} onConfirm={({ track, preferences }) => {
      setPreviewPolicy(null)
      setCameraPreferences(preferences)
      admissionApproved.current = true
      if (!room) { approved.current = track; admissionApproved.current = true; setRetry((value) => value + 1) }
      else if (track) media.publishCamera(track)
    }} />}
    {confirmExit && room && <Modal title={confirmExit === 'close' ? uiT("Close this room?") : uiT("Leave this room?")} mascot={null} className="max-w-md" onClose={() => { if (!busy) setConfirmExit(null) }}>
      <p className="mt-3 text-sm text-muted">{confirmExit === 'close' ? uiT("Everyone will be disconnected and this invite link will stop working.") : host && room.members.length > 1 ? uiT("Choose who will host after you leave. If they leave first, the longest-present participant becomes host.") : room.is_fixed ? uiT("The public room stays available for everyone else.") : uiT("Your microphone and camera will stop when you leave.")}</p>
      {host && confirmExit === 'leave' && room.members.length > 1 && <label className="mt-3 grid gap-1 text-sm">{uiT("Next host")}<Select className="rounded-lg border border-soft bg-[var(--theme-surface)] p-2" value={transferTo || room.members.find((member) => member.id !== userId)?.id} onChange={(event) => setTransferTo(event.target.value)}>{room.members.filter((member) => member.id !== userId).map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</Select></label>}
      <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} className="focus-room__secondary" onClick={() => setConfirmExit(null)}>{uiT("Stay")}</button><button type="button" disabled={busy} className="focus-room__primary" onClick={() => action(confirmExit, confirmExit === 'leave' && host && room.members.length > 1 ? { transfer_to: Number(transferTo || room.members.find((member) => member.id !== userId)?.id) } : {})}>{confirmExit === 'close' ? uiT("Close room") : uiT("Leave room")}</button></div>
    </Modal>}
    {showTimerSettings && room && host && <TimerSettings room={room} settings={room.settings} busy={busy}
      onClose={() => setShowTimerSettings(false)} onSave={(input) => action('timer-settings', input)} />}
    {showPersonalSettings && room && <TimerSettings settings={personal.settings} onClose={() => setShowPersonalSettings(false)} onSave={personal.updateSettings} onResetToday={async () => { await syncFocusHistory(userId); await api.delete('/api/focus-history/today'); personal.resetToday() }} />}
    {resetOpen && <ResetTimerDialog busy={busy} onClose={() => setResetOpen(false)} onRestart={async () => { if (followRoom) { if (await action('reset')) await action('start') } else { personal.selectMode(phase); personal.toggle() } setResetOpen(false) }} />}
    {showRoomSettings && room && host && <RoomSettingsPanel room={room} busy={busy} action={action} onClose={() => setShowRoomSettings(false)} />}
    {roomWatchOpen && room && <WatchQueueEditor sharedQueue personalQueue={host && !room.watch_state?.items?.length ? personalWatchState : null} playlist={roomPlaylist} title={t("Watch together")} state={room.watch_state} premium={Boolean(room.watch_entitlements?.playlists)} editable={host} allowGuestVideos={Boolean(room.watch_state?.allow_guest_videos)} maxVideos={room.watch_entitlements?.max_videos ?? 1} onGuestPermissionChange={host ? async (enabled) => { if (!await action('watch', { guest_permission: enabled })) throw new Error(t('Could not update Watch together.')) } : undefined} onAppend={async (items) => { if (!await action('watch', { append_items: items })) throw new Error(t('Could not update Watch together.')) }} onClose={() => setRoomWatchOpen(false)} onChange={async (state) => { if (!await action('watch', { ...state, queue_revision: state.queue_revision ?? room.watch_state?.queue_revision ?? 0 })) throw new Error('Could not update Watch together.'); setWatchHidden(false); setFollowWatch(true) }} />}
    {room && (taskList === 'room' || taskList === 'my') && <RoomTasksPanel key={taskList} initialTab={taskList} room={room} host={host} busy={busy} action={action} onClose={() => setTaskList(null)}/>}
    {showingList && otherList && <RoomTasks key={taskList} title={uiT("{value1}'s tasks", {value1: otherList.name})} items={otherList.items} editable={false} busy={busy} onClose={() => setTaskList(null)}/>}
    {showInvite && room && <Modal title={uiT("Invite people")} className="max-w-md" onClose={() => setShowInvite(false)}>
      <p className="mt-3 text-sm text-muted">{t("Share this link to join the room directly. New members must create and verify an account, and may need beta approval.")}</p>
      <div className="study-invite-link">
        <label className="grid min-w-0 gap-1 text-sm font-semibold">{t("Room invite link")}<input dir="ltr" className="w-full min-w-0 rounded-lg border border-soft px-3 py-2 text-sm" value={inviteLink} readOnly onFocus={(event) => event.currentTarget.select()} /></label>
        <button type="button" className="focus-room__primary study-invite-copy" onClick={copyInvite}><Icon name="link" size={17}/><span>{t("Copy invite link")}</span></button>
      </div>
      {room.join_code && <div className="study-invite-code"><p className="m-0 text-xs text-muted">{t("Joining from inside Chunked? Use the room code.")}</p><div className="study-invite-code__row"><strong dir="ltr" className="tracking-widest">{room.join_code}</strong><button type="button" className="focus-room__secondary study-invite-copy" onClick={copyCode}>{t("Copy room code")}</button></div></div>}
      <div className="study-invite-actions"><button type="button" className="focus-room__secondary" onClick={() => setShowInvite(false)}>{t("Done")}</button></div>
    </Modal>}
  </>
}
