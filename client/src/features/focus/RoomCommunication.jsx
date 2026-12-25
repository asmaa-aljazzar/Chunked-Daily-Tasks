import { useEffect, useRef, useState } from 'react'
import useRoomVoice from './useRoomVoice'

function RemoteAudio({ stream }) {
  const audio = useRef(null)
  const [needsPlay, setNeedsPlay] = useState(false)
  useEffect(() => {
    const player = audio.current
    if (!player) return
    player.srcObject = stream
    player.play().catch(() => { if (player.srcObject === stream) setNeedsPlay(true) })
    return () => { player.srcObject = null }
  }, [stream])
  return <audio ref={audio} autoPlay controls={needsPlay} aria-label="Room participant audio" className="max-w-full" />
}

export default function RoomCommunication({ room, busy, url, action }) {
  const [draft, setDraft] = useState('')
  const messageList = useRef(null)
  const voice = useRoomVoice(url, room.voice_open)
  const lastMessage = room.messages.at(-1)?.id

  useEffect(() => {
    const list = messageList.current
    if (list) list.scrollTop = list.scrollHeight
  }, [lastMessage])

  return <>
    <div className="focus-room__voice">
      <h3>Voice</h3>
      {!room.voice_open ? <p>The host closed microphones.</p> : voice.joined ? <div className="flex flex-wrap gap-2">
        <button type="button" className="focus-room__secondary" onClick={voice.toggleMute}>{voice.muted ? 'Unmute mic' : 'Mute mic'}</button>
        <button type="button" className="focus-room__secondary" onClick={voice.leave}>Leave voice</button>
      </div> : <button type="button" disabled={voice.connecting} className="focus-room__secondary"
        onClick={voice.join}>{voice.connecting ? 'Connecting…' : 'Join voice'}</button>}
      {voice.error && room.voice_open && <p role="alert">{voice.error}</p>}
      {voice.joined && Object.entries(voice.audio).map(([key, stream]) => <RemoteAudio key={key} stream={stream} />)}
    </div>
    <div className="focus-room__chat">
      <h3>Chat</h3>
      <div ref={messageList} className="focus-room__messages" role="log" aria-label="Room messages" tabIndex={0}>
        {room.messages.length === 0 && <p>No messages yet.</p>}
        {room.messages.map((message) => <p key={message.id}><strong>{message.name}</strong> {message.text}</p>)}
      </div>
      {room.chat_open ? <form className="grid gap-2" onSubmit={async (event) => {
        event.preventDefault()
        if (!draft.trim() || busy) return
        const text = draft.trim()
        if (await action('messages', { text })) setDraft((current) => current.trim() === text ? '' : current)
      }}>
        <input className="min-w-0 rounded-lg border border-soft bg-[var(--theme-surface)] p-2 text-sm" aria-label="Room message"
          placeholder="Write a message" value={draft} maxLength={500} onChange={(event) => setDraft(event.target.value)} />
        <button className="focus-room__secondary justify-self-end" disabled={!draft.trim() || busy}>Send</button>
      </form> : <p>The host closed chat.</p>}
    </div>
  </>
}
