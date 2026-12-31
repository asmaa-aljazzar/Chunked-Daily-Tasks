// Analyse existing live tracks only. Nothing is recorded, stored, or uploaded.
export function createVoiceActivity({ AudioContextCtor, now = Date.now, schedule = setInterval, cancel = clearInterval } = {}) {
  let context
  const observers = new Set()
  function getContext() {
    const Audio = AudioContextCtor || window.AudioContext || window.webkitAudioContext
    if (!Audio) return null
    if (!context || context.state === 'closed') context = new Audio()
    return context
  }
  return {
    resume() {
      try { getContext()?.resume().catch(() => {}) } catch { /* Audio-level indicators are optional on unsupported devices. */ }
    },
    observe(stream, onSpeaking) {
      let source, analyser, interval, stopped = false, speaking = false, lastLoud = 0
      function stop() {
        if (stopped) return
        stopped = true; cancel(interval); source?.disconnect(); analyser?.disconnect()
        observers.delete(stop); onSpeaking(false)
      }
      try {
        const audioContext = getContext()
        if (!audioContext || !stream?.getAudioTracks().length) return () => {}
        source = audioContext.createMediaStreamSource(stream)
        analyser = audioContext.createAnalyser(); analyser.fftSize = 512
        source.connect(analyser)
        // Do not connect to destination: that would play the local mic back.
        const samples = new Uint8Array(analyser.fftSize)
        interval = schedule(() => {
          analyser.getByteTimeDomainData(samples)
          const rms = Math.sqrt(samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length)
          if (rms > 0.018 && audioContext.state === 'running') lastLoud = now()
          const next = lastLoud > 0 && now() - lastLoud < 280
          if (next !== speaking) { speaking = next; onSpeaking(next) }
        }, 90)
        observers.add(stop)
      } catch { stop() }
      return stop
    },
    close() { for (const stop of [...observers]) stop(); context?.close().catch(() => {}); context = null },
  }
}
