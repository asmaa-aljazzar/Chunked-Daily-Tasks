import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector, useStore } from 'react-redux'
import api from '../../api'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import Skeleton from '../../components/ui/Skeleton'
import Icon from '../../components/ui/Icon'
import { updateSavedPreferences } from '../../store/slices/authSlice.js'
import { useI18n } from '../locale/useI18n'
import { LocationSettingsDialog, LocationSummary } from '../day/components/LocationPreferences'
import { useLocationPreferences } from '../day/components/locationContext'
import { rhythmLabel } from '../day/dayLabels'
import { onboardingPatch, preferencePatch, validFocusMinutes } from './preferencesAutosave'
import { hasPremiumFeatureAccess } from '../billing/featureAccess'

const field = 'min-w-0 grid gap-2 text-xs font-semibold'
const input = 'w-full min-w-0 rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm'
const focusError = 'Enter a focus duration between 5 and 120 minutes.'

export default function OnboardingPanel({ onClose }) {
  const { t } = useI18n()
  const dispatch = useDispatch()
  const { profile: localProfile } = useLocationPreferences()
  const store = useStore()
  const userId = useSelector(state => state.auth.user?.id)
  const premium = useSelector(state => hasPremiumFeatureAccess(state.auth.user))
  const [profile, setProfile] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [location, setLocation] = useState(false)
  const [closing, setClosing] = useState(false)
  const [reload, setReload] = useState(0)
  const latest = useRef(null), saved = useRef(null), timer = useRef(null), pending = useRef(null)
  const mounted = useRef(false)
  function showStatus(value, message = '') { if (mounted.current) { setStatus(value); setError(message) } }
  useEffect(() => {
    mounted.current = true
    const request = new AbortController()
    api.get('/api/user/onboarding', { signal: request.signal }).then(({ data }) => {
      if (request.signal.aborted) return
      latest.current = saved.current = { ...data, answers: { ...data.answers } }
      setProfile(latest.current)
      showStatus('saved')
    }).catch(() => { if (!request.signal.aborted) showStatus('error', 'Could not load your preferences.') })
    return () => { mounted.current = false; request.abort(); clearTimeout(timer.current) }
  }, [userId, reload])

  async function persist(complete = false) {
    clearTimeout(timer.current)
    if (!latest.current || !saved.current) return false
    if (pending.current) {
      if (!(await pending.current)) return false
      return persist(complete)
    }
    if (!validFocusMinutes(latest.current.answers.focus_minutes)) {
      showStatus('error', focusError)
      return false
    }
    const patch = onboardingPatch(saved.current, latest.current, complete)
    if (!Object.keys(patch).length) { showStatus('saved'); return true }
    showStatus('saving')
    const write = (async () => {
      try {
        if (store.getState().auth.user?.id !== userId) return false
        const { data } = await api.patch('/api/user/onboarding', patch)
        saved.current = { ...data, answers: { ...data.answers } }
        dispatch(updateSavedPreferences({ userId, preferences: data }))
        if (mounted.current) {
          latest.current = { ...latest.current, completed: data.completed, skipped: data.skipped }
          setProfile(latest.current)
          showStatus(Object.keys(preferencePatch(saved.current, latest.current)).length ? 'pending' : 'saved')
        }
        return true
      } catch (failure) {
        showStatus('error', failure.response?.data?.message || 'Could not save preferences.')
        return false
      }
    })()
    pending.current = write
    const ok = await write
    pending.current = null
    return ok
  }
  function change(next) {
    latest.current = next
    setProfile(next)
    clearTimeout(timer.current)
    if (!validFocusMinutes(next.answers.focus_minutes)) { showStatus('error', focusError); return }
    showStatus('pending')
    timer.current = setTimeout(() => { void persist() }, 450)
  }
  const set = (key, value) => change({ ...latest.current, [key]: value })
  const answer = (key, value) => change({ ...latest.current, answers: { ...latest.current.answers, [key]: value } })
  async function close(complete = false) {
    if (closing) return
    if (!profile) { onClose(); return }
    setClosing(true)
    if (await persist(complete)) onClose()
    else setClosing(false)
  }
  async function skip() {
    if (closing || pending.current || !profile) return
    clearTimeout(timer.current)
    setClosing(true)
    try {
      const { data } = await api.patch('/api/user/onboarding', { skip: true })
      dispatch(updateSavedPreferences({ userId, preferences: data }))
      onClose()
    } catch { showStatus('error', 'Could not save preferences.'); setClosing(false) }
  }
  const statusText = { loading: 'Loading preferences', pending: 'Unsaved changes', saving: 'Saving preferences', saved: 'All changes saved', error: 'Changes not saved' }[status]
  return <>
    <Modal title={t('Personalize your space')} titleClassName="m-0 text-xl font-semibold" className="max-w-2xl" onClose={() => close()}
      footer={<div className="flex flex-wrap items-center justify-between gap-3">
        <span role="status" className="flex items-center gap-1.5 text-xs text-muted"><Icon name={status === 'saved' ? 'check' : 'clock'} size={15}/>{t(statusText)}</span>
        <div className="flex gap-2">
          {profile && !profile.completed && !profile.skipped && status === 'saved' && <button type="button" disabled={closing} onClick={skip} className="focus-room__secondary">{t('Skip for now')}</button>}
          {status === 'error' && profile && validFocusMinutes(profile.answers.focus_minutes) && <button type="button" onClick={() => persist()} className="focus-room__secondary">{t('Retry')}</button>}
          <button type="button" disabled={closing} onClick={() => close(true)} className="focus-room__primary">{t('Done')}</button>
        </div>
      </div>}>
      <p className="mt-2 text-xs text-muted">{t('Changes are saved automatically as you edit.')}</p>
      {error && <p role="alert" className="mt-2 text-sm text-[var(--theme-danger)]">{t(error)}</p>}
      {!profile ? (error ? <button className="focus-room__secondary mt-3" onClick={() => { showStatus('loading'); setReload(v => v+1) }}>{t('Retry')}</button> : <div className="mt-4 grid gap-4 sm:grid-cols-2">{[0,1,2,3,4,5].map(i => <Skeleton key={i} className="h-16"/>)}</div>) :
        <fieldset disabled={closing} className="mt-5 grid min-w-0 gap-x-5 gap-y-4 sm:grid-cols-2">
          <label className={field}>{t('Language')}<Select value={profile.language} onChange={event => set('language', event.target.value)}><option value="en">English</option><option value="ar">العربية</option></Select></label>
          <label className={field}>{t('Time zone')}<Select value={profile.timezone} onChange={event => set('timezone', event.target.value)}>{[...new Set(['Asia/Amman', profile.timezone, ...Intl.supportedValuesOf('timeZone')])].map(zone => <option key={zone} value={zone}>{zone}</option>)}</Select></label>
          <label className={field}>{t('Preferred work time')}<Select value={profile.answers.preferred_work_time || ''} onChange={event => answer('preferred_work_time', event.target.value)}>{Object.entries({ '': 'No preference', early_morning: 'Early morning', morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night', varies: 'It varies' }).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</Select></label>
          <label className={field}><span>{t('Preferred day rhythm')}{profile.active_rhythm && <small className="ms-2 font-normal text-muted">{t('Current rhythm')}: {rhythmLabel(profile.active_rhythm, t)}</small>}</span><Select value={profile.answers.day_style || ''} onChange={event => answer('day_style', event.target.value)}>{Object.entries({ '': 'No preference', gentle: 'A gentle day', prayer: 'Prayer periods', school: 'School day', university: 'University', work: 'Work blocks', custom: premium ? 'Custom rhythms' : 'Create custom rhythms with Premium' }).map(([key, label]) => <option key={key} value={key} disabled={key === 'custom' && !premium}>{t(label)}</option>)}</Select></label>
          <label className={field}>{t('Default focus minutes')}<input type="number" min="5" max="120" step="1" value={profile.answers.focus_minutes ?? ''} aria-invalid={!validFocusMinutes(profile.answers.focus_minutes)} onChange={event => answer('focus_minutes', event.target.value === '' ? null : Number(event.target.value))} className={input}/></label>
          <div className={field}><span>{t('Local prayer times')}</span><button type="button" className="flex min-h-10 items-center justify-between gap-2 rounded-xl border border-soft px-3 text-start text-sm font-medium hover:bg-[var(--theme-tint)]" onClick={() => setLocation(true)}><span className="min-w-0 flex-1">{localProfile?.location ? <LocationSummary location={localProfile.location}/> : t('Set location')}</span><span className="text-[var(--primary)] text-xs shrink-0">{t('Edit')}</span><Icon name="right" size={16}/></button></div>
          <label className={field + ' sm:col-span-2'}>{t('What would you like help with?')}<textarea rows={2} maxLength={120} value={profile.answers.planning_goal || ''} onChange={event => answer('planning_goal', event.target.value)} className={input + ' resize-none'}/></label>
          <label className="flex items-start gap-3 rounded-xl border border-soft bg-[var(--theme-tint)] p-3 text-xs sm:col-span-2"><input type="checkbox" className="mt-0.5 accent-[var(--primary)]" checked={profile.ai_allowed} onChange={event => set('ai_allowed', event.target.checked)}/><span>{t('Use my routine answers for AI suggestions')}<span className="mt-1 block text-muted">{t('This does not grant access to reflection text.')}</span></span></label>
        </fieldset>}
    </Modal>
    {location && <LocationSettingsDialog onSaved={() => setLocation(false)} onClose={() => setLocation(false)}/>}
  </>
}