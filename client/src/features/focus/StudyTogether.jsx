import { hasPremiumFeatureAccess } from '../billing/featureAccess'
import { useSelector } from 'react-redux'
import { modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import UpgradeButton from '../billing/UpgradeButton'
import { useI18n } from '../locale/useI18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import api from '../../api'
import SidePanel from '../../components/ui/SidePanel'
import Select from '../../components/ui/Select'
import Icon from '../../components/ui/Icon'
import RoomPolicyTags from './RoomPolicyTags'
import { publicRoomFeedback } from './publicRoomFeedback'
import { normalizeRoomCode, isCompleteRoomCode, ROOM_LOOKUP_DELAY } from './roomCodeLookup'

const endpoint = '/api/focus-rooms'
const choices = { create: ['Create room', 'plus'], join: ['Join with code', 'arrow'], public: ['Browse public rooms', 'globe'] }
const field = 'mt-1 block min-h-10 w-full rounded-lg border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm'
const secondary = 'min-h-9 rounded-lg border border-soft px-3 text-xs font-medium hover:bg-[var(--theme-tint)] disabled:opacity-50'
const primary = 'min-h-10 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--theme-on-primary)] disabled:opacity-50'

function feedback(failure, fallback) {
  return [403, 404, 409, 422].includes(failure.response?.status) ? failure.response.data?.message || fallback : fallback
}

export default function StudyTogether({ settings, onClose }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const userId = useSelector((state) => state.auth.user?.id)
  const premiumMember = useSelector((state) => hasPremiumFeatureAccess(state.auth.user))
  const draftKey = modalDraftKey(userId, 'study-entry')
  const navigate = useNavigate()
  const [mode, setMode] = useModalDraft(draftKey, 'mode', null)
  const [capabilities, setCapabilities] = useState(null)
  const [configError, setConfigError] = useState('')
  const [configRetry, setConfigRetry] = useState(0)
  const [name, setName] = useModalDraft(draftKey, 'name', '')
  const [limit, setLimit] = useModalDraft(draftKey, 'limit', '')
  const [visibility, setVisibility] = useModalDraft(draftKey, 'visibility', 'private')
  const [cameraPolicy, setCameraPolicy] = useModalDraft(draftKey, 'cameraPolicy', 'disabled')
  const [invite, setInvite] = useModalDraft(draftKey, 'invite', '')
  const [preview, setPreview] = useState(null)
  const [checking, setChecking] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [directory, setDirectory] = useState(null)
  const activeRequest = useRef(null)
  const checkedCode = useRef(null)
  const busy = creating || checking
  const canCreate = capabilities?.entitlements.rooms.create
  const maxMembers = capabilities?.max_room_members ?? 0
  useEffect(() => () => activeRequest.current?.abort(), [])

  useEffect(() => {
    const request = new AbortController()
    api.get(`${endpoint}/capabilities`, { signal: request.signal, timeout: 10000 })
      .then(({ data }) => { if (!request.signal.aborted) { setCapabilities(data); setConfigError('') } })
      .catch(() => { if (!request.signal.aborted) setConfigError('Could not load room allowances.') })
    return () => request.abort()
  }, [configRetry, premiumMember])

  useEffect(() => {
    if (mode !== 'public') return
    const request = new AbortController()
    api.get(`${endpoint}/public`, { signal: request.signal, timeout: 10000 })
      .then(({ data }) => { if (!request.signal.aborted) setDirectory({ refresh, rooms: data.rooms }) })
      .catch((failure) => { if (!request.signal.aborted) setDirectory({ refresh, error: publicRoomFeedback(failure) }) })
    return () => request.abort()
  }, [mode, refresh])

  function resetLookup() {
    activeRequest.current?.abort()
    activeRequest.current = null
    checkedCode.current = null
    setChecking(false)
    setPreview(null)
    setError('')
  }

  function choose(next) {
    if (creating || next === mode) return
    resetLookup()
    setMode(next)
  }

  function changeInvite(value) {
    const normalized = normalizeRoomCode(value)
    if (normalized === invite) return
    resetLookup()
    setInvite(normalized)
  }

  async function create(event) {
    event.preventDefault()
    if (!canCreate || busy) return
    setCreating(true)
    setError('')
    const request = new AbortController()
    activeRequest.current = request
    try {
      const { data } = await api.post(endpoint, { ...settings, name: name.trim() || 'Study room', member_limit: Number(limit || Math.min(10, maxMembers)), visibility, camera_policy: capabilities.media?.paused ? "disabled" : cameraPolicy }, { signal: request.signal, timeout: 12000 })
      if (!request.signal.aborted) {
        setName(''); setLimit(''); setVisibility('private'); setCameraPolicy('disabled'); setMode(null)
        onClose()
        navigate(`/focus-room/${data.invite}`)
      }
    } catch (failure) {
      if (!request.signal.aborted) setError(feedback(failure, 'Could not create the room. Please try again.'))
    } finally { if (activeRequest.current === request) { activeRequest.current = null; setCreating(false) } }
  }

  const checkRoom = useCallback(async (code, retry = false) => {
    if (creating || activeRequest.current || (!retry && checkedCode.current === code)) return
    checkedCode.current = code
    setChecking(true)
    setError('')
    setPreview(null)
    const request = new AbortController()
    activeRequest.current = request
    try {
      const { data } = await api.get(`${endpoint}/${code}/preview`, { signal: request.signal, timeout: 10000 })
      if (request.signal.aborted) return
      checkedCode.current = data.join_code || code
      setPreview(data)
      setInvite(data.join_code || '')
      setMode('join')
    } catch (failure) {
      if (!request.signal.aborted) setError(failure.response?.status === 404 ? 'This room is closed, expired, or the link is invalid.' : feedback(failure, 'Could not check that room. Please try again.'))
    } finally {
      if (activeRequest.current === request) {
        activeRequest.current = null
        setChecking(false)
      }
    }
  }, [creating, setInvite, setMode])

  useEffect(() => {
    if (mode !== 'join' || !isCompleteRoomCode(invite) || checkedCode.current === invite) return
    const timer = setTimeout(() => checkRoom(invite), ROOM_LOOKUP_DELAY)
    return () => clearTimeout(timer)
  }, [mode, invite, checkRoom])

  function checkLink(event) {
    event.preventDefault()
    const code = normalizeRoomCode(invite)
    if (!isCompleteRoomCode(code)) { setPreview(null); setError('Enter the six-letter room code.'); return }
    if (!preview) checkRoom(code, Boolean(error))
  }

  const publicResult = directory?.refresh === refresh ? directory : null
  return <SidePanel title={t("Study together")} busy={creating} onClose={onClose} className={mode === 'public' ? 'study-room-directory' : ''} contentClassName={mode === 'public' ? 'study-room-directory-content' : ''}>
    <div className="study-entry-options mt-4 grid gap-2" role="group" aria-label={uiT("Study together options")}>
      {Object.entries(choices).map(([key, [label, icon]]) => <button type="button" key={key} disabled={creating} aria-pressed={mode === key} onClick={() => choose(key)}
        className="flex min-h-12 items-center gap-3 rounded-xl border border-soft px-3 py-2 text-start text-sm font-medium hover:bg-[var(--theme-tint)] aria-pressed:border-[var(--primary)] aria-pressed:bg-[var(--theme-tint)] disabled:opacity-50">
        <Icon name={icon} size={17} /><span className="min-w-0 flex-1">{t(label)}{key === 'create' && capabilities && !canCreate && <span className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-[var(--primary)]">{!premiumMember && <Icon name="crown" size={12} />}{t(premiumMember ? 'Manage subscription' : 'Premium')}</span>}</span><Icon name="right" className="study-entry-arrow ms-auto text-muted rtl:rotate-180" />
      </button>)}
    </div>
    {mode === 'create' && <section className="mt-5" aria-label={uiT("Create a study room")}>
      {!capabilities ? <p role="status" className="text-sm text-muted">{configError || uiT("Loading your room allowances…")}{configError && <button type="button" onClick={() => setConfigRetry((value) => value + 1)} className="ms-2 underline">{t("Retry")}</button>}</p>
        : !canCreate ? <div className="rounded-xl bg-[var(--theme-tint)] p-3 text-sm">
          <p className="mt-0 font-medium">{t(premiumMember ? 'Room creation is not included in your current plan.' : 'Room creation is a paid feature.')}</p><UpgradeButton feature="Create study rooms" featureUnavailable /><p className="text-xs text-muted">{uiT("Joining rooms is free. Compare the current hosting plans below.")}</p>
          <ul className="m-0 grid gap-2 p-0">{capabilities.available_plans?.filter((plan) => plan.room_creation).map((plan) => <li key={plan.name} className="flex items-center justify-between gap-3 rounded-lg border border-soft p-3"><div><strong className="block text-sm">{plan.name}</strong><span className="text-xs text-muted">{uiT("Up to") + " "}{plan.max_members}{" " + uiT("participants")}</span></div><span className="text-xs">{plan.price} {plan.currency}/{plan.billing_interval}</span></li>)}</ul>
          {!capabilities.available_plans?.some((plan) => plan.room_creation) && <p className="text-xs text-muted">{uiT("Paid plans are not available yet.")}</p>}
        </div>
          : <form className="grid gap-4" onSubmit={create}>
            <label className="text-xs font-medium">{t("Room title")}<input required maxLength={70} value={name} onChange={(event) => setName(event.target.value)} disabled={busy} placeholder={uiT("e.g. Quiet study group")} className={field} /></label>
            <label className="text-xs font-medium">{uiT("Participants (up to") + " "}{maxMembers})<input type="number" required min="2" max={maxMembers} value={limit || Math.min(10, maxMembers)} onChange={(event) => setLimit(event.target.value)} disabled={busy} className={field} /></label>
            {!capabilities.media?.paused && <label className="text-xs font-medium">{t("Camera policy")}<Select value={cameraPolicy} disabled={busy} onChange={(event) => setCameraPolicy(event.target.value)} className={field}>
              <option value="disabled">{t("Disabled")}</option><option value="optional" disabled={!capabilities.camera_policies.includes('optional')}>{t("Optional")}</option><option value="required" disabled={!capabilities.camera_policies.includes('required')}>{t("Required")}</option>
            </Select></label>}
        <p className="m-0 text-xs text-muted">{capabilities.media?.paused ? uiT("Cameras and microphones are temporarily paused.") : capabilities.media?.enabled ? uiT("Preview your camera before joining. Microphones start muted.") : uiT("Cameras are temporarily unavailable. Voice supports up to {value1} participants.", {value1: capabilities.voice_member_limit})}</p>
            <fieldset disabled={busy}><legend className="mb-2 text-xs font-medium">{t("Room visibility")}</legend><div className="grid grid-cols-2 gap-2">
              {['private', 'public'].map((value) => <label key={value} className="cursor-pointer"><input className="peer sr-only" type="radio" name="room-visibility" value={value} checked={visibility === value} onChange={() => setVisibility(value)} />
                <span className="block rounded-lg border border-soft px-3 py-2 text-center text-sm capitalize peer-checked:border-[var(--primary)] peer-checked:bg-[var(--theme-tint)] peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--primary)]">{value}</span></label>)}
            </div></fieldset>
            <p className="m-0 text-xs text-muted">{visibility === 'private' ? uiT("Only people with your invite link or room code can find this room.") : uiT("This room will appear in public discovery while active and not full.")}</p>
            <button type="submit" className={primary} disabled={busy}>{creating ? uiT("Creating…") : uiT("Create room")}</button>
          </form>}
    </section>}
    {mode === 'join' && <section className="mt-5" aria-label={uiT("Join a study room with code")}>
      <form className="grid gap-3" onSubmit={checkLink}><label className="text-xs font-medium">{t("Room code")}<input required value={invite} onChange={(event) => changeInvite(event.target.value)} disabled={creating} className={field} placeholder="ABCDEF" autoCapitalize="characters" autoComplete="off" spellCheck={false} aria-describedby="room-code-hint" /></label>
        {checking ? <p id="room-code-hint" role="status" className="m-0 text-xs text-muted">{uiT("Checking…")}</p>
          : error && isCompleteRoomCode(invite) ? <button id="room-code-hint" type="submit" disabled={creating} className={secondary}>{t("Retry")}</button>
          : !preview ? <p id="room-code-hint" className="m-0 text-xs text-muted">{uiT("Enter the six-letter room code.")}</p> : <span id="room-code-hint" className="sr-only">{t("Join room")}</span>}
      </form>
      {preview && <div className="mt-4 grid gap-3 rounded-xl border border-soft p-3">
        <h3 className="m-0 break-words text-sm font-semibold">{preview.name}</h3><p className="m-0 text-xs text-muted">{preview.owner_name}</p>
        <p className="m-0 text-xs text-muted">{preview.member_count}/{preview.member_limit}{" " + uiT("participants")}</p><RoomPolicyTags room={preview} />
        <button type="button" className={primary} disabled={busy || (!preview.already_joined && preview.member_count >= preview.member_limit)} onClick={() => navigate(`/focus-room/${preview.invite}`)}>{preview.already_joined ? uiT("Return to room") : preview.member_count >= preview.member_limit ? uiT("Room is full") : uiT("Join room")}</button>
      </div>}
    </section>}
    {mode === 'public' && <section className="study-room-directory-section mt-5" aria-label={uiT("Active public rooms")}>
      <div className="study-room-directory-heading mb-3 flex items-center justify-between gap-2"><h3 className="m-0 text-sm font-semibold">{uiT("Active now")}</h3><button type="button" className={secondary} disabled={busy || !publicResult} onClick={() => setRefresh((value) => value + 1)}>{t("Refresh")}</button></div>
      {!publicResult ? <p role="status" className="text-sm text-muted">{uiT("Finding rooms…")}</p> : publicResult.error ? <p role="alert" className="text-sm text-[var(--theme-danger)]">{t(publicResult.error)}</p>
        : !publicResult.rooms.length ? <p className="text-sm text-muted">{uiT("No public rooms have an available seat right now. Try again later or use a room link.")}</p>
          : <ul className="study-room-directory-grid m-0 grid gap-2 overflow-y-auto p-0 pe-1">{publicResult.rooms.map((room) => <li key={room.invite} className="study-room-directory-card grid min-w-0 gap-3 rounded-xl border border-soft p-3">
            <div className="min-w-0 flex-1"><p className="study-room-directory-title m-0 break-words text-sm font-medium" title={room.name}>{room.name}</p><p className="m-0 break-words text-[10px] text-muted">{room.owner_name}</p><p className="mb-0 mt-1 text-xs text-muted">{room.member_count}/{room.member_limit}{" " + uiT("participants")}</p><RoomPolicyTags room={room} /></div>
            <button type="button" className={secondary} disabled={busy} aria-label={uiT("Preview {value1}", {value1: room.name})} onClick={() => checkRoom(room.invite)}>{uiT("Preview")}</button>
          </li>)}</ul>}
    </section>}
    {error && <p role="alert" className="mt-4 text-sm text-[var(--theme-danger)]">{error}</p>}
  </SidePanel>
}
