import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../../../api'
import { deviceChoice, deviceError, mediaConnectionError, loadStudyMedia } from './studyMedia'
import { wantsSubscription } from './participantPage'

export default function useStudyMedia(url, epoch, enabled) {
  const engine = useRef(null)
  const visible = useRef(new Set())
  const release = useRef(Promise.resolve())
  const [retry, setRetry] = useState(0)
  const takeoverNext = useRef(false)
  const [connection, setConnection] = useState('disconnected')
  const [error, setError] = useState('')
  const [remote, setRemote] = useState([])
  const [localVideo, setLocalVideo] = useState(null)
  const [muted, setMuted] = useState(true)
  const [working, setWorking] = useState(false)
  const [activeEpoch, setActiveEpoch] = useState(null)
  const [speaking, setSpeaking] = useState([])
  const [voiceJoined, setVoiceJoined] = useState(true)
  const listening = useRef(true)
  const busy = useRef(false)
  const [sessionId] = useState(() => crypto.randomUUID())

  const refresh = useCallback(() => {
    const room = engine.current
    if (!room) return
    setRemote([...room.remoteParticipants.values()].map((participant) => ({
      identity: participant.identity,
      video: [...participant.videoTrackPublications.values()].find((item) => item.source === 'camera' && !item.isMuted)?.track || null,
      audio: [...participant.audioTrackPublications.values()].filter((item) => item.source === 'microphone' && !item.isMuted).map((item) => item.track).filter(Boolean),
      camera: [...participant.videoTrackPublications.values()].some((item) => item.source === 'camera' && !item.isMuted),
      microphone: [...participant.audioTrackPublications.values()].some((item) => item.source === 'microphone' && !item.isMuted),
    })))
  }, [])

  const subscriptions = useCallback(() => {
    for (const participant of engine.current?.remoteParticipants.values() || []) {
      for (const publication of participant.trackPublications.values()) {
        const subscribe = wantsSubscription(publication.source, participant.identity, visible.current) && (publication.source !== 'microphone' || listening.current)
        if (publication.isDesired !== subscribe) publication.setSubscribed(subscribe)
      }
    }
  }, [])

  const subscribeVisible = useCallback((identities) => {
    visible.current = new Set(identities)
    subscriptions()
  }, [subscriptions])

  useEffect(() => {
    if (!enabled || !epoch) return
    let live = true
    let room
    let reservation
    const previousRelease = release.current
    const takeover = takeoverNext.current
    takeoverNext.current = false
    async function connect() {
      setActiveEpoch(epoch); setConnection('connecting'); setError(''); setMuted(true); setLocalVideo(null); setRemote([]); setSpeaking([])
      try {
        const sdk = await loadStudyMedia()
        await previousRelease
        if (!live) return
        // Let an in-flight reservation settle before releasing it. This avoids a stale
        // Strict Mode cleanup removing the replacement connection's reservation.
        reservation = api.post(`${url}/media/token`, { session: sessionId, epoch, takeover }, { timeout: 12000 })
        const { data } = await reservation
        if (!live) return
        room = new sdk.Room({ adaptiveStream: true, dynacast: true, videoCaptureDefaults: { resolution: { width: 640, height: 360, frameRate: 20 } } })
        engine.current = room
        const update = () => { if (live) { subscriptions(); refresh() } }
        for (const key of ['ParticipantConnected', 'ParticipantDisconnected', 'TrackPublished', 'TrackUnpublished', 'TrackSubscribed', 'TrackUnsubscribed', 'TrackMuted', 'TrackUnmuted', 'ParticipantPermissionsChanged', 'Reconnected']) {
          if (sdk.RoomEvent[key]) room.on(sdk.RoomEvent[key], update)
        }
        room.on(sdk.RoomEvent.ConnectionStateChanged, (state) => { if (live) setConnection(state) })
        room.on(sdk.RoomEvent.MediaDevicesError, (failure) => { if (live) setError(deviceError(failure)) })
        room.on(sdk.RoomEvent.ActiveSpeakersChanged, (participants) => { if (live) setSpeaking(participants.map((participant) => participant.identity)) })
        room.on(sdk.RoomEvent.Disconnected, () => {
          if (live) { setConnection('disconnected'); setLocalVideo(null); setMuted(true); setRemote([]); setError('Media disconnected. Reconnect when ready; your camera will stay off until you preview it again.') }
        })
        await room.connect(data.url, data.token, { autoSubscribe: false })
        if (!live) { await room.disconnect(); return }
        setConnection('connected'); setError(''); subscriptions(); refresh()
      } catch (failure) {
        room?.disconnect()
        if (engine.current === room) engine.current = null
        if (live) { setConnection('disconnected'); setError(mediaConnectionError(failure)) }
      }
    }
    connect()
    return () => {
      live = false
      if (engine.current === room) engine.current = null
      room?.localParticipant.trackPublications.forEach((publication) => publication.track?.stop())
      const disconnected = room?.disconnect().catch(() => {})
      release.current = Promise.resolve(reservation).catch(() => {}).then(async () => {
        await disconnected
        if (reservation) await api.post(`${url}/media/leave`, { session: sessionId, epoch }, { timeout: 8000 }).catch(() => {})
      }).catch(() => {})
    }
  }, [url, epoch, enabled, retry, refresh, subscriptions, sessionId])

  const publishCamera = useCallback(async (track) => {
    const room = engine.current
    if (!room || room.state !== 'connected') { track.stop(); setError('Connect media before enabling your camera.'); return }
    try {
      const existing = [...room.localParticipant.videoTrackPublications.values()]
      if (existing.some((publication) => publication.track === track)) return
      for (const publication of existing) if (publication.track) await room.localParticipant.unpublishTrack(publication.track, true)
      await room.localParticipant.publishTrack(track, { source: 'camera', simulcast: true, videoEncoding: { maxBitrate: 600000, maxFramerate: 20 } })
      if (engine.current !== room) { track.stop(); return }
      setLocalVideo(track); setError('')
      track.mediaStreamTrack.addEventListener('ended', () => { if (engine.current === room) { setLocalVideo(null); setError('The camera was disconnected. Preview a device to enable it again.') } }, { once: true })
    } catch (failure) { track.stop(); setLocalVideo(null); setError(deviceError(failure)) }
  }, [])

  async function stopCamera() {
    const room = engine.current
    if (!room) return
    for (const publication of room.localParticipant.videoTrackPublications.values()) if (publication.track) await room.localParticipant.unpublishTrack(publication.track, true)
    setLocalVideo(null)
  }

  async function toggleMicrophone() {
    if (busy.current) return
    const room = engine.current
    if (!room || room.state !== 'connected') return
    busy.current = true; setWorking(true); setError('')
    let created
    try {
      const existing = [...room.localParticipant.audioTrackPublications.values()]
      if (existing.length) {
        for (const publication of existing) if (publication.track) await room.localParticipant.unpublishTrack(publication.track, true)
        setMuted(true)
      } else {
        const sdk = await loadStudyMedia()
        created = await sdk.createLocalAudioTrack({ deviceId: deviceChoice.get('microphone') || undefined, echoCancellation: true, noiseSuppression: true, voiceIsolation: false })
        if (engine.current !== room) { created.stop(); return }
        await room.localParticipant.publishTrack(created, { source: 'microphone' })
        if (engine.current !== room) { created.stop(); return }
        setMuted(false)
        created.mediaStreamTrack.addEventListener('ended', () => { if (engine.current === room) setMuted(true) }, { once: true })
      }
    } catch (failure) { created?.stop(); setMuted(true); setError(deviceError(failure)) }
    finally { busy.current = false; setWorking(false) }
  }

  async function muteMicrophone() {
    const room = engine.current
    if (room) for (const publication of room.localParticipant.audioTrackPublications.values()) if (publication.track) await room.localParticipant.unpublishTrack(publication.track, true)
    setMuted(true)
  }

  async function leaveVoice() {
    listening.current = false; setVoiceJoined(false); subscriptions()
    await muteMicrophone()
  }

  function joinVoice() {
    listening.current = true; setVoiceJoined(true); subscriptions()
    engine.current?.startAudio().catch(() => {})
  }

  const current = enabled && activeEpoch === epoch
  return { connection: current ? connection : 'disconnected', error: current ? error : epoch && !enabled ? 'Room media is temporarily unavailable. The media server and policy worker must be ready.' : '', remote: current ? remote : [], localVideo: current ? localVideo : null,
    muted: current ? muted : true, working, publishCamera, stopCamera, toggleMicrophone, muteMicrophone, subscribeVisible,
    speaking: current && voiceJoined ? speaking : [], voiceJoined, leaveVoice, joinVoice,
    reconnect: (takeover = false) => { takeoverNext.current = takeover === true; setRetry((value) => value + 1) }, startAudio: () => engine.current?.startAudio() }
}
