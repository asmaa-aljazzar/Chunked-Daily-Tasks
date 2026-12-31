import { clearModalDraft, modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import CountUp from '../../components/ui/CountUp'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector, useStore } from 'react-redux'
import { useOutletContext } from 'react-router'
import Icon from '../../components/ui/Icon'
import SproutMascot from '../../components/user/SproutMascot'
import CollapsedSidebarStreak from '../../components/user/CollapsedSidebarStreak'
import Pagination from '../../components/ui/Pagination'
import Modal from '../../components/ui/Modal'
import useListReorder from '../../hooks/useListReorder'
import Select from '../../components/ui/Select'
import PageLoading from '../../components/ui/PageLoading'
import usePagination from '../../hooks/usePagination'
import HabitDialog from './HabitDialog'
import HabitCoachingDialog from './HabitCoachingDialog'
import HabitGoalsDialog from './HabitGoalsDialog'
import HabitTrackerGrid from './HabitTrackerGrid'
import HabitProgressDialog from './HabitProgressDialog'
import HabitSymbol from './HabitSymbol'
import HabitDeleteDialog from './HabitDeleteDialog'
import { datesInMonth, datesInWeek, habitColors, habitOccurs, habitProgress, offsetDate, offsetMonth, weekStart } from './habitTracking'
import { deleteHabit, fetchHabits, manageHabitList, saveHabit } from '../../store/slices/habitsSlice.js'
import useHabitPaceAdvice from './useHabitPaceAdvice'
import api from '../../api'
import { useI18n } from '../locale/useI18n'

const asDate = (date) => new Date(`${date}T00:00:00Z`)
const arrow = 'grid size-9 place-items-center rounded-full border border-soft hover:bg-current/5'
const primaryButton = 'inline-flex min-h-10 items-center gap-2 rounded-lg bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--theme-on-primary)] hover:brightness-95 disabled:opacity-50'

export default function Habits() {
  const {t:uiT} = useI18n()

  const {t,language}=useI18n()
  const locale=language==='ar'?'ar-JO-u-ca-gregory':'en'
  const monthLabel=new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'})
  const weekLabel=new Intl.DateTimeFormat(locale,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
  const dispatch = useDispatch()
  const store = useStore()
  const { items, today, month, week, loadId, pending, checkIns, error } = useSelector((state) => state.habits)
  const { habitCelebration, activity, celebrateHabit, celebrateActivity } = useOutletContext()
  const userId = useSelector((state) => state.auth.user?.id)
  const [pageDetails, setPageDetails] = useState({})
  const {
    chunks = [], intention, has_guidance_context: hasGuidanceContext,
    freeze_available: freezeAvailable, freeze_balance: freezeBalance, freeze_limit: freezeLimit,
    freeze_refills_on: freezeRefillsOn, freeze_used_today: freezeUsedToday, timezone,
  } = pageDetails
  const latestPageLoad = useRef(null)
  const loadHabits = useCallback(async (range) => {
    const request = dispatch(fetchHabits(range))
    if (store.getState().habits.loadId === request.requestId) latestPageLoad.current = request.requestId
    const result = await request
    if (fetchHabits.fulfilled.match(result) && latestPageLoad.current === result.meta.requestId &&
        store.getState().auth.user?.id === userId) {
      const { chunks, intention, has_guidance_context, freeze_available, freeze_balance,
        freeze_limit, freeze_refills_on, freeze_used_today, timezone } = result.payload
      setPageDetails({ chunks, intention, has_guidance_context, freeze_available, freeze_balance,
        freeze_limit, freeze_refills_on, freeze_used_today, timezone })
    }
    return result
  }, [dispatch, store, userId, setPageDetails])
  const [period, setPeriod] = useState('month')
  const [browsedDate, setBrowsedDate] = useState(null)
  const draftKey = modalDraftKey(userId, 'habit')
  const [editor, setEditor] = useModalDraft(draftKey, 'editor', null)
  const [log, setLog] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deletingHabit, setDeletingHabit] = useState(false)
  const [showHabitGoals, setShowHabitGoals] = useState(false)
  const [showCoaching, setShowCoaching] = useState(false)
  const [actionError, setActionError] = useState(null)
  const [selectingHabits, setSelectingHabits] = useState(false)
  const [selectedHabitIds, setSelectedHabitIds] = useState([])
  const [confirmHabitBulk, setConfirmHabitBulk] = useState(false)
  const [savingFreeze, setSavingFreeze] = useState(false)
  const [showFreeze, setShowFreeze] = useState(false)
  const [freezeDate, setFreezeDate] = useState(null)
  const [freezeTarget, setFreezeTarget] = useState('')
  const [freezeError, setFreezeError] = useState(null)
  const [chosenEnergy, setChosenEnergy] = useState(null)
  const energyRequest = useRef(null)
  const lastRange = useRef(Symbol())
  const weekly = period === 'week'
  const anchor = browsedDate ?? today
  const currentRange = today && (weekly ? weekStart(today) : today.slice(0, 7))
  const selectedRange = anchor && (weekly ? weekStart(anchor) : anchor.slice(0, 7))
  const requestedRange = weekly || browsedDate ? selectedRange : null
  const ready = selectedRange && (weekly ? week : month) === selectedRange
  const busy = Boolean(loadId || pending || savingFreeze)
  const writing = Boolean(pending || savingFreeze || Object.keys(checkIns).length)

  useEffect(() => {
    if (writing || lastRange.current === requestedRange) return
    lastRange.current = requestedRange
    loadHabits(requestedRange)
  }, [loadHabits, requestedRange, writing])
  useEffect(() => {
    if (!today || !timezone) return
    const calendar = new Intl.DateTimeFormat('en', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
    function refreshIfNewDay() {
      if (document.visibilityState !== 'visible') return
      const parts = Object.fromEntries(calendar.formatToParts(new Date()).map(({ type, value }) => [type, value]))
      const date = `${parts.year}-${parts.month}-${parts.day}`
      if (today !== date) loadHabits(weekly && !browsedDate ? weekStart(date) : requestedRange)
    }
    const timer = window.setInterval(refreshIfNewDay, 60000)
    document.addEventListener('visibilitychange', refreshIfNewDay)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshIfNewDay)
    }
  }, [loadHabits, browsedDate, requestedRange, today, timezone, weekly])

  function changeRange(offset) {
    setBrowsedDate(weekly ? offsetDate(selectedRange, offset * 7) : `${offsetMonth(selectedRange, offset)}-01`)
  }

  const active = items.filter((habit) => !habit.archived_at)
  const activeIds = active.map(({ id }) => id)
  const selectedActiveIds = activeIds.filter((id) => selectedHabitIds.includes(id))
  const habitListBusy = busy || writing
  const reorder = useListReorder(activeIds, (ids) => updateHabitList(ids, false), habitListBusy || selectingHabits)
  const frozenHabits = today ? items.filter((habit) => habit.frozen_days?.includes(today)) : []
  const canFreeze = !freezeUsedToday && freezeBalance > 0 && (chosenEnergy?.date === today ? chosenEnergy.value === 'low' : freezeAvailable)
  const freezeChoices = today ? active.filter((habit) => habitOccurs(habit, today) && !habit.checked_in_today) : []
  const archived = items.filter((habit) => habit.archived_at)
  const tracker = usePagination(active, 8)
  const archivedList = usePagination(archived, 8)
  const logHabit = items.find((habit) => habit.id === log?.id)
  const recentStarts = today ? active.filter((habit) => habit.starts_on >= offsetDate(today, -6)).length : 0
  const established = active.filter((habit) => habit.recent_completions_count >= 4 || habit.streak >= 3).length
  const paceTip = active.length >= 5 && recentStarts >= 4 && established < 3
  const coachingTip = useHabitPaceAdvice(userId, today, Boolean(ready && paceTip && hasGuidanceContext))

  async function changeHabit(input) {
    setActionError(null)
    const result = await dispatch(saveHabit(input))
    if (saveHabit.rejected.match(result)) setActionError(result.payload?.message ?? 'Could not save your change. Try again.')
    return result
  }

  function openFreeze(target = '') {
    setFreezeDate(today)
    setFreezeTarget(target)
    setFreezeError(null)
    setShowFreeze(true)
  }

  async function changeFreeze(target, frozen) {
    setSavingFreeze(true)
    setFreezeError(null)
    try {
      if (frozen && energyRequest.current) await energyRequest.current
      await api.put(target === 'all' ? '/api/habits/freeze' : `/api/habits/${target}/freeze`, { frozen, date: freezeDate })
      await loadHabits(requestedRange)
      setShowFreeze(false)
    } catch (failure) {
      setFreezeError(failure.response?.data?.message ?? 'Could not update the freeze. Try again.')
    } finally {
      setSavingFreeze(false)
    }
  }

  async function updateHabitList(ids, remove) {
    setActionError(null)
    const result = await dispatch(manageHabitList({ ids, remove }))
    if (manageHabitList.rejected.match(result)) {
      setActionError(result.payload?.message ?? 'Could not update the habit list.')
    } else if (remove) {
      setConfirmHabitBulk(false)
      setSelectingHabits(false)
      setSelectedHabitIds([])
    }
  }

  async function removeHabit() {
    if (!deleteTarget || deletingHabit) return
    setDeletingHabit(true)
    setActionError(null)
    const result = await dispatch(deleteHabit(deleteTarget.id))
    setDeletingHabit(false)
    if (deleteHabit.fulfilled.match(result)) setDeleteTarget(null)
    else setActionError(result.payload?.message ?? 'Could not delete this habit. Try again.')
  }

  function openCheckIn(habit, date, origin, addMore = false) {
    const { amount, target, unit } = habitProgress(habit, date)
    if (target === 1 && !unit && !addMore) {
      const next = amount >= target ? 0 : 1
      const save = changeHabit({ id: habit.id, checkIn: { date, amount: next } })
      if (next > amount && store.getState().habits.checkIns[habit.id]?.date === date) {
        celebrateHabit({ previous: amount, amount: next, target }, origin)
      }
      save.then((result) => {
        if (saveHabit.fulfilled.match(result) && next > amount) {
          celebrateActivity(date, activity?.completed_today)
        }
      })
      return
    }
    setLog({ id: habit.id, date, origin })
  }

  return <div className="mx-auto max-w-[1540px] px-4 pb-16 pt-8 sm:px-8 sm:pt-10">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <h1 className="m-0 text-2xl font-semibold tracking-tight">{t('Habits')}</h1>
        <CollapsedSidebarStreak />
        <SproutMascot reactionId={habitCelebration?.id} mood={habitCelebration ? (habitCelebration.large ? 'party' : 'happy') : 'idle'} />
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <button type="button" onClick={() => setShowCoaching(true)} className="min-h-10 rounded-lg border border-soft px-3 text-xs font-semibold hover:bg-current/5">{uiT("Energy & advice")}</button>
        <button type="button" onClick={() => setShowHabitGoals(true)} disabled={!today}
          className="min-h-10 rounded-lg border border-soft px-3 text-xs font-semibold hover:bg-current/5 disabled:opacity-50">{uiT("Habit goals")}</button>
        <button type="button" onClick={() => setEditor('new')} disabled={busy || !today} className={primaryButton}>
          <Icon name="plus" size={15} />{uiT("Add habit")}</button>
      </div>
    </header>
    {ready && paceTip && <div className="mb-4 rounded-xl border border-soft bg-[var(--theme-tint)] px-4 py-3 text-sm">{uiT("You’ve added several habits in a short time. Start with one or two that fit your week, then build from there.")}{coachingTip && <p className="mb-0 mt-2 text-xs" role="status"><strong>{uiT("AI advice") + " "}</strong>{coachingTip}</p>}
    </div>}
    {(error || actionError) && <div role="alert" className="mb-4 rounded-xl border border-soft bg-[var(--theme-danger-tint)] p-3 text-sm text-[var(--theme-danger)]">
      {error?.message ?? actionError}
      <button type="button" className="ms-3 underline" disabled={busy} onClick={() => { setActionError(null); loadHabits(requestedRange) }}>{t('Retry')}</button>
    </div>}
    <section className="rounded-2xl border border-soft bg-[var(--theme-surface)] p-3 sm:p-5" aria-label={uiT("Habit calendar")}>
      {selectedRange && <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-soft pb-3">
        <div className="inline-flex items-center gap-1">
          <button type="button" aria-label={uiT("Previous {value1}", {value1: uiT(period)})} disabled={writing} className={arrow}
            onClick={() => changeRange(-1)}><Icon name="left" /></button>
          <h2 aria-live="polite" className="m-0 min-w-32 px-1 text-center text-sm font-semibold">
            {weekly ? weekLabel.formatRange(asDate(selectedRange), asDate(offsetDate(selectedRange, 6)))
              : monthLabel.format(asDate(`${selectedRange}-01`))}
          </h2>
          <button type="button" aria-label={uiT("Next {value1}", {value1: uiT(period)})} disabled={writing} className={arrow}
            onClick={() => changeRange(1)}><Icon name="right" /></button>
        </div>
        {selectedRange !== currentRange && <button type="button" disabled={writing} onClick={() => setBrowsedDate(null)}
          className="min-h-8 rounded-lg px-2 text-xs font-medium text-[var(--primary)] hover:bg-current/5">{uiT("This") + " "}{period}</button>}
        <div className="ms-auto flex flex-wrap items-center justify-end gap-2">
          {ready && freezeBalance != null && <button type="button"
            className="rounded-lg px-2 py-1.5 text-xs text-muted hover:bg-[var(--theme-tint)]"
            aria-label={uiT("{value1} of {value2} freezes left this month. View freeze details", {value1: freezeBalance, value2: freezeLimit})}
            onClick={() => openFreeze(freezeUsedToday ? 'all' : '')}>
            <span aria-hidden="true">❄ </span><CountUp value={freezeBalance} />/<CountUp value={freezeLimit} />{" " + uiT("left")}</button>}
          {ready && (canFreeze || freezeUsedToday) && <button type="button"
            disabled={busy || writing || (!freezeUsedToday && !freezeChoices.length)}
            title={freezeUsedToday ? uiT("One freeze used today. Manage frozen habits.") : freezeChoices.length ? uiT("Protect your habit streaks today") : uiT("No unfinished habits are scheduled today")}
            onClick={() => openFreeze(freezeUsedToday ? 'all' : '')}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-soft bg-[var(--theme-tint)] px-2.5 text-xs font-semibold text-[var(--theme-ink)] hover:bg-[var(--theme-tint-strong)] disabled:opacity-60">
            <span aria-hidden="true">❄</span>
            {freezeUsedToday ? uiT("Frozen today") : freezeChoices.length ? uiT("Use freeze for today") : uiT("No habits to freeze")}
          </button>}
          <div className="inline-flex gap-1 rounded-lg border border-soft p-1" role="group" aria-label={uiT("Tracker view")}>
          {[['week', 'Weekly'], ['month', 'Monthly']].map(([value, label]) => <button type="button" key={value}
            aria-pressed={period === value} disabled={writing} onClick={() => setPeriod(value)}
            className="min-h-8 rounded-md px-2 text-xs hover:bg-current/5 aria-pressed:bg-[var(--theme-tint)] aria-pressed:font-semibold">
            {label}
          </button>)}
          </div>
        </div>
      </div>}
      {ready
        ? active.length > 0
          ? <>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
              {selectingHabits ? <>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" className="accent-[var(--primary)]"
                  checked={selectedActiveIds.length === activeIds.length} disabled={habitListBusy}
                  onChange={(event) => setSelectedHabitIds(event.target.checked ? activeIds : [])} />{t('Select all habits')}</label>
                <button type="button" disabled={!selectedActiveIds.length || habitListBusy} className="rounded-lg border border-soft px-2 py-1.5 disabled:opacity-50"
                  onClick={() => setConfirmHabitBulk(true)}>{uiT("Delete selected (")}{selectedActiveIds.length})</button>
                <button type="button" disabled={habitListBusy} onClick={() => { setSelectingHabits(false); setSelectedHabitIds([]) }}>{t('Cancel')}</button>
              </> : <button type="button" className="rounded-lg border border-soft px-2 py-1.5" disabled={habitListBusy}
                onClick={() => setSelectingHabits(true)}>{t('Select habits')}</button>}
            </div>
            <HabitTrackerGrid habits={tracker.items} dates={weekly ? datesInWeek(week) : datesInMonth(month)} period={period}
              reorder={reorder} selectedIds={selectedHabitIds} onSelect={selectingHabits ? (id, checked) => {
                setSelectedHabitIds((ids) => checked ? [...ids, id] : ids.filter((value) => value !== id))
              } : undefined}
              today={today} checkIns={checkIns} busy={busy || deletingHabit} onLog={openCheckIn} onEdit={setEditor} onDelete={setDeleteTarget}
              onFreeze={openFreeze} freezeChoices={canFreeze ? freezeChoices : []}
              onMarkDone={(habit, done, frozen, origin = document.activeElement?.getBoundingClientRect?.()) => {
                const { amount, target } = habitProgress(habit, today)
                const gold = frozen && !done
                const save = changeHabit({ id: habit.id, checkIn: { date: today, amount: done ? 0 : target, ...(gold ? { complete_frozen: true } : {}) } })
                if (!done && store.getState().habits.checkIns[habit.id]?.date === today) {
                  if (!gold || !habit.freeze_gold_earned_today) celebrateHabit({ previous: amount, amount: target, target, gold }, origin)
                  save.then((result) => {
                    if (saveHabit.fulfilled.match(result)) celebrateActivity(today, activity?.completed_today)
                  })
                }
              }} />
            <Pagination {...tracker.controls} label={uiT("Habits")} />
            <p className="mb-0 mt-3 text-xs text-muted">{uiT("Log missed check-ins on scheduled days or up to three days before you added the habit.")}</p>
          </>
          : <p className="m-0 px-2 py-5 text-sm text-muted">{uiT("Add a habit and choose the days it repeats.")}</p>
        : !error && <PageLoading label={uiT("Loading habits")} compact />}
    </section>
    {ready && archived.length > 0 && <details className="mt-4 rounded-xl border border-soft bg-[var(--theme-surface)] p-4">
      <summary className="cursor-pointer text-sm font-semibold">{uiT("Archived ·") + " "}<CountUp value={archived.length} /></summary>
      <ul className="mt-3 space-y-1">
        {archivedList.items.map((habit) => <li key={habit.id} style={habitColors(habit.color)} onContextMenu={(event) => {
          event.preventDefault()
          setDeleteTarget(habit)
        }} className="flex flex-wrap items-center gap-2 border-b border-soft py-2 text-sm last:border-b-0">
          <HabitSymbol symbol={habit.symbol} title={habit.title} />
          <span className="min-w-0 flex-1 break-words">{habit.title}</span>
          <span className="text-xs text-muted">{habit.completions_count}{" " + uiT("completed")}</span>
          <button type="button" onClick={() => changeHabit({ id: habit.id, archived: false })} disabled={busy}
            aria-label={uiT("Restore {value1}", {value1: habit.title})} className="min-h-8 rounded-lg px-2 text-xs text-muted hover:bg-current/5">{uiT("Restore")}</button>
          <button type="button" onClick={() => setDeleteTarget(habit)} disabled={busy}
            className="min-h-8 rounded-lg px-2 text-xs text-[var(--theme-danger)] hover:bg-[var(--theme-danger-tint)]">{uiT("Delete")}</button>
        </li>)}
      </ul>
      <Pagination {...archivedList.controls} label={uiT("Archived habits")} />
    </details>}
    {editor && <HabitDialog draftKey={draftKey && draftKey + ':fields'} key={editor.id ?? 'new'} habit={editor === 'new' ? null : editor} chunks={chunks} busy={busy || Boolean(checkIns[editor.id])}
      period={period} focusGoal={showHabitGoals} onClose={() => { clearModalDraft(draftKey && draftKey + ':fields'); setEditor(null) }} />}
    {logHabit && <HabitProgressDialog key={`${log.id}-${log.date}`} habit={logHabit} date={log.date} busy={busy || Boolean(checkIns[log.id])}
      onClose={() => setLog(null)} onRecord={(progress) => celebrateHabit(progress, log.origin)} />}
    {showFreeze && freezeDate === today && <Modal title={freezeUsedToday ? uiT("Undo today’s freeze?") : canFreeze && freezeChoices.length ? uiT("Use freeze for today") : uiT("Habit freezes")}
      titleClassName="m-0 text-lg font-semibold" className="max-w-sm" onClose={() => { if (!savingFreeze) setShowFreeze(false) }}>
      <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-[var(--theme-tint)] p-3 text-xs">
        <div><dt className="text-muted">{uiT("Left this month")}</dt><dd className="m-0 mt-1 font-semibold">{freezeBalance}/{freezeLimit}</dd></div>
        {freezeRefillsOn && <div><dt className="text-muted">{uiT("Refills on")}</dt><dd className="m-0 mt-1 font-semibold">
          <time dateTime={freezeRefillsOn}>{weekLabel.format(asDate(freezeRefillsOn))}</time>
        </dd></div>}
      </dl>
      <p className="mt-2 text-sm text-muted">{freezeUsedToday
        ? uiT("Undo all of today’s freezes to return one to your monthly balance.")
        : uiT("On a low-energy day, one freeze can protect one habit or all unfinished habits scheduled that day. Unused freezes don’t roll over.")}</p>
      {!freezeUsedToday && canFreeze && freezeChoices.length > 0 && <label className="mt-3 block text-xs font-semibold">{uiT("Habit")}<Select value={freezeTarget} onChange={(event) => setFreezeTarget(event.target.value)} disabled={savingFreeze} className="mt-1">
          <option value="">{uiT("Choose a habit")}</option>
          {freezeChoices.length > 0 && <option value="all">{uiT("All unfinished habits today")}</option>}
          {freezeChoices.map((habit) => <option key={habit.id} value={habit.id}>{habit.title}</option>)}
        </Select>
      </label>}
      {freezeUsedToday && <label className="mt-3 block text-xs font-semibold">{uiT("Resume")}<Select value={freezeTarget} onChange={(event) => setFreezeTarget(event.target.value)} disabled={savingFreeze} className="mt-1">
          <option value="all">{uiT("All frozen habits today")}</option>
          {frozenHabits.map((habit) => <option key={habit.id} value={habit.id}>{habit.title}</option>)}
        </Select>
      </label>}
      {freezeError && <p role="alert" className="mt-2 text-xs text-[var(--theme-danger)]">{freezeError}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" disabled={savingFreeze} onClick={() => setShowFreeze(false)} className="min-h-9 rounded-lg border border-soft px-3 text-xs">{freezeUsedToday || (canFreeze && freezeChoices.length > 0) ? uiT("Cancel") : uiT("Close")}</button>
        {(freezeUsedToday || (canFreeze && freezeChoices.length > 0)) && <button type="button" disabled={busy || writing || !freezeTarget}
          onClick={() => changeFreeze(freezeTarget, !freezeUsedToday)}
          className={primaryButton}>
          {savingFreeze ? uiT("Saving…") : freezeUsedToday ? uiT("Undo freeze") : uiT("Use freeze")}
        </button>}
      </div>
    </Modal>}
    {showHabitGoals && !editor && <HabitGoalsDialog onIntentionChange={(intention) => setPageDetails((details) => ({ ...details, intention }))} habits={[...active, ...archived]} intention={intention}
      onEditHabit={setEditor} onClose={() => setShowHabitGoals(false)} />}
    {showCoaching && <HabitCoachingDialog onClose={() => setShowCoaching(false)}
      onEnergyChange={(value, request) => {
        energyRequest.current = request
        setChosenEnergy({ date: today, value })
        request.catch(() => {
          if (energyRequest.current === request) {
            energyRequest.current = null
            setChosenEnergy(null)
          }
        })
      }}
      onFreeze={(canFreeze || freezeUsedToday) && (freezeChoices.length || freezeUsedToday) ? () => {
        setShowCoaching(false)
        openFreeze(freezeUsedToday ? 'all' : '')
      } : undefined}
      onSave={() => loadHabits(requestedRange)} />}
    {deleteTarget && <HabitDeleteDialog habit={deleteTarget} busy={deletingHabit} error={actionError}
      onCancel={() => { setDeleteTarget(null); setActionError(null) }} onDelete={removeHabit} />}
    {confirmHabitBulk && <Modal title={uiT("Delete selected habits?")} className="max-w-sm" onClose={() => { if (!habitListBusy) setConfirmHabitBulk(false) }}>
      <p className="mt-2 text-sm text-muted">{uiT("This deletes") + " "}{selectedActiveIds.length}{" " + uiT("selected habits and their check-ins.")}</p>
      {actionError && <p role="alert" className="text-xs text-[var(--theme-danger)]">{actionError}</p>}
      <div className="mt-4 flex justify-end gap-3 text-sm">
        <button type="button" disabled={habitListBusy} onClick={() => setConfirmHabitBulk(false)}>{t('Cancel')}</button>
        <button type="button" disabled={habitListBusy || !selectedActiveIds.length} className="rounded-lg bg-[var(--theme-danger-tint)] px-3 py-2 text-[var(--theme-danger)]"
          onClick={() => updateHabitList(selectedActiveIds, true)}>{habitListBusy ? uiT("Deleting…") : uiT("Delete habits")}</button>
      </div>
    </Modal>}
  </div>
}
