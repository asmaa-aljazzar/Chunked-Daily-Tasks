// Keep signaling delivery separate from the room heartbeat. An offer must not
// disappear after a transient HTTP failure, nor hold up presence polling.
export function createSignalQueue(send, { onError = () => {}, onRecovered = () => {}, schedule = setTimeout, cancel = clearTimeout } = {}) {
  const jobs = []
  let timer, sending = false, closed = false, failures = 0
  function arm(delay) { timer = schedule(() => { timer = null; flush() }, delay) }

  async function flush() {
    if (closed || sending || !jobs.length) return
    sending = true
    const job = jobs[0]
    let failed = false, retryAfter = 0
    try {
      await send(job)
      if (closed) return
      jobs.shift(); failures = 0; onRecovered()
    } catch (error) {
      if (closed) return
      failed = true; failures++
      retryAfter = Math.min(60, Math.max(0, Number.parseInt(error.response?.headers?.['retry-after'], 10) || 0))
      onError(error)
    } finally {
      sending = false
      if (!closed && jobs.length) {
        arm(failed ? Math.max(retryAfter * 1000, Math.min(10000, 500 * 2 ** Math.min(failures - 1, 4))) : 0)
      }
    }
  }

  return {
    push(payload) {
      if (closed) return
      // Coalesce candidate bursts after the description, reducing HTTP traffic.
      const last = jobs.at(-1)
      if (payload.candidate && last?.candidates && !(sending && jobs.length === 1) && last.candidates.length < 16) last.candidates.push(payload.candidate)
      else jobs.push(payload.candidate ? { candidates: [payload.candidate] } : payload)
      if (!sending && !timer) arm(20)
    },
    close() { closed = true; cancel(timer); timer = null; jobs.length = 0 },
  }
}

export async function applyVoiceSignal(peer, payload, publishDescription) {
  const connection = peer.connection
  if (connection.signalingState === 'closed') return
  if (payload.description) {
    const description = payload.description
    // A retried HTTP response can redeliver an already applied answer.
    if (description.type === 'answer' && connection.signalingState !== 'have-local-offer') return
    if (description.type === 'offer' && connection.remoteDescription?.sdp === description.sdp && connection.localDescription?.type === 'answer') {
      peer.outbox.push({ description: connection.localDescription.toJSON() })
      return
    }
    await connection.setRemoteDescription(description)
    for (const candidate of peer.pendingIce.splice(0)) await addCandidate(connection, candidate)
    if (description.type === 'offer') await publishDescription(peer, await connection.createAnswer())
  } else {
    const candidates = payload.candidates ?? (payload.candidate ? [payload.candidate] : [])
    for (const candidate of candidates) {
      if (connection.remoteDescription) await addCandidate(connection, candidate)
      else if (peer.pendingIce.length < 128) peer.pendingIce.push(candidate)
    }
  }
}

async function addCandidate(connection, candidate) {
  // Old in-flight ICE candidates can arrive after an ICE restart. Their ufrag
  // belongs to the previous description, so do not apply it to the new one.
  if (candidate.usernameFragment && !connection.remoteDescription.sdp.includes(`a=ice-ufrag:${candidate.usernameFragment}`)) return
  try { await connection.addIceCandidate(candidate) }
  catch (error) {
    // One unusable network candidate must not prevent answering the whole call.
    if (error.name !== 'OperationError') throw error
  }
}
