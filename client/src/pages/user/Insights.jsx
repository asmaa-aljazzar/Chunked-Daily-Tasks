import { useCallback, useEffect, useId, useState } from 'react'
import { Link } from 'react-router'
import { useSelector } from 'react-redux'
import { hasPremiumFeatureAccess } from '../../features/billing/featureAccess'
import LockedInsights from './LockedInsights'
import { insightsPreviewData } from '../../features/dashboard/insightsPreviewData'
import api from '../../api'
import Icon from '../../components/ui/Icon'
import Skeleton from '../../components/ui/Skeleton'
import SproutMascot from '../../components/user/SproutMascot'
import { useI18n } from '../../features/locale/useI18n'
import { focusDuration, focusDateLabel } from '../../features/dashboard/dashboardData'
import { completionRate, insightBands, insightHours, insightSuggestions, strongestFocusBand } from '../../features/dashboard/insightsData'
import FocusChartTooltip from '../../features/dashboard/FocusChartTooltip'
import './insights.css'

const ranges = [7, 30, 90]
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const priorities = [['high', 'Important'], ['medium', 'Usual'], ['low', 'Low']]
function InsightCard({ icon, title, description, children, className = '' }) {
  return <section className={'insight-card ' + className}><header className="insight-card-heading"><h2><Icon name={icon} size={18}/>{title}</h2>{description&&<p>{description}</p>}</header>{children}</section>
}
function Progress({done,total,label}) {
  return <div className="insight-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={completionRate(done,total)??0}><span style={{'--fill':(completionRate(done,total)??0)+'%'}}/></div>
}
function Summary({data}) {
  const {t,language}=useI18n()
  const c=data.current,p=data.previous
  const percent=value=>value==null?'—':new Intl.NumberFormat(language==='ar'?'ar-JO':'en',{style:'percent',maximumFractionDigits:0}).format(value/100)
  const comparison=(value,previous)=>{
    if(!data.has_full_previous_period||previous==null||value==null)return t('Not enough history to compare')
    const diff=value-previous
    return diff===0?t('Same as previous period'):t('{direction} {count} percentage points vs previous',{direction:diff>0?'+':'−',count:Math.abs(diff)})
  }
  const diff=c.focus_seconds-p.focus_seconds
  const stats=[
    ['clock',t('Recorded focus'),focusDuration(c.focus_seconds,language),t('{count} active days',{count:c.focus_days}),!data.has_full_previous_period?t('Not enough history to compare'):diff===0?t('Same as previous period'):t('{direction} {duration} vs previous',{direction:diff>0?'+':'−',duration:focusDuration(Math.abs(diff),language)})],
    ['check',t('Task follow-through'),percent(completionRate(c.completed,c.planned)),t('{done} of {total} planned tasks',{done:c.completed,total:c.planned}),comparison(completionRate(c.completed,c.planned),completionRate(p.completed,p.planned))],
    ['repeat',t('Habit consistency'),percent(completionRate(c.habit_done,c.habit_due)),t('{done} of {total} scheduled check-ins',{done:c.habit_done,total:c.habit_due}),comparison(completionRate(c.habit_done,c.habit_due),completionRate(p.habit_done,p.habit_due))],
    ['book',t('Reflection days'),t('{count} days',{count:c.reflection_days}),t('Make space to look back'),data.has_full_previous_period?t('{count} in previous period',{count:p.reflection_days}):t('Not enough history to compare')]
  ]
  return <div className="insight-stats">{stats.map(([icon,label,value,details,compare])=><article key={icon}><span className="insight-stat-icon"><Icon name={icon} size={18}/></span><p>{label}</p><strong>{value}</strong><small>{details}</small><small className="insight-comparison">{compare}</small></article>)}</div>
}
function FocusRhythm({data}) {
  const {t,language}=useI18n()
  const [hover,setHover]=useState(null),[selected,setSelected]=useState(null)
  const id=useId()
  const dismiss=useCallback(()=>setHover(null),[])
  const maximum=Math.max(1,...data.heatmap.flat()),best=strongestFocusBand(data.focus_bands)
  const reveal=(day,band,event)=>setHover({day,band,anchor:event.currentTarget})
  const label=(day,band)=>t('{day} · {band}',{day:t(weekdays[day]),band:t(insightBands[band])})
  const duration=(day,band)=>focusDuration(data.heatmap[day][band],language)
  return <InsightCard icon="sun" title={t('Your focus rhythm')} description={t('Recorded time grouped by the local start of each session.')} className="insight-focus">
    <div className="insight-rhythm-summary"><div className="insight-rhythm-symbol"><Icon name={best?.index===0?'moon':'sun'} size={27}/></div><div><strong>{best?t('{band} is your most recorded focus window',{band:t(insightBands[best.index])}):t('Your rhythm is still taking shape')}</strong><p>{best?t('{duration} across {count} sessions on {days} days.',{duration:focusDuration(best.seconds,language),count:best.sessions,days:best.days}):t('Record at least three sessions across two days in one time window to see a pattern.')}</p></div></div>
    <div className="insight-heatmap" role="group" aria-label={t('Focus by weekday and time of day')}><span/>{weekdays.map(day=><span className="insight-heatmap-day" key={day}>{t(day)}</span>)}
    {insightBands.map((band,b)=><div className="contents" key={band}><div className="insight-heatmap-band"><strong>{t(band)}</strong><small>{insightHours[b]}</small></div>{weekdays.map((day,d)=>{
      const seconds=data.heatmap[d][b], intensity=seconds?Math.max(.18,seconds/maximum):0
      return <button type="button" key={day} className="insight-heatmap-cell" style={{'--intensity':intensity,'--delay':(b*7+d)*20+'ms'}}
        aria-label={label(d,b)+': '+duration(d,b)} aria-describedby={hover?.day===d&&hover?.band===b?id:undefined} aria-pressed={selected?.day===d&&selected?.band===b}
        onPointerEnter={e=>{if(e.pointerType!=='touch')reveal(d,b,e)}} onPointerLeave={e=>{if(e.pointerType!=='touch'&&!e.currentTarget.matches(':focus-visible'))dismiss()}}
        onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))reveal(d,b,e)}} onBlur={dismiss} onKeyDown={e=>{if(e.key==='Escape')dismiss()}} onClick={e=>{setSelected({day:d,band:b});reveal(d,b,e)}}><span aria-hidden="true">{seconds?Math.round(seconds/60)+'m':'·'}</span></button>
    })}</div>)}</div>
    {hover&&<FocusChartTooltip key={hover.day+':'+hover.band} id={id} anchor={hover.anchor} date={label(hover.day,hover.band)} duration={duration(hover.day,hover.band)} onDismiss={dismiss}/>}
    <footer className="insight-heatmap-footer"><div className="insight-legend"><span>{t('Less')}</span>{[0,.25,.5,.75,1].map(value=><i key={value} style={{'--intensity':value}}/>)}<span>{t('More')}</span></div><span>{selected?label(selected.day,selected.band)+': '+duration(selected.day,selected.band):t('Hover or tap any cell for details.')}</span></footer>
    <p className="insight-note">{t('Focus duration shows when you recorded time, not how productive you were.')}</p>
  </InsightCard>
}
function Meter({label,done,total,children}) {
  return <div className="insight-meter-row"><div>{children||<span><bdi>{label}</bdi></span>}<small>{done}/{total}</small></div><Progress label={label} done={done} total={total}/></div>
}
function Tasks({data}) {
  const {t}=useI18n(),c=data.current
  return <InsightCard icon="goals" title={t('Plans into action')} description={t('Scheduled tasks that were completed by the end of the period.')}>
    {c.planned>0?<><div className="insight-task-summary"><div><strong>{c.completed}</strong><small>{t('Completed')}</small></div><div><strong>{Math.max(0,c.planned-c.completed)}</strong><small>{t('Not yet completed')}</small></div></div><Progress done={c.completed} total={c.planned} label={t('Task follow-through')}/>
      <h3 className="insight-subtitle">{t('By priority')}</h3>{priorities.map(([key,label])=><Meter key={key} label={t(label)} done={data.priorities[key].completed} total={data.priorities[key].planned}/>)}
      {!!data.chunks.length&&<><h3 className="insight-subtitle">{t('By chunk')}</h3><div className="insight-scroll-list" tabIndex={0} aria-label={t('By chunk')}>{data.chunks.map(row=><Meter key={row.name??'unassigned'} label={row.name??t('Unassigned')} done={row.completed} total={row.planned}/>)}</div></>}
      <p className="insight-note">{t('Tasks use their current planned date; moved tasks may change past totals.')}</p>
    </>:<p className="insight-empty">{t('Plan a few tasks to see how often you follow through.')}</p>}
    <Link className="insight-link" to="/day">{t('Open my day')} <Icon name="chevron-right" size={14}/></Link>
  </InsightCard>
}
function Habits({data}) {
  const {t}=useI18n(),c=data.current,value=completionRate(c.habit_done,c.habit_due)
  return <InsightCard icon="repeat" title={t('Small steps add up')} description={t('Targets reached on scheduled habit days. Rest days are protected.')}>
    {data.habits.length?<><div className="insight-habit-top"><div className="insight-ring" style={{'--ring':(value??0)+'%'}}><span>{value==null?'—':value+'%'}</span></div><div><strong>{t('Habit consistency')}</strong><p>{t('{done} of {total} scheduled check-ins',{done:c.habit_done,total:c.habit_due})}</p>{c.frozen>0&&<small>{t('{count} protected habit days',{count:c.frozen})}</small>}</div></div>
      <div className="insight-scroll-list" tabIndex={0} aria-label={t('Habit consistency')}>{data.habits.map(habit=><Meter key={habit.id} label={habit.title} done={habit.done} total={habit.due}/>)}</div>
      <p className="insight-note">{t('Based on saved check-in targets and current weekly schedules; frozen days are excluded.')}</p>
    </>:<p className="insight-empty">{t('Your habit patterns will appear as you check in.')}</p>}
    <Link className="insight-link" to="/habits">{t('Explore my habits')} <Icon name="chevron-right" size={14}/></Link>
  </InsightCard>
}
function Goals({data}) {
  const {t}=useI18n(),total=data.goals.reduce((sum,goal)=>sum+goal.completed,0)
  return <InsightCard icon="goals" title={t('Goals with momentum')} description={t('Completed goal-linked tasks during this period.')}>
    {data.goals.length?<><div className="insight-goal-count"><span><Icon name="sprout" size={27}/></span><div><strong>{total}</strong><p>{t('Completed goal-linked steps shown')}</p></div></div><div className="insight-scroll-list" tabIndex={0} aria-label={t('Goals with momentum')}>{data.goals.map(goal=><Meter key={goal.id} label={goal.title} done={goal.completed} total={total}><Link to={'/goals?goal='+goal.id}><bdi>{goal.title}</bdi></Link></Meter>)}</div><p className="insight-note">{t('Up to eight goals with the most completed steps; bars show share of those steps.')}</p></>:<p className="insight-empty">{t('Connect tasks to a goal to see its momentum here.')}</p>}
    <Link className="insight-link" to="/goals">{t('Explore my goals')} <Icon name="chevron-right" size={14}/></Link>
  </InsightCard>
}
function Reflection({data}) {
  const {t}=useI18n()
  return <InsightCard icon="book" title={t('Moments of reflection')} description={t('Every filled square is a day you wrote a reflection.')} className="insight-reflect">
    <div className="insight-reflection-dots" role="img" aria-label={t('{count} reflection days in this period',{count:data.current.reflection_days})}>{data.daily.map((day,index)=><span key={day.date} data-filled={day.reflected} style={{'--delay':Math.min(index,30)*12+'ms'}} aria-hidden="true"/>)}</div>
    <p className="insight-note">{t('Only whether you wrote is counted. Your journal text stays private.')}</p>
    <div className="insight-prompt"><Icon name="sparkle" size={20}/><div><strong>{t('A question for your next reflection')}</strong><p>{t('What felt easier than last time, and what would make tomorrow a little kinder?')}</p></div></div>
    <Link className="insight-link" to="/reflections">{t('Open reflections')} <Icon name="chevron-right" size={14}/></Link>
  </InsightCard>
}
function NextSteps({data}) {
  const {t}=useI18n()
  const copy={
    focus:s=>[t('Protect your focus window'),t('You recorded focus on {days} days in the {band} window. Try reserving one short session there.',{days:s.days,band:t(s.band)}),'/focus-room','clock'],
    exploreFocus:()=>[t('Find your rhythm'),t('Try a short focus session at a comfortable time. More recorded sessions reveal your own patterns.'),'/focus-room','sun'],
    tasks:s=>[t('Make tomorrow lighter'),t('{count} scheduled tasks were unfinished at the end of this period. Choose one small next step rather than carrying everything forward.',{count:s.remaining}),'/day','compass'],
    tasksFinished:()=>[t('Keep what works'),t('Your scheduled tasks were completed. Keep the routines that helped, and make room for rest.'),'/day','check'],
    habits:()=>[t('Keep habits manageable'),t('If a habit is hard to revisit, make the next check-in smaller or adjust its schedule.'),'/habits','sprout'],
    reflect:()=>[t('Take a quiet minute'),t('Write one sentence about what helped you focus. No need to write a long journal entry.'),'/reflections','book'],
  }
  return <section className="insight-next"><span className="insight-kicker"><Icon name="sparkle" size={14}/>{t('GENTLE NEXT STEPS')}</span><h2>{t('A little guidance, not a grade')}</h2><p>{t('Suggestions based on your saved activity, never a score or a judgement.')}</p><div className="insight-next-grid">{insightSuggestions(data).map(s=>{const [title,text,to,icon]=copy[s.kind](s);return <article key={s.kind}><Icon name={icon} size={21}/><h3>{title}</h3><p>{text}</p><Link className="insight-link" to={to}>{t('Take a small step')} <Icon name="chevron-right" size={13}/></Link></article>})}</div></section>
}
function InsightContent({ data }) {
  return <><Summary data={data}/><div className="insight-grid"><FocusRhythm data={data}/><Tasks data={data}/><Habits data={data}/><Goals data={data}/><Reflection data={data}/></div><NextSteps data={data}/></>
}

function LockedInsightsPreview() {
  return <LockedInsights><InsightContent data={insightsPreviewData}/></LockedInsights>
}

export default function Insights() {
  const user = useSelector(state => state.auth.user)
  return hasPremiumFeatureAccess(user) ? <PremiumInsights key={user.id}/> : <LockedInsightsPreview/>
}

function PremiumInsights(){
  const {t,language}=useI18n()
  const [days,setDays]=useState(7),[retry,setRetry]=useState(0)
  const [state,setState]=useState({days:null,data:null,error:null})
  useEffect(()=>{
    const controller=new AbortController()
    api.get('/api/insights',{params:{days},signal:controller.signal}).then(({data})=>{if(!controller.signal.aborted)setState({days,data,error:null})}).catch(error=>{if(!controller.signal.aborted)setState({days,data:null,error:error.response?.data?.message||'Could not load your insights.',locked:error.response?.status===403})})
    return ()=>controller.abort()
  },[days,retry])
  const current=state.days===days?state:null,data=current?.data
  const date=value=>focusDateLabel(value,language==='ar'?'ar-JO-u-ca-gregory':'en',{month:'short',day:'numeric',year:'numeric'})
  if (current?.locked) return <LockedInsightsPreview/>
  return <div className="insights-page">
    <header className="insights-hero"><div className="insights-hero-copy"><div className="insight-kicker"><Icon name="activity" size={16}/>{t('PERSONAL INSIGHTS')}</div><h1>{t('Your rhythm, in perspective')}</h1><p>{t('Notice what works for you. Make the next day a little easier.')}</p><div className="insight-filter" role="group" aria-label={t('Insight period')}>{ranges.map(range=><button key={range} type="button" aria-pressed={days===range} onClick={()=>setDays(range)}>{t('Last {count} days',{count:range})}</button>)}</div>{data&&<p className="insight-period">{date(data.start_date)} – {date(data.end_date)} · {t('Complete days, through yesterday')}</p>}</div>
      <div className="insights-hero-art"><div className="insight-orbit orbit-one" aria-hidden="true"/><div className="insight-orbit orbit-two" aria-hidden="true"/><span className="insight-spark spark-one" aria-hidden="true">✧</span><span className="insight-spark spark-two" aria-hidden="true">✧</span><SproutMascot resolution={128} maxFps={30} pointerScope="self"/></div>
    </header>
    {!current?<div role="status" aria-label={t('Loading insights')}><div className="insight-stats">{[0,1,2,3].map(i=><article key={i}><Skeleton className="h-8 w-8 rounded-xl"/><Skeleton className="mt-3 h-4 w-24"/><Skeleton className="mt-3 h-8 w-20"/></article>)}</div><div className="insight-grid">{[0,1].map(i=><section key={i} className="insight-card"><Skeleton className="h-6 w-40"/><Skeleton className="mt-4 h-56 w-full rounded-xl"/></section>)}</div></div>
    :current.error?<div className="insight-card" role="alert"><p>{t(current.error)}</p><button type="button" className="insight-link" onClick={()=>{setState({days:null,data:null,error:null});setRetry(v=>v+1)}}>{t('Retry')}</button></div>
    :data&&<div key={days} className="insight-reveal"><InsightContent data={data}/></div>}
  </div>
}