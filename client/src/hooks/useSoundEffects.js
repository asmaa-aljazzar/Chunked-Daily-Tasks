import { useEffect, useRef, useState } from 'react'
import { scheduleIdleWork } from './scheduleIdleWork'

const files = import.meta.glob('../assets/sounds/*.{mp3,ogg,wav}', { eager: true, query: '?url', import: 'default' })
const storageKey = 'chunked:sounds-muted'
const preferencesStorageKey = 'chunked:sound-preferences'
const volumeStorageKey = 'chunked:sound-volume'
const clampVolume = (value) => Math.max(0, Math.min(100, Math.round(value)))
const crowdDuration = 3
const crowdFade = 0.65
const immediateCheckCues = ['habit-paper', 'task-complete', 'habit-gold-great']
const completionCues = {
  'habit-victory': 0.38,
  'habit-paper': 0.12,
  'habit-fans': 0.34,
  'habit-gold-great': 0.48,
  'day-complete': 0.5,
  'task-complete': 0.2,
  'page-turn': 0.14,
  'reflection-pencil': 0.4,
}
const preferenceDefaults = {
  taskCompletion: true,
  habitCelebrations: true,
  goalDayCelebrations: true,
  victoryInstrument: true,
  pageNavigation: true,
  reflectionWriting: true,
}
const cuePreferences = {
  'habit-paper': 'taskCompletion',
  'habit-victory': 'habitCelebrations',
  'habit-fans': 'habitCelebrations',
  'habit-gold-great': 'habitCelebrations',
  'day-complete': 'goalDayCelebrations',
  'task-complete': 'taskCompletion',
  'page-turn': 'pageNavigation',
  'reflection-pencil': 'reflectionWriting',
}

function cueSource(cue) {
  if (cue === 'task-complete') return files['../assets/sounds/success-vibraphone-triad.mp3']
  return files[`../assets/sounds/${cue}.mp3`] ?? files[`../assets/sounds/${cue}.ogg`] ?? files[`../assets/sounds/${cue}.wav`]
}

function readMuted() {
  try {
    return localStorage.getItem(storageKey) === 'true'
  } catch {
    return false
  }
}

function readVolume() {
  try {
    const saved = localStorage.getItem(volumeStorageKey)
    return saved !== null && Number.isFinite(Number(saved)) ? clampVolume(Number(saved)) : 100
  } catch {
    return 100
  }
}

function readSoundPreferences() {
  try {
    const stored = JSON.parse(localStorage.getItem(preferencesStorageKey) ?? '{}')
    return Object.fromEntries(Object.entries(preferenceDefaults).map(([key, fallback]) => [
      key,
      typeof stored?.[key] === 'boolean' ? stored[key] : fallback,
    ]))
  } catch {
    return preferenceDefaults
  }
}

export default function useSoundEffects() {
  const [muted, setMuted] = useState(readMuted)
  const [soundVolume, setVolume] = useState(readVolume)
  const [soundPreferences, setSoundPreferences] = useState(readSoundPreferences)
  const mutedRef = useRef(muted)
  const volumeRef = useRef(soundVolume)
  const soundPreferencesRef = useRef(soundPreferences)
  const playing = useRef(new Map())
  const prepared = useRef(new Map())
  const decodedChecks = useRef(new Map())
  const checkPlayback = useRef(new Map())
  const instrument = useRef(null)
  const output = useRef(null)
  const writingNoise = useRef(null)
  const lastWritingSound = useRef(-Infinity)

  useEffect(() => {
    const clips = new Map()
    prepared.current = clips
    const controller = new AbortController()
    const buffers = decodedChecks.current
    // Prepare the frequently used, small click cues only after the page
    // becomes interactive. Other sounds load on first use.
    const cancelWarmup = scheduleIdleWork(() => {
      if (mutedRef.current || controller.signal.aborted) return
      const canDecode = typeof window.OfflineAudioContext === 'function'
      const decoder = canDecode ? new OfflineAudioContext(1, 1, 44100) : null
      for (const cue of immediateCheckCues) {
        const url = cueSource(cue)
        if (!url) continue
        if (!clips.has(cue)) {
          const audio = new Audio()
          audio.preload = decoder ? 'none' : 'auto'
          audio.src = url
          clips.set(cue, audio)
        }
        if (decoder) fetch(url, { signal: controller.signal })
          .then(response => response.arrayBuffer())
          .then(data => decoder.decodeAudioData(data))
          .then(buffer => { if (!controller.signal.aborted) buffers.set(cue, buffer) })
          .catch(() => {})
      }
    })
    return () => {
      cancelWarmup();controller.abort()
      stopSounds()
      clips.clear()
      buffers.clear()
      // Stop and release the audio context owned by this workspace, including
      // writing and victory nodes not held in the playback maps.
      if (instrument.current) {
        instrument.current.close().catch(() => {})
        instrument.current = null
        output.current = null
        writingNoise.current = null
      }
    }
  }, [])

  function toggleSound() {
    const next = !mutedRef.current
    mutedRef.current = next
    setMuted(next)
    if (next) stopSounds()
    if (output.current) output.current.gain.value = next ? 0 : volumeRef.current / 100
    try {
      localStorage.setItem(storageKey, String(next))
    } catch {
      // The current session can still mute audio without storage.
    }
  }

  function setSoundVolume(value) {
    if (!Number.isFinite(value)) return
    const next = clampVolume(value)
    volumeRef.current = next
    setVolume(next)
    for (const [audio, { level, gain = 1 }] of playing.current) audio.volume = level * gain * next / 100
    if (output.current) output.current.gain.value = mutedRef.current ? 0 : next / 100
    try { localStorage.setItem(volumeStorageKey, String(next)) } catch { /* The current session still uses the slider. */ }
  }

  function getInstrument() {
    if (!instrument.current) {
      const context = new AudioContext()
      const gain = context.createGain()
      gain.gain.value = mutedRef.current ? 0 : volumeRef.current / 100
      gain.connect(context.destination)
      output.current = gain
      instrument.current = context
    }
    return instrument.current
  }

  function setSoundPreference(name, enabled) {
    if (!Object.hasOwn(preferenceDefaults, name)) throw new Error(`Unknown sound preference: ${name}`)
    const next = { ...soundPreferencesRef.current, [name]: enabled === true }
    soundPreferencesRef.current = next
    setSoundPreferences(next)
    try {
      localStorage.setItem(preferencesStorageKey, JSON.stringify(next))
    } catch {
      // Preferences still apply for the current session.
    }
    if (!next[name]) stopSounds(({ category }) => category === name)
  }

  function stopSounds(matches = () => true) {
    for (const [source, info] of checkPlayback.current) {
      if (!matches(info)) continue
      source.stop()
      checkPlayback.current.delete(source)
    }
    for (const [audio, info] of playing.current) {
      if (!matches(info)) continue
      audio.pause()
      playing.current.delete(audio)
    }
  }

  function playCues(cues, group, categoryOverride) {
    if (mutedRef.current) return
    if (categoryOverride && !soundPreferencesRef.current[categoryOverride]) return
    stopSounds((info) => info.group === group)
    let checkContext
    let checkStart
    if (group === 'check' && typeof window.AudioContext === 'function' && cues.some((cue) => decodedChecks.current.has(cue))) {
      try {
        checkContext = getInstrument()
        if (checkContext.state !== 'running') checkContext.resume().catch(() => {})
        checkStart = checkContext.currentTime
      } catch {
        checkContext = undefined
      }
    }
    for (const cue of cues) {
      const category = categoryOverride ?? cuePreferences[cue]
      if (category && !soundPreferencesRef.current[category]) continue
      const source = cueSource(cue)
      if (!source) continue
      let audio = prepared.current.get(cue)
      if (!audio) { audio = new Audio(source); prepared.current.set(cue,audio) }
      const level = completionCues[cue] ?? 0.5
      const buffer = checkContext && decodedChecks.current.get(cue)
      if (buffer) {
        const clip = checkContext.createBufferSource()
        const gain = checkContext.createGain()
        clip.buffer = buffer
        gain.gain.value = level
        clip.connect(gain).connect(output.current)
        checkPlayback.current.set(clip, { group, category })
        clip.onended = () => {
          checkPlayback.current.delete(clip)
          clip.disconnect()
          gain.disconnect()
        }
        clip.start(checkStart)
        continue
      }
      const playback = { group, category, level }
      playing.current.set(audio, playback)
      if (audio.currentTime > 0) audio.currentTime = 0
      audio.volume = level * volumeRef.current / 100
      audio.play().catch(() => {})
      if (cue === 'habit-fans') {
        const fade = () => {
          if (playing.current.get(audio) !== playback || audio.paused || audio.ended) return
          const end = Number.isFinite(audio.duration) ? Math.min(crowdDuration, audio.duration) : crowdDuration
          if (audio.currentTime >= end) {
            audio.pause()
            playing.current.delete(audio)
            return
          }
          playback.gain = Math.min(1, (end - audio.currentTime) / crowdFade)
          audio.volume = level * playback.gain * volumeRef.current / 100
          requestAnimationFrame(fade)
        }
        requestAnimationFrame(fade)
      }
    }
  }

  function playSound(cue) {
    playCues([cue], 'effect')
  }

  function playWriting(font) {
    if (mutedRef.current || !soundPreferencesRef.current.reflectionWriting) return
    const handwriting = font === 'handwriting' || font === 'journal'
    const now = performance.now()
    if (now - lastWritingSound.current < (handwriting ? 220 : 45)) return
    lastWritingSound.current = now
    if (handwriting) {
      playCues(['reflection-pencil'], 'writing')
      return
    }
    if (typeof window.AudioContext !== 'function') return
    try {
      const context = getInstrument()
      if (context.state === 'suspended') context.resume().catch(() => {})
      const typewriter = font === 'mono'
      const duration = typewriter ? .042 : .027
      if (!writingNoise.current) {
        writingNoise.current = context.createBuffer(1, Math.ceil(context.sampleRate * .09), context.sampleRate)
        const values = writingNoise.current.getChannelData(0)
        for (let index = 0; index < values.length; index++) values[index] = Math.random() * 2 - 1
      }
      const start = context.currentTime
      const noise = context.createBufferSource()
      const tone = context.createBiquadFilter()
      const volume = context.createGain()
      noise.buffer = writingNoise.current
      tone.type = 'lowpass'
      tone.frequency.value = typewriter ? 2300 : 3900
      volume.gain.setValueAtTime(.0001, start)
      volume.gain.exponentialRampToValueAtTime(typewriter ? .095 : .045, start + .002)
      volume.gain.exponentialRampToValueAtTime(.0001, start + duration)
      noise.connect(tone).connect(volume).connect(output.current)
      noise.start(start, 0, duration)
      noise.onended = () => { noise.disconnect(); tone.disconnect(); volume.disconnect() }
    } catch { /* Writing stays available when the audio device is unavailable. */ }
  }

  function playCheckSound(category = 'taskCompletion', extraCue) {
    const cues = extraCue === 'habit-gold-great' ? ['habit-paper', extraCue] : ['habit-paper', 'task-complete']
    if (extraCue && extraCue !== 'habit-gold-great') cues.push(extraCue)
    playCues(cues, 'check', category)
  }

  function playVictory() {
    if (mutedRef.current || !soundPreferencesRef.current.victoryInstrument || typeof window.AudioContext !== 'function') return
    const context = getInstrument()
    const master = context.createGain()
    master.gain.value = 0.16
    master.connect(output.current)
    const start = context.currentTime + 0.02
    const notes = [523.25, 659.25, 783.99, 1046.5]

    notes.forEach((frequency, index) => {
      const at = start + index * 0.11
      const oscillator = context.createOscillator()
      const filter = context.createBiquadFilter()
      const envelope = context.createGain()
      oscillator.type = 'sawtooth'
      oscillator.frequency.value = frequency
      filter.type = 'lowpass'
      filter.frequency.value = 1450
      envelope.gain.setValueAtTime(0, at)
      envelope.gain.linearRampToValueAtTime(0.42, at + 0.025)
      envelope.gain.exponentialRampToValueAtTime(0.001, at + 0.34)
      oscillator.connect(filter)
      filter.connect(envelope)
      envelope.connect(master)
      oscillator.start(at)
      oscillator.stop(at + 0.36)
    })

    context.resume().catch(() => {})
    window.setTimeout(() => master.disconnect(), 900)
  }

  return { muted, toggleSound, soundVolume, setSoundVolume, soundPreferences, setSoundPreference, playSound, playWriting, playCheckSound, playVictory }
}
