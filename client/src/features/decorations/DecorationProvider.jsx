import { createContext, useContext, useEffect, useState } from 'react'
import api from '../../api'
import { useBirthday } from '../birthday/BirthdayProvider'
import { Balloon, Flower2, Ghost, Lamp, Leaf, Snowflake, Sparkles, Star } from 'lucide-react'
import './decorations.css'

const DecorationContext = createContext(null)

export function DecorationProvider({ user, children }) {
  const { profile } = useBirthday()
  const [state, setState] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!user?.email_verified_at) return
    const controller = new AbortController()
    api.get('/api/decorations', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) { setState(data); setError('') }
    }).catch(() => { if (!controller.signal.aborted) setError('Could not load decorations.') })
    return () => controller.abort()
  }, [user?.id, user?.email_verified_at, reload])

  async function request(method, url, data) {
    setBusy(true)
    setError('')
    try {
      const response = await api.request({ method, url, data })
      const next = await api.get('/api/decorations')
      setState(next.data)
      return response.data
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not save decoration. Try again.')
      return null
    } finally { setBusy(false) }
  }

  const birthday = profile?.mode && state?.mode === 'auto'
    ? state?.presets.find((item) => item.season === 'birthday') : null
  const active = birthday || state?.active || null
  const motion = state?.motion || 'subtle'
  return <DecorationContext.Provider value={{ state, active, motion, busy, error,
    refresh: () => setReload((value) => value + 1),
    setPreference: (value) => request('patch', '/api/decorations/preference', value),
    create: (value) => request('post', '/api/decorations', value),
    update: (id, value) => request('put', `/api/decorations/${id}`, value),
    remove: (id) => request('delete', `/api/decorations/${id}`),
  }}>{children}</DecorationContext.Provider>
}

export function useDecoration() { return useContext(DecorationContext) }

const icons = { stars: Star, balloons: Balloon, petals: Flower2, snow: Snowflake, lanterns: Lamp, sparkles: Sparkles, leaves: Leaf, bats: Ghost }
const edgeMarks = [24, 55, 82]

function MotifIcon({ motif, size = 20 }) {
  const Component = icons[motif] || Sparkles
  return <Component size={size} strokeWidth={1.5} />
}

export function DecorationAmbient({ decoration, motion = 'subtle', preview = false }) {
  if (!decoration) return null
  return <div className={`decoration-ambient ${preview ? 'decoration-ambient--preview' : ''}`} data-motion={motion}
    data-motif={decoration.motif} aria-hidden="true" style={{ '--decor-primary': decoration.primary_color, '--decor-secondary': decoration.secondary_color }}>
    <span className="decoration-ambient__corner decoration-ambient__corner--left"><MotifIcon motif={decoration.motif} size={22} /></span>
    <span className="decoration-ambient__corner decoration-ambient__corner--right"><MotifIcon motif={decoration.motif} size={22} /></span>
    {edgeMarks.map((y, index) => <span className="decoration-ambient__edge-mark decoration-ambient__edge-mark--left" key={`left-${index}`}
      style={{ '--y': `${y}%`, '--delay': `${index * -2.3}s` }}><MotifIcon motif={decoration.motif} size={index === 1 ? 14 : 11} /></span>)}
    {edgeMarks.map((y, index) => <span className="decoration-ambient__edge-mark decoration-ambient__edge-mark--right" key={`right-${index}`}
      style={{ '--y': `${y + 9}%`, '--delay': `${index * -1.8}s` }}><MotifIcon motif={decoration.motif} size={index === 1 ? 14 : 11} /></span>)}
  </div>
}

export function DecorationFrame({ decoration, children, className = '' }) {
  return <span className={`decoration-frame ${className}`} data-frame={decoration?.frame || undefined} data-motif={decoration?.motif || undefined}
    style={decoration ? { '--decor-primary': decoration.primary_color, '--decor-secondary': decoration.secondary_color } : undefined}>
    {children}
    {decoration && <span className="decoration-frame__ornament" aria-hidden="true"><MotifIcon motif={decoration.motif} size={12} /></span>}
  </span>
}

export function DecorationCameraOrnaments({ decoration }) {
  if (!decoration) return null
  return <span className="study-tile__decor" aria-hidden="true"><span><MotifIcon motif={decoration.motif} size={18} /></span><span><MotifIcon motif={decoration.motif} size={18} /></span></span>
}
