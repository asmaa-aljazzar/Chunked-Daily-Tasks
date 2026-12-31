import { useI18n as useUiI18n } from '../locale/useI18n'
import { useEffect, useRef, useState } from 'react'
import Icon from '../../components/ui/Icon'

export default function ReflectionDictation({ disabled, onTranscript, onRecordingChange }) {
  const {t:uiT} = useUiI18n()

  const recognition = useRef(null)
  const [recording, setRecording] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [error, setError] = useState('')
  const SpeechRecognition = window.SpeechRecognition ?? window.webkitSpeechRecognition

  useEffect(() => () => {
    const session = recognition.current
    if (!session) return
    recognition.current = null
    session.abort()
  }, [])

  function toggle() {
    const active = recognition.current
    if (active) {
      setStopping(true)
      active.stop()
      return
    }
    if (!SpeechRecognition) return
    const session = new SpeechRecognition()
    session.lang = navigator.language
    session.continuous = true
    session.interimResults = false
    recognition.current = session
    setError('')

    function finish() {
      if (recognition.current !== session) return
      recognition.current = null
      setRecording(false)
      setStopping(false)
      onRecordingChange(false)
    }

    session.onresult = (event) => {
      if (recognition.current !== session) return
      const text = Array.from(event.results).slice(event.resultIndex)
        .filter((result) => result.isFinal)
        .map((result) => result[0].transcript.trim())
        .filter(Boolean).join(' ')
      if (text) onTranscript(text)
    }
    session.onerror = (event) => {
      if (recognition.current !== session) return
      setError(event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'Allow microphone access to dictate.'
        : event.error === 'no-speech' ? 'No speech detected. Try again.'
          : 'Dictation stopped. You can keep typing or try again.')
      finish()
    }
    session.onend = finish
    try {
      session.start()
      setRecording(true)
      onRecordingChange(true)
    } catch {
      setError('Could not start dictation. You can still type your reflection.')
      finish()
    }
  }

  const label = !SpeechRecognition ? 'Dictation is unavailable in this browser' : recording ? 'Stop dictation' : 'Dictate reflection'
  return <div className="flex flex-wrap items-center justify-end gap-2">
    {(recording || error) && <span role={error ? 'alert' : 'status'} className={`max-w-48 text-xs ${error ? 'text-[var(--theme-danger)]' : 'text-muted'}`}>
      {error || (stopping ? uiT("Finishing…") : uiT("Listening…"))}
    </span>}
    <button type="button" onClick={toggle} disabled={!SpeechRecognition || stopping || (disabled && !recording)} aria-label={label}
      aria-pressed={recording} title={recording || !SpeechRecognition ? label : uiT("Dictate using your browser’s speech service")}
      className="grid size-9 shrink-0 place-items-center rounded-lg border border-soft text-[var(--theme-ink)] hover:bg-[var(--theme-tint)] aria-pressed:bg-[var(--theme-tint-strong)] disabled:opacity-40">
      <Icon name={recording ? 'stop' : 'microphone'} size={16} />
    </button>
  </div>
}
