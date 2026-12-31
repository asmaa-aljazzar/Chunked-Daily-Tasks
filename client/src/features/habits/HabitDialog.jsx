import { useI18n as useUiI18n } from '../locale/useI18n'
import { useModalDraft } from '../../hooks/useModalDraft'
import { useEffect, useRef, useState } from 'react'
import { useDispatch } from 'react-redux'
import Modal from '../../components/ui/Modal'
import TextField from '../../components/ui/TextField'
import Select from '../../components/ui/Select'
import api from '../../api'
import HabitSymbol from './HabitSymbol'
import HabitSymbolPicker from './HabitSymbolPicker'
import { habitDays } from './habitDays'
import { habitColors, isStreakSymbol, localHabitSymbol } from './habitTracking'
import { saveHabit } from '../../store/slices/habitsSlice.js'

const field = 'mt-1.5 min-h-10 w-full rounded-lg border border-soft bg-[var(--theme-surface)] px-2.5 text-sm font-normal'

export default function HabitDialog({ draftKey, habit, chunks, busy, onClose, period, focusGoal = false }) {
  const {t:uiT} = useUiI18n()

  const dispatch = useDispatch()
  const [title, setTitle] = useModalDraft(draftKey, 'title', habit?.title ?? '')
  const [description, setDescription] = useModalDraft(draftKey, 'description', habit?.description ?? '')
  const [goal, setGoal] = useModalDraft(draftKey, 'goal', habit?.goal ?? '')
  const [weekdays, setWeekdays] = useModalDraft(draftKey, 'weekdays', habit?.weekdays.map(Number) ?? habitDays.map(({ value }) => value))
  const [color, setColor] = useModalDraft(draftKey, 'color', habit?.color ?? null)
  const [symbol, setSymbol] = useModalDraft(draftKey, 'symbol', () => isStreakSymbol(habit?.symbol) ? '' : habit?.symbol ?? '')
  const [animation, setAnimation] = useModalDraft(draftKey, 'animation', habit?.animated ?? true)
  const [suggestion, setSuggestion] = useState(null)
  const [dailyTarget, setDailyTarget] = useModalDraft(draftKey, 'dailyTarget', habit?.daily_target ?? 1)
  const [unit, setUnit] = useModalDraft(draftKey, 'unit', habit?.unit ?? '')
  const [monthlyGoal, setMonthlyGoal] = useModalDraft(draftKey, 'monthlyGoal', habit?.monthly_goal ?? '')
  const [weeklyGoal, setWeeklyGoal] = useModalDraft(draftKey, 'weeklyGoal', habit?.weekly_goal ?? '')
  const [goalPeriod, setGoalPeriod] = useModalDraft(draftKey, 'goalPeriod', period)
  const [choosingSymbol, setChoosingSymbol] = useState(false)
  const [addToDay, setAddToDay] = useModalDraft(draftKey, 'addToDay', habit?.add_to_day ?? false)
  const [time, setTime] = useModalDraft(draftKey, 'time', habit?.planned_time?.slice(0, 5) ?? '')
  const [chunkId, setChunkId] = useModalDraft(draftKey, 'chunkId', chunks.some(({ id }) => id === habit?.chunk_id) ? habit.chunk_id : '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const iconRequest = useRef(null)
  const symbolButton = useRef(null)
  const returnToSymbol = useRef(false)
  const goalInput = useRef(null)
  const titleText = title.trim()
  const isBusy = busy || submitting
  const legacyTarget = habit && !Number.isInteger(habit.daily_target) && Number(dailyTarget) === habit.daily_target
  const shownSymbol = symbol || (suggestion?.title === titleText ? suggestion.symbol : null)

  useEffect(() => () => iconRequest.current?.controller.abort(), [])
  useEffect(() => {
    if (!focusGoal) return
    const frame = window.requestAnimationFrame(() => goalInput.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [focusGoal])
  useEffect(() => {
    if (!choosingSymbol && returnToSymbol.current) {
      symbolButton.current?.focus()
      returnToSymbol.current = false
    }
  }, [choosingSymbol])

  function suggestIcon(forceAutomatic = false) {
    if ((!forceAutomatic && symbol) || !titleText) return Promise.resolve(shownSymbol)
    if (iconRequest.current?.title === titleText && !iconRequest.current.controller.signal.aborted) {
      return iconRequest.current.promise
    }
    iconRequest.current?.controller.abort()
    const controller = new AbortController()
    const promise = api.post('/api/habits/icon', { title: titleText }, { signal: controller.signal, timeout: 9000 })
      .then(({ data }) => data.symbol)
      .catch(() => null)
      .then((picked) => {
        if (!controller.signal.aborted) setSuggestion({ title: titleText, symbol: picked })
        return picked
      })
    iconRequest.current = { title: titleText, controller, promise }
    return promise
  }

  async function submit(event) {
    event.preventDefault()
    if (isBusy || !titleText || !weekdays.length) return
    setError(null)
    setSubmitting(true)
    const picked = symbol || await suggestIcon() || localHabitSymbol(titleText)
    const result = await dispatch(saveHabit({
      id: habit?.id, title: titleText, description: description.trim() || null, goal: goal.trim() || null, weekdays, color,
      symbol: picked, animated: animation, daily_target: Number(dailyTarget), unit: unit.trim() || null,
      monthly_goal: monthlyGoal === '' ? null : Number(monthlyGoal),
      weekly_goal: weeklyGoal === '' ? null : Number(weeklyGoal),
      add_to_day: addToDay, planned_time: addToDay ? time || null : null,
      chunk_id: addToDay && chunkId !== '' ? Number(chunkId) : null,
    }))
    setSubmitting(false)
    if (saveHabit.fulfilled.match(result)) onClose()
    else setError(result.payload?.message ?? 'Could not save your habit. Try again.')
  }

  async function archive() {
    setError(null)
    const result = await dispatch(saveHabit({ id: habit.id, archived: true }))
    if (saveHabit.fulfilled.match(result)) onClose()
    else setError(result.payload?.message ?? 'Could not archive your habit. Try again.')
  }

  function closePicker() {
    returnToSymbol.current = true
    setChoosingSymbol(false)
  }

  return <Modal title={choosingSymbol ? uiT("Choose a symbol") : habit ? uiT("Edit habit") : uiT("Add habit")}
    titleClassName="m-0 text-xl font-semibold" className={choosingSymbol ? 'max-w-lg' : 'max-w-4xl'}
    onClose={() => { if (choosingSymbol) closePicker(); else if (!isBusy) onClose() }}>
    {choosingSymbol ? <HabitSymbolPicker value={symbol} title={titleText} color={color} animated={animation}
      onBack={closePicker} onChoose={(value, animated) => {
        setSymbol(value)
        setAnimation(animated)
        if (!value) suggestIcon(true)
        closePicker()
      }} /> : <form onSubmit={submit} className="mt-4">
      <div className="grid items-start gap-5 sm:grid-cols-2 sm:gap-6">
        <div className="min-w-0 space-y-4">
          <TextField label={uiT("Name")} value={title} onChange={(event) => setTitle(event.target.value)}
            onBlur={() => suggestIcon()} maxLength={200} required />
          <label className="block text-xs font-semibold">{uiT("Description") + " "}<span className="font-normal text-muted">{uiT("(optional)")}</span>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={2}
              className="mt-1.5 w-full resize-y rounded-lg border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm font-normal" />
          </label>
          <label className="block text-xs font-semibold">{uiT("Habit goal") + " "}<span className="font-normal text-muted">{uiT("(optional)")}</span>
            <textarea ref={goalInput} value={goal} onChange={(event) => setGoal(event.target.value)} maxLength={240} rows={2}
              placeholder={uiT("e.g. Wake up earlier so I have quiet time to study.")}
              className="mt-1.5 w-full resize-y rounded-lg border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm font-normal" />
          </label>
        </div>
        <div className="min-w-0 space-y-4 sm:border-l sm:border-soft sm:ps-5">
          <fieldset className="space-y-3">
            <legend className="mb-1 text-xs font-semibold">{uiT("Targets")}</legend>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs">{uiT("Daily target")}<input type="number" inputMode="numeric" min={legacyTarget ? habit.daily_target : 1} max="999999" step={legacyTarget ? 'any' : 1} required value={dailyTarget}
                  onChange={(event) => setDailyTarget(event.target.value)} className={field} />
              </label>
              <label className="text-xs">{uiT("Unit")}<input value={unit} onChange={(event) => setUnit(event.target.value)} maxLength={32} placeholder={uiT("e.g. pages")} className={field} />
              </label>
            </div>
            <div className="grid grid-cols-2 items-end gap-2">
              <label className="text-xs">{uiT("Days per") + " "}{goalPeriod}
                <input key={goalPeriod} type="number" min="1" max={goalPeriod === 'week' ? 7 : 31} step="1"
                  placeholder={uiT("Scheduled days")} value={goalPeriod === 'week' ? weeklyGoal : monthlyGoal}
                  onChange={(event) => (goalPeriod === 'week' ? setWeeklyGoal : setMonthlyGoal)(event.target.value)} className={field} />
              </label>
              <div className="flex min-h-10 flex-wrap items-center gap-0.5 rounded-lg border border-soft p-1" role="group" aria-label={uiT("Goal period")}>
                {[['week', 'Week'], ['month', 'Month']].map(([value, label]) => <button key={value} type="button" aria-pressed={goalPeriod === value}
                  onClick={() => setGoalPeriod(value)}
                  className="min-h-7 flex-1 rounded-md px-1 text-xs hover:bg-current/5 aria-pressed:bg-[var(--theme-tint)] aria-pressed:font-semibold">
                  {label}
                </button>)}
              </div>
            </div>
            <div className="mt-4 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <fieldset className="min-w-0">
                <legend className="mb-2 text-xs font-semibold">{uiT("Repeat on")}</legend>
                <div className="flex flex-wrap gap-1">
                  {habitDays.map(({ value, short, label }) => <button key={value} type="button" aria-label={label}
                    aria-pressed={weekdays.includes(value)}
                    onClick={() => setWeekdays((days) => days.includes(value) ? days.filter((day) => day !== value) : [...days, value])}
                    className="min-h-8 rounded-lg border border-soft bg-[var(--theme-surface)] px-1.5 text-xs font-medium text-[var(--theme-text)] transition-colors hover:bg-[var(--theme-tint)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] aria-pressed:border-[var(--primary)] aria-pressed:bg-[var(--primary)] aria-pressed:text-[var(--theme-on-primary)] aria-pressed:hover:bg-[var(--primary)]">
                    {short}
                  </button>)}
                </div>
                {weekdays.length === 0 && <p className="mt-2 text-xs text-muted">{uiT("Choose at least one day to save this habit.")}</p>}
              </fieldset>
              <label className="inline-flex min-h-9 items-center gap-2 text-xs font-semibold sm:mb-1">
                <input type="checkbox" checked={addToDay} onChange={(event) => setAddToDay(event.target.checked)} className="accent-[var(--primary)]" />{uiT("Show in Day")}</label>
            </div>
            {addToDay && <div className="mt-3 grid max-w-md grid-cols-2 gap-2">
              <label className="text-xs">{uiT("Time")}<input type="time" value={time} onChange={(event) => setTime(event.target.value)} className={field} />
              </label>
              <label className="min-w-0 text-xs">{uiT("Chunk")}<Select aria-label={uiT("Chunk")} value={chunkId} onChange={(event) => setChunkId(event.target.value)} className="mt-1.5 min-h-10 w-full text-xs">
                  <option value="">{uiT("Match time")}</option>
                  {chunks.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </Select>
              </label>
            </div>}
          </fieldset>
          <fieldset className="rounded-xl border border-soft p-3">
            <legend className="px-1 text-xs font-semibold">{uiT("Appearance")}</legend>
            <div className="grid grid-cols-2 items-end gap-2">
              <div className="min-w-0 text-xs" style={habitColors(color)}>{uiT("Symbol")}<button type="button" ref={symbolButton} disabled={isBusy} onClick={() => setChoosingSymbol(true)} aria-label={uiT("Choose symbol")}
                  className="mt-1.5 flex min-h-10 w-full items-center gap-1.5 rounded-lg border border-soft p-1 text-start text-xs hover:bg-current/5">
                  <HabitSymbol title={titleText} symbol={shownSymbol} animated={animation} />
                  <span className="truncate">{uiT("Choose")}</span>
                </button>
              </div>
              <div className="flex min-w-0 items-end gap-1">
                <label className="min-w-0 flex-1 text-xs">{uiT("Color")}<Select aria-label={uiT("Color")} value={color ? 'custom' : 'theme'} onChange={(event) => setColor(event.target.value === 'theme' ? null : getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#3f6e5d')}
                    className="mt-1.5 min-h-10 w-full text-xs">
                    <option value="theme">{uiT("Theme")}</option><option value="custom">{uiT("Custom")}</option>
                  </Select>
                </label>
                {color && <input aria-label={uiT("Custom habit color")} type="color" value={color} onChange={(event) => setColor(event.target.value)}
                  className="h-10 w-9 shrink-0 rounded-lg border border-soft bg-[var(--theme-surface)] p-1" />}
              </div>
            </div>
            <label className="mt-3 inline-flex items-center gap-2 text-xs">
              <input type="checkbox" checked={animation} onChange={(event) => setAnimation(event.target.checked)} className="accent-[var(--primary)]" />{uiT("Animate symbol")}</label>
          </fieldset>
        </div>
      </div>
      {error && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">{error}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-soft pt-3">
        <button type="button" onClick={onClose} disabled={isBusy} className="min-h-10 rounded-lg px-3 text-xs text-muted">{uiT("Discard draft")}</button>
        {habit && <button type="button" onClick={archive} disabled={isBusy} className="min-h-10 rounded-lg px-2 text-xs text-[var(--theme-danger)]">{uiT("Archive")}</button>}
        <button type="submit" disabled={isBusy || !titleText || !weekdays.length}
          className="ms-auto min-h-10 rounded-lg bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50">
          {isBusy ? uiT("Saving…") : habit ? uiT("Save changes") : uiT("Add habit")}
        </button>
      </div>
    </form>}
  </Modal>
}
