import { clearModalDraft, modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import api from '../../api'
import SidePanel from '../../components/ui/SidePanel'
import Select from '../../components/ui/Select'
import { fetchCurrentUser } from '../auth/authSlice'
import { useI18n } from '../locale/useI18n'
import { LocationSettingsDialog } from '../day/components/LocationPreferences'

export default function OnboardingPanel({ onClose }) {
  const { t } = useI18n()
  const dispatch = useDispatch()
  const userId = useSelector((state) => state.auth.user?.id)
  const draftKey = modalDraftKey(userId, 'onboarding')
  const [profile, setProfile] = useModalDraft(draftKey, 'profile', null)
  const restoring = useRef(profile !== null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [location, setLocation] = useState(false)
  useEffect(() => { if (restoring.current) return; const request = new AbortController(); api.get('/api/user/onboarding', { signal: request.signal }).then(({ data }) => setProfile(data)).catch(() => { if (!request.signal.aborted) setError('Could not load your preferences.') }); return () => request.abort() }, [setProfile])
  const set = (key, value) => setProfile((current) => ({ ...current, [key]: value }))
  const answer = (key, value) => setProfile((current) => ({ ...current, answers: { ...current.answers, [key]: value } }))
  async function save(skip = false) {
    if (busy || !profile) return
    setBusy(true); setError('')
    try { await api.patch('/api/user/onboarding', skip ? { skip: true } : { language: profile.language, timezone: profile.timezone, answers: profile.answers, ai_allowed: profile.ai_allowed, complete: true }); await dispatch(fetchCurrentUser({ refresh: true })).unwrap(); clearModalDraft(draftKey); onClose() }
    catch (failure) { setError(failure.response?.data?.message || 'Could not save preferences.') }
    finally { setBusy(false) }
  }
  return <><SidePanel title={t('Personalize your space')} busy={busy} onClose={onClose}>
    {error && <p role="alert" className="text-sm text-[var(--theme-danger)]">{error}</p>}
    {!profile ? <p role="status" className="text-sm text-muted">Loading…</p> : <div className="mt-4 grid gap-4">
      <label className="grid gap-2 text-xs font-semibold">{t('Language')}<Select value={profile.language} onChange={(event) => set('language', event.target.value)}><option value="en">English</option><option value="ar">العربية</option></Select></label>
      <label className="grid gap-2 text-xs font-semibold">{t('Time zone')}<Select value={profile.timezone} onChange={(event) => set('timezone', event.target.value)}>{[...new Set(['Asia/Amman', profile.timezone, ...Intl.supportedValuesOf('timeZone')])].map((zone) => <option key={zone} value={zone}>{zone}</option>)}</Select></label>
      <label className="grid gap-2 text-xs font-semibold">{t('Preferred work time')}<Select value={profile.answers.preferred_work_time || ''} onChange={(event) => answer('preferred_work_time', event.target.value)}>{Object.entries({ '': 'No preference', early_morning: 'Early morning', morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night', varies: 'It varies' }).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</Select></label>
      <label className="grid gap-2 text-xs font-semibold">{t('Preferred day rhythm')}<Select value={profile.answers.day_style || ''} onChange={(event) => answer('day_style', event.target.value)}>{Object.entries({ '': 'No preference', gentle: 'A gentle day', prayer: 'Prayer periods', school: 'School day', university: 'University', work: 'Work blocks', custom: 'Create custom rhythm' }).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</Select></label>
      <label className="grid gap-2 text-xs font-semibold">{t('Default focus minutes')}<input type="number" min="5" max="120" step="1" value={profile.answers.focus_minutes ?? ''} onChange={(event) => answer('focus_minutes', event.target.value === '' ? null : Number(event.target.value))} className="rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm" /></label>
      <label className="grid gap-2 text-xs font-semibold">{t('What would you like help with?')}<textarea rows={2} maxLength={120} value={profile.answers.planning_goal || ''} onChange={(event) => answer('planning_goal', event.target.value)} className="resize-none rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm" /></label>
      <button type="button" className="focus-room__secondary text-start" onClick={() => setLocation(true)}>{t('Local prayer times')} · {t('Edit location')}</button>
      <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={profile.ai_allowed} onChange={(event) => set('ai_allowed', event.target.checked)} /><span>{t('Use my routine answers for AI suggestions')}<span className="mt-1 block text-muted">{t('This does not grant access to reflection text.')}</span></span></label>
      <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} className="focus-room__secondary" onClick={() => save(true)}>{t('Skip for now')}</button><button type="button" disabled={busy} className="focus-room__primary" onClick={() => save()}>{t('Save preferences')}</button></div>
    </div>}
  </SidePanel>{location && <LocationSettingsDialog onSaved={() => setLocation(false)} onClose={() => setLocation(false)} />}</>
}
