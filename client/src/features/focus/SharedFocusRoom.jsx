import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useSelector } from 'react-redux'
import { toast } from 'sonner'
import api from '../../api'
import Modal from '../../components/ui/Modal'
import SproutMascot from '../../components/user/SproutMascot'
import useFocusTimer, { phases } from './useFocusTimer'
import RoomCommunication from './RoomCommunication'
import FocusStage from './FocusStage'
import DropdownMenu from '../../components/ui/DropdownMenu'
import Icon from '../../components/ui/Icon'
import RoomTasks from './RoomTasks'
import TimerSettings from './TimerSettings'

const endpoint = '/api/focus-rooms'
const invitePattern = /^[a-zA-Z0-9]{40}$/

export function StudyTogether({ settings, onClose }) {
  const navigate = useNavigate()
  const [invite, setInvite] = useState('')
  const [name, setName] = useState('')
  const [limit, setLimit] = useState(10)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  async function create() {
    setCreating(true)
    setError('')
    try {
      const { data } = await api.post(endpoint, { ...settings, name: name.trim() || 'Study room', member_limit: limit })
      navigate(`/focus-room/${data.invite}`)
    } catch {
      setError('Couldn’t create a room. Try again.')
      setCreating(false)
    }
  }

  function join(event) {
    event.preventDefault()
    const code = invite.trim().replace(/\/+$/, '').match(/(?:^|\/focus-room\/)([a-zA-Z0-9]{40})(?:[?#].*)?$/)?.[1]
    if (!code) {
      setError('Enter a Chunked room invite link or code.')
      return
    }
    navigate(`/focus-room/${code}`)
  }

  return <Modal title="Study together" className="max-w-md" onClose={() => { if (!creating) onClose() }}>
    <div className="mt-4 grid gap-4">
      <form className="grid gap-2" onSubmit={(event) => { event.preventDefault(); if (!creating) create() }}>
        <label htmlFor="focus-room-name">Room name</label>
        <input id="focus-room-name" className="focus-media__input" maxLength={70} placeholder="Study room"
          value={name} onChange={(event) => setName(event.target.value)} />
        <label className="flex items-center justify-between gap-2">Member limit (up to 10)
          <input className="focus-media__input w-20" type="number" required min="2" max="10" value={limit}
            onChange={(event) => setLimit(event.target.value)} />
        </label>
        <button className="focus-room__primary" disabled={creating}>{creating ? 'Creating…' : 'Create room'}</button>
      </form>
      <form className="grid gap-2" onSubmit={join}>
        <label htmlFor="focus-invite">Room invite</label>
        <input className="rounded-lg border border-soft bg-[var(--theme-surface)] p-2" id="focus-invite"
          value={invite} onChange={(event) => setInvite(event.target.value)} required placeholder="Paste an invite link" />
        <button className="focus-room__secondary" disabled={creating}>Join room</button>
      </form>
      <p className="m-0 text-xs text-muted">Public rooms · Coming soon</p>
      {error && <p role="alert">{error}</p>}
    </div>
  </Modal>
}

export default function SharedFocusRoom({ invite, openMedia, backdrop, backdropActive, backdropColor, sound }) {
  const navigate = useNavigate()
  const userId = useSelector((state) => state.auth.user?.id)
  const [room, setRoom] = useState(null)
  const [error, setError] = useState(() => invitePattern.test(invite) ? '' : 'This invite link is invalid.')
  const [showInvite, setShowInvite] = useState(false)
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now)
  const personal = useFocusTimer(userId)
  const [followRoom, setFollowRoom] = useState(() => !personal.running)
  const following = useRef(followRoom)
  const [showTimerSettings, setShowTimerSettings] = useState(false)
  const [taskList, setTaskList] = useState(null)
  const writing = useRef(false)
  const revision = useRef(0)
  const url = `${endpoint}/${invite}`
  const inviteLink = `${window.location.origin}/focus-room/${invite}`

  function receive(data) {
    const time = Date.now()
    setNow(time)
    setRoom({ ...data, localEnd: data.ends_at === null ? null : time + Math.max(0, data.ends_at - data.server_time) * 1000 })
  }

  useEffect(() => {
    if (!invitePattern.test(invite)) return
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
        if (failure.response?.status === 404) {
          setRoom(null)
          setError('This room is closed or the invite no longer works.')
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
        const { data } = await api.post(`${url}/join`, {}, { signal: controller.signal })
        if (controller.signal.aborted) return
        receive(data)
        setError('')
        timer = window.setTimeout(() => sync(), 2500)
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.response?.status === 409 ? 'This room is full.'
          : failure.response?.status === 404 ? 'This room is closed or the invite no longer works.' : 'Couldn’t join the room. Try again.')
      }
    }
    start()
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [url, invite, retry])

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
        await api.delete(command === 'leave' ? `${url}/membership` : url)
        navigate('/focus-room', { replace: true })
      } else {
        const { data } = command === 'settings' ? await api.patch(`${url}/settings`, input)
          : command === 'timer-settings' ? await api.patch(`${url}/timer-settings`, input)
          : command === 'tasks' ? await api.put(`${url}/tasks`, input)
          : command === 'messages' ? await api.post(`${url}/messages`, input)
          : await api.patch(`${url}/timer`, { action: command, phase: input })
        receive(data)
      }
      return true
    } catch (failure) {
      const message = failure.response?.data?.message
      const feedback = failure.response?.status === 403 && command === 'messages' ? 'The host closed chat.'
        : failure.response?.status === 422 && message ? message : 'Couldn’t save that room action. Try again.'
      if (command === 'tasks' || command === 'timer-settings') toast.error(feedback)
      else setError(feedback)
      return false
    } finally {
      revision.current++
      writing.current = false
      setBusy(false)
    }
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteLink)
      toast.success('Invite link copied.')
    } catch {
      setShowInvite(true)
    }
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
    { label: 'Background & sound', icon: 'image', onSelect: openMedia },
    { label: followRoom ? 'Use my own timer' : 'Follow room timer', icon: 'clock', onSelect: () => {
      if (!followRoom && personal.running) personal.toggle()
      following.current = !followRoom
      setFollowRoom(!followRoom)
    } },
    { label: 'Copy invite link', icon: 'arrow', onSelect: copyInvite },
    ...(host ? [
      { label: 'Room timer settings', icon: 'sliders', onSelect: () => setShowTimerSettings(true) },
      { label: room.voice_open ? 'Close microphones' : 'Open microphones', icon: 'microphone', disabled: busy, onSelect: () => action('settings', { voice_open: !room.voice_open }) },
      { label: room.chat_open ? 'Close messages' : 'Open messages', disabled: busy, onSelect: () => action('settings', { chat_open: !room.chat_open }) },
    ] : []),
    { label: 'Leave room for solo', disabled: busy, onSelect: () => action('leave') },
    ...(host ? [{ label: 'Close room', danger: true, disabled: busy, onSelect: () => action('close') }] : []),
  ]

  const otherList = room?.shared_tasks.find((list) => list.user_id === taskList)
  const showingList = room && (taskList === 'my' || taskList === 'room' || otherList)

  return <><FocusStage title={room?.name ?? 'Study room'} backdrop={backdrop} backdropActive={backdropActive} backdropColor={backdropColor} sound={sound} time={room ? time : null}
    timerAction={timerAction}
    panelLabel={room ? `Members (${room.members.length}/${room.member_limit})` : 'Members'}
    settings={room ? settings : []}
    actions={room ? null : <Link className="focus-room__secondary" to="/focus-room">Back to Focus Room</Link>}
    status={error ? <p role="alert">{error} {!room && invitePattern.test(invite) &&
      <button type="button" onClick={() => { setError(''); setRetry((value) => value + 1) }}>Retry</button>}</p> : null}
    timer={room ? <section className="focus-room__timer" aria-label={followRoom ? 'Shared focus timer' : 'Personal focus timer'}>
        <SproutMascot className="focus-room__sprout" mood={running && phase !== 'focus' ? 'sleep' : 'idle'} />
        <div className="focus-room__phases" aria-label="Timer phase">
          {Object.entries(phases).map(([key, label]) => <button type="button" key={key} aria-pressed={phase === key}
            disabled={!controlsTimer || busy || running} onClick={() => followRoom ? action('phase', key) : personal.selectMode(key)}>{label}</button>)}
        </div>
        {!followRoom && <span className="focus-room__timer-mode">Personal timer</span>}
        <div className="focus-room__time" role="timer" aria-label={phases[phase]}>{time}</div>
        {controlsTimer ? <div className="flex flex-wrap gap-2">
          <button type="button" className="focus-room__primary" disabled={busy}
            onClick={() => followRoom ? action(running ? 'pause' : 'start') : personal.toggle()}>{running ? 'Pause' : 'Start'}</button>
          <button type="button" className="focus-room__secondary" disabled={busy}
            onClick={() => followRoom ? action('reset') : personal.selectMode(phase)}>Reset</button>
        </div> : <p>The host controls this timer.</p>}
        <div className="focus-room__goal">
          <progress max={goal} value={Math.min(completed, goal)} aria-label="Focus sessions completed" />
          <span role="status">{completed} / {goal} sessions</span>
        </div>
      </section> : !error && <p className="focus-room__timer" role="status">Joining room…</p>}
      panel={room && <>
        <div className="flex items-center justify-between gap-2">
          <h2>Members ({room.members.length}/{room.member_limit})</h2>
          <DropdownMenu portal label="Room task lists" trigger={<Icon name="more" size={20} />} menuClassName="w-52" items={[
            { label: 'My task list', onSelect: () => setTaskList('my') },
            { label: 'Shared room list', onSelect: () => setTaskList('room') },
            ...room.shared_tasks.map((list) => ({ label: `${list.name}’s tasks`, onSelect: () => setTaskList(list.user_id) })),
          ]} />
        </div>
        <ul>{room.members.map((member) => <li key={member.id}>{member.name}{member.id === room.host_id ? ' · Host' : ''}</li>)}</ul>
        <button type="button" className="focus-room__secondary" onClick={copyInvite}>Copy invite link</button>
        <RoomCommunication room={room} busy={busy} url={url} action={action} />
      </>} />
    {showTimerSettings && room && host && <TimerSettings room={room} settings={room.settings} busy={busy}
      onClose={() => setShowTimerSettings(false)} onSave={async (input) => { if (await action('timer-settings', input)) setShowTimerSettings(false) }} />}
    {showingList && <RoomTasks key={taskList} title={taskList === 'my' ? 'My tasks' : taskList === 'room' ? 'Shared room tasks' : `${otherList.name}’s tasks`}
      items={taskList === 'my' ? room.my_tasks.items : taskList === 'room' ? room.room_tasks : otherList.items}
      shared={taskList === 'my' ? room.my_tasks.shared : undefined}
      editable={taskList === 'my' || (taskList === 'room' && host)} busy={busy} onClose={() => setTaskList(null)}
      onSave={async (items, shared) => {
        if (await action('tasks', { scope: taskList === 'my' ? 'personal' : 'room', items, shared })) setTaskList(null)
      }} />}
    {showInvite && <Modal title="Room invite link" className="max-w-md" onClose={() => setShowInvite(false)}>
      <input className="mt-4 w-full rounded-lg border border-soft px-3 py-2 text-sm" aria-label="Room invite link"
        value={inviteLink} readOnly onFocus={(event) => event.currentTarget.select()} />
      <button type="button" className="focus-room__secondary mt-3" onClick={() => setShowInvite(false)}>Done</button>
    </Modal>}
  </>
}
