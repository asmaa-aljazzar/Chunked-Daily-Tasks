import { useEffect, useRef, useState } from 'react'
import api from '../../api'
import { applyVoiceSignal, createSignalQueue } from './voiceSignaling'

function iceServers() {
  try {
    const configured = JSON.parse(import.meta.env.VITE_FOCUS_ICE_SERVERS ?? 'null')
    if (Array.isArray(configured)) return configured
  } catch { /* Use the default discovery server if configuration is invalid. */ }
  return [{ urls: 'stun:stun.cloudflare.com:3478' }]
}

export default function useRoomVoice(url, available) {
  const [stream, setStream] = useState(null)
  const [muted, setMuted] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState('')
  const [audio, setAudio] = useState({})
  const [networkError, setNetworkError] = useState('')
  const [peerError, setPeerError] = useState('')
  const [status, setStatus] = useState('')
  const [participants, setParticipants] = useState([])
  const currentStream = useRef(null)
  const generation = useRef(0)
  const release = useRef(Promise.resolve())

  function leave() {
    generation.current++
    currentStream.current?.getTracks().forEach((track) => track.stop())
    currentStream.current = null
    setStream(null)
    setConnecting(false)
    setAudio({})
    setMuted(true)
    setStatus('')
    setParticipants([])
    setNetworkError(''); setPeerError('')
  }

  async function join() {
    if (connecting || currentStream.current) return
    setError('')
    setNetworkError(''); setPeerError('')
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection !== 'function') {
      setError('Voice requires a supported browser on HTTPS or localhost.')
      return
    }
    const request = ++generation.current
    setConnecting(true)
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (generation.current !== request) {
        media.getTracks().forEach((track) => track.stop())
        return
      }
      currentStream.current = media
      media.getAudioTracks().forEach((track) => { track.enabled = false })
      setMuted(true)
      setStream(media)
    } catch {
      if (generation.current === request) setError('Microphone access was unavailable.')
    } finally {
      if (generation.current === request) setConnecting(false)
    }
  }

  function toggleMute() {
    const next = !muted
    stream?.getAudioTracks().forEach((track) => { track.enabled = !next })
    setMuted(next)
  }

  useEffect(() => () => {
    generation.current++
    currentStream.current?.getTracks().forEach((track) => track.stop())
  }, [])

  useEffect(() => {
    if (available || (!stream && !connecting)) return
    const clear = window.setTimeout(leave, 0)
    return () => window.clearTimeout(clear)
  }, [available, stream, connecting])

  useEffect(() => {
    if (!stream || !available) return
    const token = crypto.randomUUID()
    const peers = new Map()
    const controller = new AbortController()
    let timer
    let after = 0
    let presenceRequest
    const previousRelease = release.current
    const networkIssues = new Map()

    function networkIssue(key, message = '') {
      if (controller.signal.aborted) return
      if (message) networkIssues.set(key, message)
      else networkIssues.delete(key)
      setNetworkError(networkIssues.values().next().value || '')
    }

    function reportConnections() {
      if (controller.signal.aborted) return
      const connected = [...peers.values()].filter((peer) => peer.connection.connectionState === 'connected').length
      setStatus(peers.size ? `Voice connected to ${connected} of ${peers.size}` : 'Waiting for another person to join voice')
      if (connected === peers.size) setPeerError('')
    }

    function retryMessage(failure, label) {
      const status = failure.response?.status
      return status === 429 ? 'Voice requests were rate limited. Retrying automatically.'
        : status ? `${label} (HTTP ${status}). Retrying automatically.` : `${label}. Retrying automatically.`
    }

    function send(to, payload) {
      return api.post(`${url}/signals`, { token, to, payload: JSON.stringify(payload) }, { signal: controller.signal, timeout: 10000 })
    }

    async function publishDescription(peer, description) {
      peer.collecting = true
      try {
        await peer.connection.setLocalDescription(description)
        if (controller.signal.aborted || peer.closed) return
        peer.outbox.push({ description: peer.connection.localDescription.toJSON() })
        for (const candidate of peer.localIce.splice(0)) peer.outbox.push({ candidate })
      } finally { peer.collecting = false }
    }

    function offer(peer, restart = false) {
      peer.attemptedAt = Date.now()
      peer.serial = peer.serial.then(async () => {
        if (controller.signal.aborted || peer.closed) return
        peer.attemptedAt = Date.now()
        if (peer.connection.signalingState === 'have-local-offer') {
          peer.outbox.push({ description: peer.connection.localDescription.toJSON() })
          return
        }
        if (peer.connection.signalingState !== 'stable') return
        await publishDescription(peer, await peer.connection.createOffer({ iceRestart: restart }))
      }).catch(() => { if (!controller.signal.aborted && !peer.closed) setPeerError('Voice negotiation could not finish. Retrying automatically.') })
    }

    function connect(peerToken) {
      if (peers.has(peerToken)) return peers.get(peerToken)
      const connection = new RTCPeerConnection({ iceServers: iceServers() })
      const peer = { connection, pendingIce: [], localIce: [], collecting: false, serial: Promise.resolve(), attemptedAt: 0, restarts: 0, closed: false }
      peer.outbox = createSignalQueue((payload) => send(peerToken, payload), {
        onError: (failure) => { if (!peer.closed) networkIssue(peerToken, retryMessage(failure, 'Voice signaling could not reach the server')) },
        onRecovered: () => { if (!peer.closed) networkIssue(peerToken) },
      })
      peers.set(peerToken, peer)
      stream.getTracks().forEach((track) => connection.addTrack(track, stream))
      connection.onicecandidate = ({ candidate }) => {
        if (!candidate || controller.signal.aborted || peer.closed) return
        const value = candidate.toJSON()
        if (peer.collecting) peer.localIce.push(value)
        else peer.outbox.push({ candidate: value })
      }
      connection.ontrack = ({ streams, track }) => {
        const remote = streams[0] ?? new MediaStream([track])
        if (!controller.signal.aborted && !peer.closed) setAudio((current) => ({ ...current, [peerToken]: remote }))
      }
      connection.onconnectionstatechange = () => {
        if (controller.signal.aborted || peer.closed) return
        reportConnections()
        if (connection.connectionState === 'failed') {
          if (token < peerToken && peer.restarts < 3) { peer.restarts++; offer(peer, true) }
          else if (token > peerToken && peer.restarts < 3) { peer.restarts++; peer.outbox.push({ restart: true }) }
          else setPeerError('Voice could not establish a peer connection after retries. Leave voice and join again. If this persists, a browser or local network rule may be blocking WebRTC.')
        }
      }
      return peer
    }

    function handleSignal({ sender, payload }) {
      const peer = connect(sender)
      if (payload.restart) { if (token < sender && peer.restarts < 3) { peer.restarts++; offer(peer, true) } return }
      peer.serial = peer.serial.then(() => {
        if (!controller.signal.aborted && !peer.closed) return applyVoiceSignal(peer, payload, publishDescription)
      }).catch(() => { if (!controller.signal.aborted && !peer.closed) setPeerError('Voice negotiation was interrupted. The connection will retry.') })
    }

    async function poll() {
      try {
        await previousRelease
        if (controller.signal.aborted) return
        // A pending registration may still finish on the server after cancellation.
        // Cleanup waits for it before releasing the old token and admitting a retry.
        presenceRequest = api.post(`${url}/voice`, {
          token, after, muted: !stream.getAudioTracks().some((track) => track.enabled),
        }, { timeout: 10000 })
        const { data } = await presenceRequest
        if (controller.signal.aborted) return
        setParticipants(data.peers)
        networkIssue('presence')
        const active = new Set(data.peers.map((peer) => peer.token).filter((peerToken) => peerToken !== token))
        for (const [peerToken, peer] of peers) {
          if (active.has(peerToken)) continue
          peer.closed = true; peer.outbox.close(); peer.connection.close()
          peers.delete(peerToken)
          networkIssue(peerToken)
          setAudio(({ [peerToken]: _removed, ...other }) => other)
        }
        for (const peerToken of active) {
          const existing = peers.get(peerToken)
          if (token >= peerToken || existing) continue
          offer(connect(peerToken))
        }
        for (const signal of data.signals) {
          after = signal.id
          if (active.has(signal.sender)) handleSignal(signal)
        }
        for (const [peerToken, peer] of peers) {
          if (token < peerToken && peer.connection.connectionState !== 'connected' && Date.now() - peer.attemptedAt > 12000 && peer.restarts < 3) {
            peer.restarts++; offer(peer, true)
          }
        }
        reportConnections()
      } catch (failure) {
        if (controller.signal.aborted) return
        if ([401, 403, 404, 409, 410].includes(failure.response?.status)) {
          setError(failure.response?.data?.message || 'Voice is unavailable.')
          leave()
          return
        }
        networkIssue('presence', retryMessage(failure, 'Voice presence could not reach the server'))
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(poll, 1500)
      }
    }

    poll()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      for (const peer of peers.values()) { peer.closed = true; peer.outbox.close(); peer.connection.close() }
      release.current = Promise.resolve(presenceRequest).catch(() => {}).then(() => api.post(`${url}/voice`, { token, after, muted: true, leave: true }, { timeout: 10000 })).catch(() => {})
    }
  }, [available, stream, url])

  return { joined: Boolean(stream && available), connecting, muted, audio, stream, participants, status, error: error || networkError || peerError, join, leave, toggleMute }
}
