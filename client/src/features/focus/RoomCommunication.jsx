import { useI18n as useUiI18n } from '../locale/useI18n'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import UserAvatar from '../../components/user/UserAvatar'
import SidePanel from '../../components/ui/SidePanel'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/ui/Icon'
import useRoomVoice from './useRoomVoice'
import { createVoiceActivity } from './voiceActivity'

function AudioOutput({ stream, track, register, onBlocked }) {
  const audio = useRef(null)
  useEffect(() => {
    const player = audio.current
    if (track) track.attach(player)
    else player.srcObject = stream
    register(player, true)
    player.play().catch(onBlocked)
    return () => { register(player, false); track?.detach(player); player.srcObject = null }
  }, [stream, track, register, onBlocked])
  return <audio ref={audio} autoPlay hidden />
}

function SpeakingMonitor({ stream, userId, active, meters, onActivity }) {
  useEffect(() => {
    if (!active) { onActivity(userId, false); return }
    return meters.observe(stream, (speaking) => onActivity(userId, speaking))
  }, [stream, userId, active, meters, onActivity])
  return null
}

function Tool({ label, icon, active, speaking, badge, danger, ...props }) {
  return <button type="button" aria-label={label} title={label} className={`room-tools__button${active ? ' is-active' : ''}${speaking ? ' is-speaking' : ''}${danger ? ' is-danger' : ''}`} {...props}>
    <Icon name={icon} size={20} />{badge !== undefined && <span className="room-tools__badge">{badge}</span>}
  </button>
}

export default function RoomCommunication({ room, busy, url, action, media, userId, onCopyInvite, onCameraToggle, cameraBusy, speakerTarget }) {
  const {t:uiT} = useUiI18n()

  const sfu = Boolean(room.media?.enabled || room.camera_policy !== 'disabled')
  const voice = useRoomVoice(url, room.voice_open && !sfu)
  const [panel, setPanel] = useState(null)
  const [removeTarget, setRemoveTarget] = useState(null)
  const canRemoveMembers = !room.is_fixed && room.host_id === userId
  const targetMember = canRemoveMembers && room.members.find((member) => member.id === removeTarget && member.id !== userId)
  const [draft, setDraft] = useState('')
  const [blocked, setBlocked] = useState(false)
  const [activity, setActivity] = useState({})
  const [lastRead, setLastRead] = useState(room.messages.at(-1)?.id)
  const players = useRef(new Set())
  const messageList = useRef(null)
  const meters = useMemo(() => createVoiceActivity(), [])
  const lastMessage = room.messages.at(-1)?.id
  const joined = sfu ? media.connection === 'connected' && media.voiceJoined : voice.joined
  const muted = sfu ? media.muted : voice.muted
  const failure = sfu ? media.error : voice.error
  const reservationConflict = sfu && failure === "Room media is already open in another tab."
  const connecting = sfu && ["connecting", "reconnecting"].includes(media.connection)
  const feedback = reservationConflict ? uiT("An existing or interrupted media connection is reserved. Reconnect here to replace it.") : failure ? uiT(failure) : connecting ? uiT("Connecting camera and voice. Your timer continues.") : !room.voice_open ? uiT("Microphones are disabled by the owner.") : ""
  const status = sfu ? media.connection : voice.status
  const peers = new Map(voice.participants.map((peer) => [peer.user_id, peer]))
  const streams = new Map(media.remote.map((peer) => [peer.identity, peer]))
  const speakingIds = new Set(sfu ? room.members.filter((member) => media.speaking.includes(member.media_identity)).map((member) => member.id) : Object.keys(activity).filter((id) => activity[id]).map(Number))
  if (!joined || muted) speakingIds.delete(userId)
  const speakers = room.members.filter((member) => speakingIds.has(member.id))
  const register = useCallback((player, add) => { if (add) players.current.add(player); else players.current.delete(player) }, [])
  const onBlocked = useCallback(() => setBlocked(true), [])
  const onActivity = useCallback((id, value) => setActivity((current) => Boolean(current[id]) === value ? current : { ...current, [id]: value }), [])

  useEffect(() => () => meters.close(), [meters])
  useEffect(() => {
    const list = messageList.current
    if (list) list.scrollTop = list.scrollHeight
  }, [lastMessage, panel])

  useEffect(() => {
    const list = messageList.current
    if (panel !== 'chat' || !list || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (list.parentElement?.querySelector('input') === document.activeElement) list.scrollTop = list.scrollHeight
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [panel])

  function togglePanel(next) {
    if (panel === 'chat' || next === 'chat') setLastRead(lastMessage)
    setPanel(panel === next ? null : next)
  }
  function closePanel() { if (panel === 'chat') setLastRead(lastMessage); setPanel(null) }

  async function enableAudio() {
    if (!sfu) meters.resume()
    const results = await Promise.allSettled([...players.current].map((player) => player.play()))
    setBlocked(results.some((result) => result.status === 'rejected'))
    if (sfu) media.startAudio()?.catch(() => setBlocked(true))
  }

  function microphone() {
    enableAudio()
    if (!sfu) meters.resume()
    if (!joined) {
      if (sfu) {
        if (media.connection === 'connected') media.joinVoice()
        else media.reconnect()
      } else voice.join()
    } else if (sfu) media.toggleMicrophone()
    else voice.toggleMute()
  }

  function memberMicrophone(member) {
    if (member.id === userId) return joined && !muted
    if (sfu) return streams.get(member.media_identity)?.microphone ?? member.microphone_published
    return Boolean(peers.get(member.id) && !peers.get(member.id).muted)
  }

  const micLabel = !joined ? 'Join voice with microphone muted' : muted ? 'Unmute microphone' : 'Mute microphone'
  const remoteTracks = joined && sfu ? media.remote.flatMap((participant) => participant.audio) : []
  return <div className="room-tools">
    {speakerTarget && createPortal(<div className="room-tools__speakers" aria-live="polite" aria-atomic="true">
      {speakers.map((member) => <span key={member.id} className="room-tools__speaker"><span className="room-tools__speaker-wave" aria-hidden="true"><i/><i/><i/></span><span className="room-tools__speaker-name">{member.id === userId ? uiT("You") : member.name}</span><span className="sr-only">{" " + uiT("speaking")}</span></span>)}
    </div>, speakerTarget)}
    <div className="room-tools__bar" role="group" aria-label={uiT("Study room controls")}>
      <Tool label={uiT("People ({value1}/{value2})", {value1: room.members.length, value2: room.member_limit})} icon="people" badge={room.members.length} active={panel === 'people'} aria-expanded={panel === 'people'} onClick={() => togglePanel('people')} />
      <span className="room-tools__separator" />
      <Tool label={lastMessage && lastMessage !== lastRead && panel !== 'chat' ? uiT("Open chat, new messages") : uiT("Open chat")} icon="chat" badge={lastMessage && lastMessage !== lastRead && panel !== 'chat' ? '•' : undefined} active={panel === 'chat'} aria-expanded={panel === 'chat'} onClick={() => togglePanel('chat')} />
      <Tool label={blocked ? uiT("{value1}; enable room audio", {value1: micLabel}) : micLabel} icon={joined && !muted ? 'microphone' : 'microphone-off'} active={joined && !muted} speaking={speakingIds.has(userId)} aria-pressed={joined && !muted} disabled={!room.voice_open || voice.connecting || (sfu && (media.working || ['connecting', 'reconnecting'].includes(media.connection)))} onClick={microphone} />
      {sfu && room.camera_policy !== 'disabled' && <Tool label={media.localVideo ? uiT("Turn camera off") : uiT("Turn camera on")} icon={media.localVideo ? 'camera' : 'camera-off'} active={Boolean(media.localVideo)} aria-pressed={Boolean(media.localVideo)} disabled={cameraBusy || media.connection !== 'connected'} onClick={onCameraToggle} />}
    {feedback && <details className="room-tools__notice">
      <summary className="room-tools__button room-tools__notice-trigger" title={feedback} aria-label={uiT("Media connection status")}><Icon name={connecting ? "repeat" : "info"} size={19}/></summary>
      <span className="sr-only" role={failure ? "alert" : "status"}>{feedback}</span>
      <div className="room-tools__feedback"><p>{feedback}</p>{failure && sfu && room.media?.enabled && media.connection === 'disconnected' && <button type="button" className="room-tools__retry" onClick={() => media.reconnect(reservationConflict)}><Icon name="repeat" size={15} />{" " + uiT(reservationConflict ? "Reconnect here" : "Retry connection")}</button>}</div>
    </details>}
    </div>
    {joined && <span className="sr-only" role="status">{status}{uiT(". Microphone") + " "}{muted ? uiT("muted") : uiT("on")}.</span>}
    {panel === 'people' && <SidePanel title={uiT("People ({value1}/{value2})", {value1: room.members.length, value2: room.member_limit})} onClose={closePanel}>
      <button type="button" className="focus-room__secondary mt-4 inline-flex items-center gap-2" onClick={onCopyInvite}><Icon name="link" size={18} />{uiT("Share invite link")}</button>
      <ul className="room-people" aria-label={uiT("Room participants")}>{room.members.map((member) => <li key={member.id} className={speakingIds.has(member.id) ? 'is-speaking' : ''}>
        <UserAvatar user={member} className="room-people__avatar"/>
        <span className="room-people__name">{member.name}{member.id === userId && <small>{" " + uiT("You")}</small>}{member.id === room.host_id && <small>{" " + uiT("· Host")}</small>}</span>
        <span className="room-people__mic" aria-label={speakingIds.has(member.id) ? uiT("Speaking") : memberMicrophone(member) ? uiT("Microphone on") : uiT("Microphone muted")}><Icon name={memberMicrophone(member) ? 'microphone' : 'microphone-off'} size={18} /></span>
        {canRemoveMembers && member.id !== userId && <button type="button" className="room-people__remove" disabled={busy} onClick={() => setRemoveTarget(member.id)} aria-label={uiT("Remove {value1}", {value1: member.name})} title={uiT("Remove member")}><Icon name="trash" size={17}/></button>}
      </li>)}</ul>
    </SidePanel>}
    {panel === 'people' && targetMember && <Modal title={uiT("Remove member?")} mascot={null} className="max-w-sm" onClose={() => { if (!busy) setRemoveTarget(null) }}>
      <p className="mt-3 text-sm text-muted">{uiT("Remove {value1} from this room? They will be disconnected and cannot rejoin this room.", {value1: targetMember.name})}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="focus-room__secondary" disabled={busy} onClick={() => setRemoveTarget(null)}>{uiT("Cancel")}</button>
        <button type="button" className="room-people__confirm-remove" disabled={busy} onClick={async () => { if (await action('remove-member', { userId: targetMember.id })) setRemoveTarget(null) }}>{uiT("Remove member")}</button>
      </div>
    </Modal>}
    {panel === 'chat' && <SidePanel title={uiT("Room chat")} onClose={closePanel} className="room-chat-drawer" contentClassName="room-chat-drawer__content" keyboardAware>
      <div className="room-chat">
        <div ref={messageList} className="room-chat__messages" role="log" aria-label={uiT("Room messages")} tabIndex={0}>
          {!room.messages.length && <p className="text-sm text-muted">{uiT("No messages yet.")}</p>}
          {room.messages.map((message) => <div className="room-chat__message" key={message.id}><strong>{message.name}</strong><p>{message.text}</p></div>)}
        </div>
        {room.chat_open ? <form className="room-chat__form" onSubmit={async (event) => {
          event.preventDefault()
          if (!draft.trim() || busy) return
          const text = draft.trim()
          if (await action('messages', { text })) setDraft((current) => current.trim() === text ? '' : current)
        }}><input aria-label={uiT("Room message")} placeholder={uiT("Write a message")} value={draft} maxLength={500} onChange={(event) => setDraft(event.target.value)} /><button type="submit" className="focus-room__primary" disabled={!draft.trim() || busy}>{uiT("Send")}</button></form> : <p className="text-sm text-muted">{uiT("The owner closed chat.")}</p>}
      </div>
    </SidePanel>}
    {!sfu && voice.joined && <SpeakingMonitor stream={voice.stream} userId={userId} active={!voice.muted} meters={meters} onActivity={onActivity} />}
    {!sfu && voice.joined && Object.entries(voice.audio).map(([token, stream]) => {
      const participant = voice.participants.find((peer) => peer.token === token)
      return <div key={token} hidden><AudioOutput stream={stream} register={register} onBlocked={onBlocked} />{participant && <SpeakingMonitor stream={stream} userId={participant.user_id} active={!participant.muted} meters={meters} onActivity={onActivity} />}</div>
    })}
    {remoteTracks.map((track) => <AudioOutput key={track.sid} track={track} register={register} onBlocked={onBlocked} />)}
  </div>
}
