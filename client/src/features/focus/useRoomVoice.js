import { useEffect, useRef, useState } from 'react'
import api from '../../api'

function iceServers() {
  try {
    const configured = JSON.parse(import.meta.env.VITE_FOCUS_ICE_SERVERS ?? 'null')
    if (Array.isArray(configured)) return configured
  } catch { /* Use the default discovery server if configuration is invalid. */ }
  return [{ urls: 'stun:stun.cloudflare.com:3478' }]
}

export default function useRoomVoice(url, available) {
  const [stream, setStream] = useState(null)
  const [muted, setMuted] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState('')
  const [audio, setAudio] = useState({})
  const currentStream = useRef(null)
  const generation = useRef(0)

  function leave() {
    generation.current++
    currentStream.current?.getTracks().forEach((track) => track.stop())
    currentStream.current = null
    setStream(null)
    setConnecting(false)
    setAudio({})
  }

  async function join() {
    setError('')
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
      setMuted(false)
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

    function send(to, payload) {
      return api.post(`${url}/signals`, { token, to, payload: JSON.stringify(payload) }, { signal: controller.signal, timeout: 6000 })
    }

    function connect(peerToken) {
      if (peers.has(peerToken)) return peers.get(peerToken)
      const connection = new RTCPeerConnection({ iceServers: iceServers() })
      const peer = { connection, pendingIce: [] }
      peers.set(peerToken, peer)
      stream.getTracks().forEach((track) => connection.addTrack(track, stream))
      connection.onicecandidate = ({ candidate }) => {
        if (candidate && !controller.signal.aborted) send(peerToken, { candidate: candidate.toJSON() }).catch(() => {})
      }
      connection.ontrack = ({ streams, track }) => {
        const remote = streams[0] ?? new MediaStream([track])
        setAudio((current) => ({ ...current, [peerToken]: remote }))
      }
      connection.onconnectionstatechange = () => {
        if (connection.connectionState === 'failed') setError('A voice connection failed. Rejoin voice to retry.')
      }
      return peer
    }

    async function handleSignal({ sender, payload }) {
      const { connection, pendingIce } = connect(sender)
      if (payload.description) {
        await connection.setRemoteDescription(payload.description)
        for (const candidate of pendingIce.splice(0)) await connection.addIceCandidate(candidate)
        if (payload.description.type === 'offer') {
          await connection.setLocalDescription(await connection.createAnswer())
          await send(sender, { description: connection.localDescription.toJSON() })
        }
      } else if (payload.candidate) {
        if (connection.remoteDescription) await connection.addIceCandidate(payload.candidate)
        else pendingIce.push(payload.candidate)
      }
    }

    async function poll() {
      try {
        const { data } = await api.post(`${url}/voice`, {
          token, after, muted: !stream.getAudioTracks().some((track) => track.enabled),
        }, { signal: controller.signal, timeout: 6000 })
        if (controller.signal.aborted) return
        const active = new Set(data.peers.map((peer) => peer.token).filter((peerToken) => peerToken !== token))
        for (const [peerToken, peer] of peers) {
          if (active.has(peerToken)) continue
          peer.connection.close()
          peers.delete(peerToken)
          setAudio(({ [peerToken]: _removed, ...other }) => other)
        }
        for (const peerToken of active) {
          if (token >= peerToken || peers.has(peerToken)) continue
          const { connection } = connect(peerToken)
          await connection.setLocalDescription(await connection.createOffer())
          await send(peerToken, { description: connection.localDescription.toJSON() })
        }
        for (const signal of data.signals) {
          after = signal.id
          if (active.has(signal.sender)) {
            try { await handleSignal(signal) } catch {
              if (!controller.signal.aborted) setError('A voice connection failed. Rejoin voice to retry.')
            }
          }
        }
      } catch (failure) {
        if (controller.signal.aborted) return
        if ([403, 404, 409].includes(failure.response?.status)) {
          setError(failure.response?.data?.message || 'Voice is unavailable.')
          leave()
          return
        }
        setError('Voice connection interrupted.')
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(poll, 1100)
      }
    }

    poll()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      for (const { connection } of peers.values()) connection.close()
      api.post(`${url}/voice`, { token, after, muted: true, leave: true }, { timeout: 3000 }).catch(() => {})
    }
  }, [available, stream, url])

  return { joined: Boolean(stream && available), connecting, muted, audio, error, join, leave, toggleMute }
}
