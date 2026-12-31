import { useEffect, useEffectEvent, useRef } from 'react'

// Short original interface cues, synthesized locally; no recordings or music downloads.
export default function useTimerSounds({ running, phase, cues = true, clockTick = false, muted = false, volume = .4, joinCue = 0 }) {
  const context = useRef(null)
  const previous = useRef({ running, phase })
  const lastJoin = useRef(joinCue)
  const tone = useEffectEvent(async (kind) => {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio || muted || volume<=0) return
    context.current ??= new Audio()
    const audio = context.current
    if (audio.state !== 'running') await audio.resume().catch(() => {})
    if (audio.state !== 'running') return
    const oscillator = audio.createOscillator(), gain = audio.createGain()
    const start = audio.currentTime, length = kind === 'tick' ? .025 : .18
    oscillator.type = kind === 'tick' ? 'triangle' : 'sine'
    oscillator.frequency.setValueAtTime(kind === 'tick' ? 850 : kind === 'start' ? 520 : 760, start)
    oscillator.frequency.exponentialRampToValueAtTime(kind === 'tick' ? 220 : 440, start + length)
    gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(Math.min(.3, volume) * (kind === 'tick' ? .12 : .5), start + .005); gain.gain.exponentialRampToValueAtTime(.0001, start + length)
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(start); oscillator.stop(start + length + .01)
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
  })
  useEffect(() => {
    const before = previous.current
    previous.current = { running, phase }
    if (!cues || muted) return
    if (before.running && before.phase !== phase) tone('end')
    else if (running && !before.running) tone('start')
  }, [running, phase, cues, muted])
  useEffect(() => {
    if (lastJoin.current !== joinCue && joinCue && cues && !muted) tone('join')
    lastJoin.current = joinCue
  }, [joinCue, cues, muted])
  useEffect(() => {
    if (!running || !clockTick || muted) return
    const timer = setInterval(() => tone('tick'), 1000)
    return () => clearInterval(timer)
  }, [running, clockTick, muted])
  useEffect(() => () => { context.current?.close().catch(() => {}) }, [])
}
