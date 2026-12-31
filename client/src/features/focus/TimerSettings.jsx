import { useI18n } from '../locale/useI18n'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import SidePanel from '../../components/ui/SidePanel'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/ui/Icon'
import Select from '../../components/ui/Select'
import useCurrentChunk from '../day/hooks/useCurrentChunk'
import { chunkDuration, sessionGoalLimit } from './timerMath'
import { fetchDay } from '../../store/slices/daySlice.js'
import { clearModalDraft, modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'

const fields = [['focus', 'Focus minutes', 120, 'clock'], ['short', 'Short break minutes', 60, 'clock'], ['long', 'Long break minutes', 120, 'clock'], ['interval', 'Sessions before a long break', 12, 'repeat'], ['goal', 'Session goal', 1440, 'goals']]
const empty = []

export default function TimerSettings({ settings, onSave, onClose, room, busy = false, onResetToday }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const userId = useSelector((state) => state.auth.user?.id)
  const draftKey = modalDraftKey(userId, `timer-settings:${room?.id ?? 'solo'}`)
  const [section, setSection] = useModalDraft(draftKey, 'section', 'timing')
  const chunks = useSelector((state) => state.day.activeDayStructure?.chunks ?? empty)
  const dispatch = useDispatch()
  const { currentChunk, today } = useCurrentChunk(chunks)
  useEffect(() => { const request = dispatch(fetchDay(today)); return () => request.abort() }, [dispatch, today])
  const initial = { scope: 'day', cues: true, clockTick: false, ...settings, ...(room ? { name: room.name, member_limit: room.member_limit } : {}) }
  const [draft, setDraft] = useModalDraft(draftKey, 'values', initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const latestSave = useRef(onSave)
  const alive = useRef(true)
  const writing = useRef(false)
  const lastSaved = useRef(JSON.stringify(initial))
  const scopeMinutes = draft.scope === 'chunk' ? chunkDuration(currentChunk) || 1440 : chunks.reduce((sum, chunk) => sum + chunkDuration(chunk), 0) || 1440
  const maxGoal = sessionGoalLimit(scopeMinutes, draft)
  const maxMembers = room ? room.max_room_members ?? room.member_limit : 6
  const valid = fields.every(([key, , max]) => Number.isInteger(Number(draft[key])) && Number(draft[key]) >= 1 && Number(draft[key]) <= (key === 'goal' ? maxGoal : max)) && (!room || (draft.name?.trim() && Number(draft.member_limit) >= Math.max(2, room.members.length) && Number(draft.member_limit) <= maxMembers))
  useLayoutEffect(() => { latestSave.current = onSave }, [onSave])
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  async function save() {
    const signature = JSON.stringify(draft)
    if (!valid || signature === lastSaved.current || writing.current) return true
    writing.current = true; setSaving(true); setError('')
    try {
      const result = await latestSave.current({ ...draft, ...(room ? { member_limit: Number(draft.member_limit), name: draft.name.trim() } : {}) })
      if (result === false) throw new Error('Could not save settings. Try again.')
      lastSaved.current = signature
      return true
    } catch (failure) { if (alive.current) setError(failure.message || 'Could not save settings.'); return false }
    finally { writing.current = false; if (alive.current) setSaving(false) }
  }
  const saveRef = useRef(save)
  useLayoutEffect(() => { saveRef.current = save })
  useEffect(() => {
    if (!valid || busy || saving || JSON.stringify(draft) === lastSaved.current) return
    const timer = setTimeout(() => saveRef.current(), 450)
    return () => clearTimeout(timer)
  }, [draft, valid, busy, saving])
  function change(key, value) {
    setDraft((current) => {
      const next = { ...current, [key]: value }
      if (['scope', 'focus', 'short', 'long', 'interval'].includes(key)) {
        const minutes = next.scope === 'chunk' ? chunkDuration(currentChunk) || 1440 : chunks.reduce((sum, chunk) => sum + chunkDuration(chunk), 0) || 1440
        next.goal = Math.min(Number(next.goal) || 1, sessionGoalLimit(minutes, next))
      }
      return next
    })
  }
  const tabs = [['timing', 'Durations', 'clock'], ['goal', 'Session goal', 'goals'], ['sound', 'Sound and automation', 'sound'], ...(room ? [['room', 'Room', 'people']] : [])]
  const selected = tabs.some(([key]) => key === section) ? section : 'timing'
  function minutesField([key, label, max, icon]) {
    return <label className="flex items-center justify-between gap-3 text-sm" key={key}><span className="flex items-center gap-2"><Icon name={icon} />{t(label)}</span><input required type="number" min="1" max={key === 'goal' ? maxGoal : max} step="1" value={draft[key]} aria-invalid={Number(draft[key]) < 1 || Number(draft[key]) > (key === 'goal' ? maxGoal : max)} onChange={(event) => change(key, event.target.value === '' ? '' : Number(event.target.value))} className="w-20 rounded-lg border border-soft bg-[var(--theme-surface)] px-2 py-1" /></label>
  }
  return <><SidePanel title={t(room ? 'Room timer settings' : 'Timer settings')} busy={busy || saving} onClose={async () => { if (await save()) { if (valid) clearModalDraft(draftKey); onClose() } }}>
    <div role="group" aria-label={t('Timer settings')} className="mt-4 grid grid-cols-2 gap-2">
      {tabs.map(([key, label, icon]) => <button type="button" key={key} aria-pressed={selected === key} onClick={() => setSection(key)} className="flex min-h-11 items-center gap-2 rounded-xl border border-soft px-3 py-2 text-start text-xs font-medium aria-pressed:border-[var(--primary)] aria-pressed:bg-[var(--theme-tint)]"><Icon name={icon} size={15} />{t(label)}</button>)}
    </div>
    <section aria-label={t(tabs.find(([key]) => key === selected)[1])} className="mt-5 grid min-h-52 content-start gap-5">
      {selected === 'timing' && fields.filter(([key]) => key !== 'goal').map(minutesField)}
      {selected === 'goal' && <>
        <label className="grid gap-2 text-sm"><span className="flex items-center gap-2"><Icon name="compass" />{t('Session goal covers')}</span><Select value={draft.scope} onChange={(event) => change('scope', event.target.value)}><option value="day">{t('My day')}</option><option value="chunk" disabled={!currentChunk}>{t('Current chunk')}{currentChunk ? ' / ' + currentChunk.name : ''}</option></Select></label>
        {minutesField(fields.find(([key]) => key === 'goal'))}
        <p className="m-0 text-xs text-muted">{t('Maximum sessions')} / {maxGoal}</p>
      </>}
      {selected === 'sound' && [['autoStart', 'Auto-start the next timer', 'play'], ['cues', 'Timer notification sounds', 'sound'], ['clockTick', 'Clock ticking', 'clock']].map(([key, label, icon]) => <label key={key} className="flex items-center gap-2 text-sm"><Icon name={icon} /><span className="flex-1">{t(label)}</span><input type="checkbox" role="switch" checked={Boolean(draft[key])} onChange={(event) => change(key, event.target.checked)} /></label>)}
      {selected === 'room' && room && <><label className="grid gap-2 text-sm">{t('Room name')}<input required maxLength={70} value={draft.name} onChange={(event) => change('name', event.target.value)} className="focus-media__input" /></label><label className="flex items-center justify-between gap-3 text-sm">{t('Participants')} (2 - {maxMembers})<input type="number" min={Math.max(2, room.members.length)} max={maxMembers} value={draft.member_limit} onChange={(event) => change('member_limit', event.target.value)} className="w-20 rounded-lg border border-soft bg-transparent px-2 py-1" /></label></>}
    </section>
    <p role="status" className={'mb-0 mt-3 min-h-5 text-xs ' + (error ? 'text-[var(--theme-danger)]' : 'text-muted')}>{error || (!valid ? t('Check the values above.') : saving ? t('Saving.') : '')}</p>
    {onResetToday && <div className="mt-4 border-t border-soft pt-4"><button type="button" className="rounded-lg border border-soft px-3 py-2 text-xs text-[var(--theme-danger)]" onClick={() => setConfirmReset(true)}>{t('Reset my timers and sessions today')}</button></div>}
  </SidePanel>{confirmReset && <Modal title={uiT("Reset today's focus progress?")} mascot={null} className="max-w-md" onClose={() => setConfirmReset(false)}><p className="mt-3 text-sm">{t("Your timers will stop and today's saved focus sessions will be removed. This does not change other people's timers.")}</p><div className="mt-5 flex justify-end gap-2"><button type="button" className="focus-room__secondary" onClick={() => setConfirmReset(false)}>{t('Keep progress')}</button><button type="button" className="focus-room__primary" onClick={async () => { try { await onResetToday(); setConfirmReset(false) } catch { setError('Could not reset progress. Try again.'); setConfirmReset(false) } }}>{t('Reset today')}</button></div></Modal>}</>
}
