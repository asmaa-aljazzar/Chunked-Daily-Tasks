import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { Link, useOutletContext } from 'react-router'
import { toast } from 'sonner'
import api from '../../api'
import Icon from '../../components/ui/Icon'
import SproutMascot from '../../components/user/SproutMascot'
import CollapsedSidebarStreak from '../../components/user/CollapsedSidebarStreak'
import { clearModalDraft, modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { fetchCurrentUser } from '../../features/auth/authSlice'
import TaskDialog from '../../features/day/components/TaskDialog'
import { clearDayMutationError, saveDayTask, setDayTaskCompletion } from '../../features/day/daySlice'
import OnboardingPanel from '../../features/onboarding/OnboardingPanel'
import { useI18n } from '../../features/locale/useI18n'
import useDashboardData from '../../features/dashboard/useDashboardData'
import DashboardToday from '../../features/dashboard/DashboardToday'
import DashboardFocusCard from '../../features/dashboard/DashboardFocusCard'
import DashboardHabits from '../../features/dashboard/DashboardHabits'
import DashboardWeek from '../../features/dashboard/DashboardWeek'
import DashboardGoals from '../../features/dashboard/DashboardGoals'
import { card, primaryButton, subtleLink } from '../../features/dashboard/dashboardStyles'
import '../../features/dashboard/overviewCards.css'

export default function Dashboard() {
  const { t, language } = useI18n()
  const data = useDashboardData()
  const dispatch = useDispatch()
  const { activity, celebrateTask, celebrateActivity } = useOutletContext()
  const draftKey = modalDraftKey(data.user.id, 'dashboard-task')
  const [editor, setEditor] = useModalDraft(draftKey, 'editor', null)
  const [setup, setSetup] = useModalDraft(modalDraftKey(data.user.id, 'dashboard-setup'), 'open', false)
  const [skipping, setSkipping] = useState(false)
  const fieldsKey = `${draftKey}:fields:${editor?.task?.id ?? `new-${editor?.goalId ?? ''}`}`
  const greeting = data.hour < 12 ? 'Good morning, {name}' : data.hour < 18 ? 'Good afternoon, {name}' : 'Good evening, {name}'
  const date = new Intl.DateTimeFormat(language === 'ar' ? 'ar-JO-u-ca-gregory' : 'en', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${data.today}T12:00:00Z`))
  function openTask(task = null, goalId = null) {
    if (data.mutationBusy) return
    dispatch(clearDayMutationError())
    setEditor({ task, goalId })
  }
  async function saveTask(task) {
    const result = await dispatch(saveDayTask(task))
    if (saveDayTask.fulfilled.match(result)) {
      clearModalDraft(fieldsKey)
      setEditor(null)
      toast.success(t('Task saved.'))
    }
  }
  async function completeTask(task, origin) {
    const result = await dispatch(setDayTaskCompletion({ id: task.id, completedAt: new Date().toISOString() }))
    if (setDayTaskCompletion.fulfilled.match(result)) {
      celebrateTask?.(origin)
      celebrateActivity?.(data.today, activity?.completed_today)
    } else if (!result.meta.condition) toast.error(t(result.payload?.message ?? 'Could not update task completion. Try again.'))
  }
  async function skipSetup() {
    if (skipping) return
    setSkipping(true)
    try {
      await api.patch('/api/user/onboarding', { skip: true })
      await dispatch(fetchCurrentUser({ refresh: true })).unwrap()
    } catch { toast.error(t('Could not save preferences.')) }
    finally { setSkipping(false) }
  }
  return <div className="mx-auto max-w-[1220px] px-5 pb-12 pt-6 sm:px-8 sm:pt-7">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="mb-1 mt-0 text-xs text-muted">{date}</p>
        <div className="flex items-center gap-2"><h1 className="m-0 break-words text-2xl font-semibold tracking-tight sm:text-3xl">{t('Overview')}</h1><SproutMascot /></div>
        <p className="mb-0 mt-1 text-sm text-muted">{t(greeting, { name: data.user.name?.trim().split(/\s+/)[0] ?? '' })}</p>

      </div>
      <div className="flex items-center gap-2"><CollapsedSidebarStreak /><button type="button" className="grid size-11 place-items-center rounded-xl border border-soft hover:bg-[var(--theme-tint)]" aria-label={t('Personalize your space')} title={t('Personalize your space')} onClick={() => setSetup(true)}><Icon name="sliders" size={18} /></button><button type="button" disabled={data.mutationBusy} onClick={() => openTask()} className={primaryButton}><Icon name="plus" size={16} />{t('Add task')}</button></div>
    </header>
    {data.user.onboarding && !data.user.onboarding.completed && !data.user.onboarding.skipped && <section className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-soft bg-[var(--theme-tint)] px-4 py-3">
      <div className="min-w-0 flex-1"><p className="m-0 text-sm font-semibold">{t('Make Chunked feel like you.')}</p><p className="mb-0 mt-1 text-xs text-muted">{t('Choose your rhythm and preferences whenever you are ready.')}</p></div><button type="button" onClick={() => setSetup(true)} className={subtleLink}>{t('Set up your space')}</button><button type="button" disabled={skipping} onClick={skipSetup} aria-label={t('Dismiss setup reminder')} className="grid size-9 place-items-center rounded-lg hover:bg-[var(--theme-surface)] disabled:opacity-50"><Icon name="close" size={16} /></button>
    </section>}
    <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
      <DashboardWeek focus={data.focus} filter={data.focusFilter} onPeriod={data.setFocusPeriod} onYear={data.setFocusYear} onMonth={data.setFocusMonth} onRetry={data.retryFocus} />
      <DashboardToday data={data} onAdd={() => openTask()} onEdit={(task) => openTask(task)} onComplete={completeTask} />
      <div className="overview-primary-card flex min-h-0 min-w-0 flex-col gap-4 lg:col-span-5">
        <DashboardFocusCard userId={data.user.id} />
        <section className={card + ' flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto'}>
          <div className="flex min-w-0 items-start gap-3">
            <span className="inline-flex shrink-0 rounded-xl bg-[var(--theme-tint)] p-2 text-[var(--primary)]"><Icon name="book" size={18} /></span>
            <div className="min-w-0">
              <h2 className="m-0 text-sm font-semibold">{t('A moment to look back')}</h2>
              <p className="mb-0 mt-2 text-xs leading-5 text-muted">{t('What helped you today? What would you like to change tomorrow?')}</p>
            </div>
          </div>
          <Link to="/reflections" className={subtleLink + ' self-start'}>{t('Open reflections')}<Icon name="chevron-right" size={14} className="rtl:rotate-180" /></Link>
        </section>
      </div>
      <DashboardHabits data={data} />
      <DashboardGoals data={data} onAddTask={(goal) => openTask(null, goal.id)} />
    </div>
    {setup && <OnboardingPanel onClose={() => setSetup(false)} />}
    {editor && <TaskDialog key={fieldsKey} draftKey={fieldsKey} task={editor.task} initialGoalId={editor.goalId} initialChunkId={data.chunk?.id} chunks={data.chunks} date={editor.task?.plannedDate ?? data.today} isSaving={data.mutationBusy} error={data.mutationError} onClose={() => setEditor(null)} onSave={saveTask} />}
  </div>
}
