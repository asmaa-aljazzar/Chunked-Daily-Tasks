import { useI18n } from '../../locale/useI18n'
import { countryLabel } from '../../locale/regionNames'
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useStore } from 'react-redux'
import api from '../../../api'
import Modal from '../../../components/ui/Modal'
import SearchableSelect from '../../../components/ui/SearchableSelect'
import { useBirthday } from '../../birthday/BirthdayProvider'
import { fetchDay, localTimePreferencesChanged } from '../../../store/slices/daySlice.js'
import { LocationContext, useLocationPreferences } from './locationContext'

const endpoint = '/api/user/settings/local-times'
const primary = 'min-h-9 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50'
const secondary = 'min-h-9 rounded-lg border border-soft px-3 text-xs font-medium hover:bg-[var(--theme-tint)] disabled:opacity-50'
const methods = { 23: 'Ministry of Awqaf, Jordan', 3: 'Muslim World League', 2: 'Islamic Society of North America', 4: 'Umm Al-Qura, Makkah', 5: 'Egyptian General Authority of Survey', 1: 'University of Islamic Sciences, Karachi' }

export function LocationSummary({ location }) {
  const { t, language } = useI18n()
  if (!location) return <span>{t('Not set. Add your location to use automatic prayer and daylight times.')}</span>
  return <><span className="block truncate">{t(location.city)}, {countryLabel(location.country, language)}</span><span className="block text-[11px] font-normal text-muted">{t(methods[location.method] ?? ('Method ' + location.method))}</span></>
}

export function LocationPreferencesProvider({ user, children }) {

  const birthday = useBirthday()
  const dispatch = useDispatch()
  const store = useStore()
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  const saving = useRef(false)
  const enabled = user?.role === 'user' && Boolean(user?.email_verified_at)
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    api.get(endpoint, { signal: controller.signal, timeout: 10000 })
      .then(({ data }) => { if (!controller.signal.aborted) { setProfile(data); setError('') } })
      .catch(() => { if (!controller.signal.aborted) setError('Could not load your location settings.') })
    return () => controller.abort()
  }, [enabled, user?.id, user?.timezone, retry])

  async function save(changes) {
    if (saving.current) return false
    saving.current = true
    setBusy(true)
    setError('')
    try {
      const { data } = await api.patch(endpoint, changes, { timeout: 12000 })
      if (store.getState().auth.user?.id !== user.id) return false
      setProfile(data)
      if (changes.local_times) {
        dispatch(localTimePreferencesChanged())
        const date = store.getState().day.loadedDate
        if (date) dispatch(fetchDay(date))
      }
      return true
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not save your location. Please try again.')
      return false
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  const onboarding = enabled && profile?.needs_onboarding && birthday?.profile && !birthday.profile.needs_onboarding && !birthday.profile.show_greeting
  return <LocationContext.Provider value={{ profile, busy, error, save, reload: () => setRetry((value) => value + 1) }}>
    {children}
    {onboarding && <LocationSettingsDialog onboarding onClose={() => save({ finish_onboarding: true })} />}
  </LocationContext.Provider>
}

function LocationForm({ initialLocation, busy, error, onSave, onClose, onboarding }) {
  const { t, language } = useI18n()
  const [country, setCountry] = useState(initialLocation?.country ?? '')
  const [city, setCity] = useState(initialLocation?.city ?? '')
  const [method, setMethod] = useState(String(initialLocation?.method ?? 3))
  const [countries, setCountries] = useState(null)
  const [cities, setCities] = useState(null)
  const [lookupError, setLookupError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const request = new AbortController()
    api.get('/api/day-structures/locations', { signal: request.signal, timeout: 12000 })
      .then(({ data }) => { if (!request.signal.aborted) { setCountries(data.options); setLookupError('') } })
      .catch(() => { if (!request.signal.aborted) setLookupError('Could not load countries.') })
    return () => request.abort()
  }, [retry])
  useEffect(() => {
    if (!country) return
    const request = new AbortController()
    api.get('/api/day-structures/locations', { params: { country }, signal: request.signal, timeout: 12000 })
      .then(({ data }) => { if (!request.signal.aborted) setCities({ country, options: data.options }) })
      .catch(() => { if (!request.signal.aborted) setCities({ country, options: [], error: 'Could not load cities.' }) })
    return () => request.abort()
  }, [country, retry])
  const cityOptions = cities?.country === country ? cities.options : []
  const citiesLoading = Boolean(country && cities?.country !== country)
  return <form className="mt-3 grid gap-3" onSubmit={(event) => {
    event.preventDefault()
    if (!busy && country && city) onSave({ city, country, method: Number(method) })
  }}>
    <SearchableSelect getOptionLabel={(name) => countryLabel(name, language)} label={t("Country")} options={countries ?? []} value={country} disabled={!countries || busy}
      placeholder={t(countries ? 'Search country…' : 'Loading countries…')} onChange={(value) => {
        setCountry(value); setCity(''); setMethod(value === 'Jordan' ? '23' : '3')
      }} />
    <SearchableSelect getOptionLabel={t} key={country} label={t("City")} options={cityOptions} value={city} onChange={setCity}
      disabled={!country || citiesLoading || !cityOptions.length || busy}
      placeholder={t(!country ? 'Choose a country first' : citiesLoading ? 'Loading cities…' : 'Search city…')} />
    <SearchableSelect getOptionLabel={t} label={t("Calculation method")} options={Object.values(methods)} value={methods[method] ?? `Method ${method}`} disabled={busy}
      placeholder={t("Search method…")} onChange={(name) => setMethod(Object.keys(methods).find((key) => methods[key] === name))} />
    <p className="m-0 text-[11px] text-muted">{t("Saved to your account for prayer and daylight rhythms. You can change this in Settings.")}</p>
    {(lookupError || (cities?.country === country && cities.error)) && <p role="alert" className="m-0 text-xs text-[var(--theme-danger)]">
      {t(lookupError || cities.error)} <button type="button" disabled={busy} className="underline" onClick={() => setRetry((value) => value + 1)}>{t("Retry")}</button>
    </p>}
    {error && <p role="alert" className="m-0 text-xs text-[var(--theme-danger)]">{t(error)}</p>}
    <div className="mt-1 flex justify-end gap-2">
      <button type="button" className={secondary} disabled={busy} onClick={onClose}>{t(onboarding ? 'Skip for now' : 'Cancel')}</button>
      <button type="submit" className={primary} disabled={busy || !country || !city}>{t(busy ? 'Saving…' : 'Save location')}</button>
    </div>
  </form>
}

export function LocationSettingsDialog({ onClose, onSaved, onboarding = false, onBack, onCloseAll, dismissOnBackdrop = true, dismissOnEscape = true }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()

  const { profile, busy, error, save } = useLocationPreferences()
  return <Modal dismissOnBackdrop={dismissOnBackdrop} dismissOnEscape={dismissOnEscape} onBack={onBack} onCloseAll={onCloseAll} title={onboarding ? uiT("Set your local times?") : uiT("Location & local times")} className="max-w-sm" titleClassName="m-0 text-xl font-semibold" onClose={() => { if (!busy) onClose() }}>
    <p className="mb-0 mt-3 text-xs text-muted">{t(onboarding ? 'Optional: choose your location once for automatic prayer and daylight times.' : 'Choose the location and calculation method for your automatic times.')}</p>
    <LocationForm initialLocation={profile?.location} busy={busy} error={t(error)} onboarding={onboarding} onClose={onClose}
      onSave={async (location) => { if (await save({ local_times: location })) { if (onSaved) onSaved(location); else if (!onboarding) onClose() } }} />
  </Modal>
}

export function LocationSettingsSection() {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const { profile, busy, error, reload } = useLocationPreferences()
  const [editing, setEditing] = useState(false)
  return <section className="grid gap-3 py-4">
    <h2 className="m-0 text-sm font-semibold">{t("Location & local times")}</h2>
    {profile ? <>
      <p className="m-0 text-xs text-muted">{profile.location
        ? `${profile.location.city}, ${profile.location.country} · ${methods[profile.location.method] ?? `Method ${profile.location.method}`}`
        : uiT("Not set. Add your location to use automatic prayer and daylight times.")}</p>
      <button type="button" className={`${secondary} justify-self-start`} disabled={busy} onClick={() => setEditing(true)}>{t(profile.location ? 'Edit local times' : 'Set location')}</button>
    </> : <p role="status" className="m-0 text-xs text-muted">{error || uiT("Loading location settings…")}{error && <button type="button" className="ms-2 underline" onClick={reload}>{t("Retry")}</button>}</p>}
    {editing && <LocationSettingsDialog onClose={() => setEditing(false)} />}
  </section>
}
