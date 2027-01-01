import { useI18n } from '../../locale/useI18n'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import Icon from '../../../components/ui/Icon'
import { saveDayTask } from '../../../store/slices/daySlice.js'
import TaskStepCheckbox from './TaskStepCheckbox'
import { normalizeStep, uniqueSuggestedSteps, suggestionChanges, selectedSteps } from '../aiSuggestionSelection'
import './AiSuggestionCards.css'

const priorityLabels = { low: 'Low', medium: 'Usual', high: 'Important' }

export function InfoDisclosure({ heading, label, children, textButton = false }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const button = useRef(null)
  const tooltip = useRef(null)
  const pointerType = useRef('')
  useLayoutEffect(()=>{
    if(!open) return
    const anchor=button.current
    const popup=tooltip.current
    if(!anchor || !popup) return
    if(typeof popup.showPopover==='function') popup.showPopover()
    function position(){
      if(!anchor.isConnected || !popup.isConnected) return
      const r=anchor.getBoundingClientRect()
      const panel=anchor.closest('.ai-suggestions-panel')
      if(panel){
        const p=panel.getBoundingClientRect()
        if(r.bottom<p.top || r.top>p.bottom){ setOpen(false); return }
      }
      const width=popup.offsetWidth
      const height=popup.offsetHeight
      const left=Math.max(12,Math.min(r.left+r.width/2-width/2,window.innerWidth-width-12))
      const top=r.top-height-8>=12 ? r.top-height-8 : Math.max(12,Math.min(r.bottom+8,window.innerHeight-height-12))
      popup.style.left=left+'px'
      popup.style.top=top+'px'
    }
    position()
    window.addEventListener('resize',position)
    document.addEventListener('scroll',position,true)
    return ()=>{
      if(typeof popup.hidePopover==='function') popup.hidePopover()
      window.removeEventListener('resize',position)
      document.removeEventListener('scroll',position,true)
    }
  },[open])
  return <div className="min-w-0">
    <div className="flex min-w-0 items-center justify-between gap-2">
      {heading}
      <button ref={button} type="button" aria-label={label} aria-describedby={open?id:undefined}
        onPointerEnter={event=>{if(event.pointerType==='mouse')setOpen(true)}}
        onPointerLeave={event=>{if(event.pointerType==='mouse' && !event.currentTarget.matches(':focus-visible'))setOpen(false)}}
        onPointerDown={event=>{pointerType.current=event.pointerType}}
        onFocus={event=>{if(event.currentTarget.matches(':focus-visible'))setOpen(true)}}
        onBlur={()=>setOpen(false)}
        onClick={()=>{if(pointerType.current!=='mouse')setOpen(value=>!value)}}
        onKeyDown={event=>{if(event.key==='Escape' && open){event.stopPropagation();setOpen(false)}}}
        className={`ai-info-trigger inline-flex shrink-0 items-center justify-center gap-1 rounded-full text-[var(--primary)] transition-colors hover:bg-[var(--theme-tint-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${textButton?'min-h-8 px-2 text-[11px] font-semibold':'size-7'} ${open?'bg-[var(--theme-tint-strong)]':''}`}>
        <Icon name="info" size={15}/>{textButton && <span>{label}</span>}
      </button>
    </div>
    {open && <div ref={tooltip} id={id} role="tooltip" popover="manual" className="ai-info-tooltip">{children}</div>}
  </div>
}

export default function AiSuggestionCards({ suggestion, chunkName, history, task, onApply, isSaving, draft }) {
  const { t } = useI18n()
  const dispatch = useDispatch()
  const { tasks, mutationStatus } = useSelector(state => state.day)
  const [selected, setSelected] = useState(() => new Set())
  const [created, setCreated] = useState(() => new Set())
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState(null)
  const lock = useRef(false)
  const tabsId = useId()
  const [activeTab, setActiveTab] = useState('plan')
  const tabRefs = useRef([])
  function handleTabKey(event,index) {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : (index + (event.key === 'ArrowRight' ? (rtl?-1:1) : (rtl?1:-1)) + 2) % 2
    setActiveTab(next===0?'plan':'split')
    tabRefs.current[next]?.focus()
  }
  const saving = isSaving || mutationStatus === 'loading' || creating
  const changes = suggestionChanges(task,suggestion)
  const hasChanges = Object.keys(changes).length > 0
  const steps = uniqueSuggestedSteps(suggestion.next_steps ?? [], suggestion.next_step_minutes ?? [])
  const existing = new Set([...created,...tasks.filter(item=>item.plannedDate===task.plannedDate).map(item=>normalizeStep(item.title))])
  const available = steps.filter(step=>!existing.has(step.key))
  const pending = selectedSteps(steps,selected,existing)
  const allSelected = available.length > 0 && pending.length === available.length
  const workloadTitle = suggestion.workload_level === 'uncertain' ? 'Still learning your routine' : suggestion.workload_level === 'busy' ? 'Consider a lighter plan' : 'Your plan looks manageable'
  const workloadAdvice = suggestion.workload_level === 'uncertain' ? 'There is not enough history to estimate your workload yet.' : suggestion.workload_advice

  function toggleStep(key) {
    setSelected(current => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function addSelected() {
    if (lock.current || saving || !pending.length) return
    lock.current = true
    setCreating(true)
    setError(null)
    try {
      // Sequential saves respect the shared Day mutation lock.
      for (const step of pending) {
        const result = await dispatch(saveDayTask({ title: step.title, description: step.text.length > step.title.length ? step.text : '', plannedDate: task.plannedDate, chunkId: suggestion.chunk_id, priority: suggestion.priority, goalId: task.goalId || null, estimatedMinutes: step.estimatedMinutes ?? null }))
        if (saveDayTask.rejected.match(result)) {
          setError(result.payload?.message ?? 'Could not create this task. Try again.')
          break
        }
        setCreated(current => new Set([...current,step.key]))
        setSelected(current => { const next = new Set(current); next.delete(step.key); return next })
      }
    } finally {
      lock.current = false
      setCreating(false)
    }
  }

  return <section className="ai-recommendations mt-3 min-w-0 rounded-2xl border border-[var(--theme-control-border)] bg-[var(--theme-surface)] p-3 text-xs leading-5 sm:p-3.5" aria-label={t('AI task suggestion')}>
    <div className="grid gap-2.5">
      <InfoDisclosure heading={<p className="m-0 flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[var(--theme-ink)]"><Icon name={suggestion.workload_level==='busy'?'info':'sliders'} size={14} className="shrink-0"/>{t(workloadTitle)}</p>} label={t('Why this workload assessment?')}>
        <p className="m-0">{t(workloadAdvice || 'There is not enough history to estimate your workload yet.')}</p>
      </InfoDisclosure>
      {suggestion.best_time && <div className="border-t border-soft pt-1.5">
        <InfoDisclosure heading={<p className="m-0 flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[var(--theme-ink)]"><Icon name="clock" size={14} className="shrink-0"/><span>{t('Time to try')}: {suggestion.best_time}</span></p>} label={t('Why this time?')}>
          <p className="m-0">{t(suggestion.time_evidence==='history' && suggestion.time_reason ? suggestion.time_reason : 'A starting point while we learn your routine.')}</p>
        </InfoDisclosure>
      </div>}
    </div>
    {Number.isInteger(suggestion.estimated_minutes) && <div className="mt-2 border-t border-soft pt-2"><InfoDisclosure heading={<p className="m-0 flex items-center gap-1.5 font-semibold text-[var(--theme-ink)]"><Icon name="clock" size={14}/>{t('Estimated effort')}: {t('About {minutes} min', {minutes:suggestion.estimated_minutes})}</p>} label={t('Why this estimate?')}><p className="m-0">{suggestion.estimate_reason || t('Approximate planning estimate, not tracked time.')}</p></InfoDisclosure></div>}
    <div role="tablist" aria-label={t('AI suggestions')} className="ai-result-tabs mt-3 grid grid-cols-2 gap-1 rounded-xl bg-[var(--theme-tint)] p-1">
      {['plan','split'].map((key,index)=><button key={key} ref={node=>{tabRefs.current[index]=node}} id={tabsId+'-'+key} type="button" role="tab" aria-selected={activeTab===key} aria-controls={tabsId+'-panel-'+key} tabIndex={activeTab===key?0:-1} onClick={()=>setActiveTab(key)} onKeyDown={event=>handleTabKey(event,index)} className={`flex min-h-10 min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-center text-[11px] font-semibold leading-tight transition-colors ${activeTab===key?'bg-[var(--theme-surface)] text-[var(--primary)] shadow-sm':'text-muted hover:text-[var(--theme-ink)]'}`}><span>{t(key==='plan'?'A possible plan':'Suggested task split')}</span>{key==='split' && steps.length>0 && <span className="grid min-w-4 shrink-0 place-items-center rounded-full bg-[var(--theme-tint-strong)] px-1 text-[9px] font-semibold text-[var(--primary)]">{steps.length}</span>}</button>)}
    </div>
    <div id={tabsId+'-panel-plan'} role="tabpanel" aria-labelledby={tabsId+'-plan'} hidden={activeTab!=='plan'} className="pt-3">
      {!hasChanges && <p className="m-0 flex items-center gap-1 text-[10px] font-semibold text-[var(--primary)]"><Icon name="check" size={12}/>{t('Already selected')}</p>}

    <dl className="m-0 flex flex-wrap items-center gap-2">
      <div className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-lg bg-[var(--theme-tint)] px-2.5 py-1.5"><dt className="text-[10px] text-muted">{t('Chunk')}</dt><dd className="m-0 font-semibold text-[var(--theme-text)]">{chunkName}</dd>{!Object.hasOwn(changes,'chunk_id') && <Icon name="check" size={12} className="text-[var(--primary)]"/>}</div>
      <div className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-lg bg-[var(--theme-tint)] px-2.5 py-1.5"><dt className="text-[10px] text-muted">{t('Priority')}</dt><dd className="m-0 font-semibold text-[var(--theme-text)]">{t(priorityLabels[suggestion.priority] ?? 'Usual')}</dd>{!Object.hasOwn(changes,'priority') && <Icon name="check" size={12} className="text-[var(--primary)]"/>}</div>
    </dl>
    {onApply && hasChanges && <><button type="button" onClick={()=>onApply(changes)} disabled={saving} className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-[var(--theme-on-primary)] hover:brightness-105 disabled:opacity-50"><Icon name="check" size={14}/>{t(saving ? 'Saving.' : 'Apply suggestions')}</button>{draft && <p className="mb-0 mt-1.5 text-[10px] text-muted">{t('Updates your draft. Save when ready.')}</p>}</>}
      <div className="mt-1.5"><InfoDisclosure textButton label={t('Why this fits')} heading={<span/>}>
        <div className="grid gap-1.5">
          {suggestion.summary && <p className="m-0">{suggestion.summary}</p>}
          {suggestion.chunk_reason && <p className="m-0"><strong>{t('Chunk')}:</strong> {suggestion.chunk_reason}</p>}
          {suggestion.priority_reason && <p className="m-0"><strong>{t('Priority')}:</strong> {suggestion.priority_reason}</p>}
          <p className="m-0">{t('{tasks} recent completions and {sessions} focus sessions. Times use {timezone}.',{tasks:history?.completed_tasks??0,sessions:history?.focus_sessions??0,timezone:history?.timezone??t('your timezone')})}</p>
        </div>
      </InfoDisclosure></div>
    </div>
    <div id={tabsId+'-panel-split'} role="tabpanel" aria-labelledby={tabsId+'-split'} hidden={activeTab!=='split'} className="pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-xs font-semibold text-[var(--theme-ink)]">{t('Choose tasks')}</p>
        {available.length > 0 && <button type="button" disabled={saving} onClick={()=>setSelected(allSelected ? new Set() : new Set(available.map(step=>step.key)))} className="rounded px-1.5 py-1 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--theme-tint)] disabled:opacity-50">{t(allSelected ? 'Clear selection' : 'Select all')}</button>}
      </div>
      <p className="mb-0 mt-1 text-[10px] leading-relaxed text-muted">{t('Choose the steps to add as separate tasks to {date}, in {chunk}.',{date:task.plannedDate,chunk:chunkName})}</p>
      {steps.length===0 && <p className="mt-2 text-xs text-muted">{t('No extra steps suggested.')}</p>}
      <ul className="m-0 mt-2 list-none divide-y divide-[var(--theme-control-border)] p-0">{steps.map(step=>{
        const added = existing.has(step.key)
        return <li key={step.key} className="min-w-0">
          <label className={`flex min-h-10 items-start gap-2.5 rounded-md px-1 py-2 text-xs leading-relaxed ${added ? 'text-muted' : 'cursor-pointer hover:bg-[var(--theme-tint)]'}`}>
            {added ? <span className="mt-0.5 inline-grid size-[19px] shrink-0 place-items-center text-[var(--primary)]"><Icon name="check" size={15}/></span> : <TaskStepCheckbox checked={selected.has(step.key)} disabled={saving} onChange={()=>toggleStep(step.key)} />}
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{step.text}{step.estimatedMinutes && <span className="ms-2 rounded bg-[var(--theme-tint)] px-1.5 py-0.5 text-[10px] text-[var(--primary)]">{t('About {minutes} min',{minutes:step.estimatedMinutes})}</span>}{added && <span className="ms-1.5 text-[10px] text-[var(--primary)]">({t('In your day')})</span>}</span>
          </label>
        </li>
      })}</ul>
      {available.length > 0 && <button type="button" onClick={addSelected} disabled={saving || pending.length===0} className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--theme-control-border)] bg-[var(--theme-tint)] px-3 py-2 text-xs font-semibold text-[var(--theme-ink)] hover:bg-[var(--theme-tint-strong)] disabled:opacity-50"><Icon name="plus" size={15}/>{t(creating ? 'Adding.' : pending.length ? 'Add selected to day ({count})' : 'Add selected to day',{count:pending.length})}</button>}
      <p role="status" className="sr-only">{t('{count} suggested steps are in your day.',{count:steps.filter(step=>existing.has(step.key)).length})}</p>
      {error && <p role="alert" className="mb-0 mt-2 text-xs text-[var(--theme-danger)]">{t(error)}</p>}
    </div>
  </section>
}
