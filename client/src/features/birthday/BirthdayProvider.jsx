import Select from '../../components/ui/Select'
import { useEffect, useRef, useState } from 'react'
import { BirthdayContext, useBirthday } from './birthdayContext'
export { useBirthday }
import api from '../../api'
import Modal from '../../components/ui/Modal'
import SproutMascot from '../../components/user/SproutMascot'
import { useI18n } from '../locale/useI18n'
import { useStore } from 'react-redux'
import { updateSavedAppearance } from '../../store/slices/authSlice.js'
import EventAppearanceChoices, { initialEventChoices, noEventChoices } from '../decorations/EventAppearanceChoices'


const endpoint = '/api/user/birthday'
const primary = 'rounded-lg bg-[var(--primary,#3f6e5d)] px-3 py-2 text-sm font-semibold text-[var(--theme-on-primary,#fff)] disabled:opacity-60'
const secondary = 'rounded-lg border border-soft px-3 py-2 text-sm disabled:opacity-60'
const twoDigits = (number) => String(number).padStart(2, '0')

function BirthdayForm({ birthday, busy, onSave, children }) {
  const {language}=useI18n()
  const monthFormat=new Intl.DateTimeFormat(language==='ar'?'ar-JO-u-ca-gregory':'en',{month:'long',timeZone:'UTC'})
  const months=Array.from({length:12},(_,index)=>monthFormat.format(new Date(Date.UTC(2000,index,1))))
  const {t:uiT} = useI18n()

  const [month, setMonth] = useState(() => birthday?.split('-')[0] ?? '')
  const [day, setDay] = useState(() => birthday?.split('-')[1] ?? '')
  const days = month ? new Date(Date.UTC(2000, Number(month), 0)).getUTCDate() : 31
  return <form className="grid gap-3" onSubmit={(event) => {
    event.preventDefault()
    if (month && day) onSave(`${month}-${day}`)
  }}>
    <div className="flex flex-wrap gap-3">
      <label className="grid gap-1 text-sm">{uiT("Month")}<Select required className={secondary} value={month} onChange={(event) => {
          const next = event.target.value
          if (Number(day) > new Date(Date.UTC(2000, Number(next), 0)).getUTCDate()) setDay('')
          setMonth(next)
        }}>
          <option value="">{uiT("Choose month")}</option>
          {months.map((name, index) => <option key={name} value={twoDigits(index + 1)}>{name}</option>)}
        </Select>
      </label>
      <label className="grid gap-1 text-sm">{uiT("Day")}<Select required className={secondary} value={day} onChange={(event) => setDay(event.target.value)}>
          <option value="">{uiT("Choose day")}</option>
          {Array.from({ length: days }, (_, index) => <option key={index + 1} value={twoDigits(index + 1)}>{index + 1}</option>)}
        </Select>
      </label>
    </div>
    <div className="flex flex-wrap gap-2">
      <button className={primary} disabled={busy || !month || !day}>{uiT("Save birthday")}</button>
      {children}
    </div>
  </form>
}

export function BirthdayProvider({ user, children }) {
  const {t:uiT} = useI18n()

  const store=useStore()
  const [profile, setProfile] = useState(null)
  const [birthdayChoices,setBirthdayChoices]=useState(()=>initialEventChoices(true))
  const [busy, setBusy] = useState(false)
  const [reopen, setReopen] = useState(false)
  const { t } = useI18n()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const saving = useRef(false)
  const enabled = Boolean(user?.email_verified_at)

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    api.get(endpoint, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) { setProfile(data); setError('') }
    }).catch(() => {
      if (!controller.signal.aborted) setError('Couldn’t load birthday preferences.')
    })
    return () => controller.abort()
  }, [enabled, user?.id, user?.timezone, retry])

  useEffect(() => {
    if (!enabled) return
    const refresh = () => setRetry(n => n + 1)
    window.addEventListener('focus', refresh)
    const timer = setInterval(() => { if (!document.hidden) refresh() }, 15 * 60 * 1000)
    return () => { window.removeEventListener('focus', refresh); clearInterval(timer) }
  }, [enabled, user?.id])

  async function save(changes) {
    if (saving.current) return false
    saving.current = true
    setBusy(true)
    setError('')
    try {
      const { data } = await api.patch(endpoint, changes)
      if(store.getState().auth.user?.id!==user?.id)return false
      setProfile(data)
      if(data.appearance&&user?.role==='user')store.dispatch(updateSavedAppearance({userId:user.id,appearance:data.appearance}))
      return true
    } catch (failure) {
      setError(failure.response?.data?.errors?.birthday?.[0] ?? 'Couldn’t save birthday preferences. Try again.')
      return false
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  async function celebrate(mode) {
    if (busy) return
    if (await save({ mode, dismiss_greeting: true, ...(user?.role==='user'?{event_choices:mode?birthdayChoices:noEventChoices()}:{}) })) setReopen(false)
  }
  function dismiss(kind) {
    if (busy) return
    if (kind === 'greeting') return celebrate(false)
    return save({ finish_onboarding: true })
  }

  const greeting = profile?.is_birthday && (reopen || (user?.role==='admin' && profile.show_greeting))
  const onboarding = profile?.needs_onboarding && user?.role === 'user'
  return <BirthdayContext.Provider value={{ profile, busy, save, error, openGreeting: () => {setBirthdayChoices(initialEventChoices(true));setReopen(true)}, reload: () => setRetry((value) => value + 1) }}>
    {children}
    {greeting ? <Modal title={`${t("Happy Birthday")}, ${user.name}!`} translateTitle={false} className="max-w-lg" onClose={() => dismiss('greeting')}
      mascot={user?.role==="admin"?null:<SproutMascot mood="happy" outfit={{hat:"party",seasonal:false}} previewWardrobe />}>
      <div className="mt-4 grid gap-3 text-sm">
        <p>{t("Hope your day brings you something to smile about.")}</p>
        <p>{t("Would you like to celebrate with the birthday look today? Your usual appearance returns tomorrow.")}</p>
        {user?.role==='user'&&<EventAppearanceChoices choices={birthdayChoices} onChange={setBirthdayChoices} disabled={busy}/>}
        {error && <p role="alert" className="text-[var(--theme-danger)]">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button className={primary} type="button" disabled={busy||(user?.role==='user'&&!Object.values(birthdayChoices).some(Boolean))} onClick={() => celebrate(true)}>{t("Celebrate my birthday")}</button>
          <button className={secondary} type="button" disabled={busy} onClick={() => celebrate(false)}>{t("Keep my usual look")}</button>
        </div>
      </div>
    </Modal> : onboarding && <Modal mascot={user?.role==="admin"?null:undefined} title={uiT("When’s your birthday?")} className="max-w-lg" onClose={() => dismiss('onboarding')}>
      <p className="my-3 text-sm text-muted">{uiT("This is optional. Add the month and day for a birthday greeting, or leave it blank and set it later in Settings.")}</p>
      <BirthdayForm busy={busy} onSave={(birthday) => save({ birthday, finish_onboarding: true })}>
        <button className={secondary} type="button" disabled={busy} onClick={() => dismiss('onboarding')}>{uiT("Skip")}</button>
      </BirthdayForm>
      {error && <p role="alert" className="mt-2 text-sm text-[var(--theme-danger)]">{error}</p>}
    </Modal>}
  </BirthdayContext.Provider>
}



export function BirthdayProfile() {
  const {t:uiT} = useI18n()

  const { profile, busy, save, error, reload, openGreeting } = useBirthday(); const { t } = useI18n()
  if (!profile) return error ? <p role="alert">{error} <button className="underline" type="button" onClick={reload}>{uiT("Retry")}</button></p>
    : <p role="status" className="text-sm text-muted">{uiT("Loading birthday preferences…")}</p>

  return <div className="grid gap-3">
    <BirthdayForm key={profile.birthday ?? 'none'} birthday={profile.birthday} busy={busy} onSave={(birthday) => save({ birthday })}>
      {profile.birthday && <button className={secondary} type="button" disabled={busy} onClick={() => save({ birthday: null })}>{uiT("Remove birthday")}</button>}
    </BirthdayForm>
    {profile.is_birthday && !profile.show_greeting && <button type="button" className={secondary+" justify-self-start"} disabled={busy} onClick={profile.mode?()=>save({mode:false,dismiss_greeting:true}):openGreeting}>{t(profile.mode?"Return to my usual look":"Celebrate my birthday")}</button>}
    {error && <p role="alert" className="text-sm text-[var(--theme-danger)]">{error}</p>}
  </div>
}
