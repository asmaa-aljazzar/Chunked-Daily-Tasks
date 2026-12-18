import CountUp from '../../components/ui/CountUp'
import SproutMascot from '../../components/user/SproutMascot'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router'
import SessionStatus from '../../components/auth/SessionStatus'
import { fetchDay } from '../../features/day/daySlice'
import { localDateKey } from '../../features/day/dayData'
import { fetchGoals } from '../../features/goals/goalsSlice'
import { fetchHabits } from '../../features/habits/habitsSlice'
import FocusAnalytics from '../../features/focus/FocusAnalytics'

const links = [
  { to: '/day', label: 'Plan your day', detail: 'See today’s tasks and rhythm.' },
  { to: '/habits', label: 'Check your habits', detail: 'Keep track of today’s progress.' },
  { to: '/goals', label: 'Review your goals', detail: 'Continue the goals you care about.' },
]

export default function Dashboard() {
  const dispatch = useDispatch()
  const [today] = useState(() => localDateKey(new Date()))
  const day = useSelector((state) => state.day)
  const goals = useSelector((state) => state.goals)
  const habits = useSelector((state) => state.habits)

  useEffect(() => {
    const requests = [
      dispatch(fetchDay(today)),
      dispatch(fetchGoals()),
      dispatch(fetchHabits(today.slice(0, 7))),
    ]
    return () => requests.forEach((request) => request.abort())
  }, [dispatch, today])

  const loadingDay = day.tasksStatus === 'loading' && day.loadedDate !== today
  const loadingGoals = goals.status === 'loading' && goals.items.length === 0
  const loadingHabits = habits.loadId || habits.month !== today.slice(0, 7)
  if (loadingDay || loadingGoals || loadingHabits) return <SessionStatus embedded label="Loading your dashboard" />

  const tasks = day.tasks.filter((task) => task.plannedDate === today)
  const completedTasks = tasks.filter((task) => task.completedAt).length
  const activeGoals = goals.items.filter((goal) => !goal.is_archive && !goal.completed_at).length
  const activeHabits = habits.items.filter((habit) => !habit.archived_at).length

  return <div className="mx-auto max-w-[1070px] px-5 pb-16 pt-8 sm:px-8 sm:pt-10">
    <header className="mb-6">
      <div className="flex items-center gap-2">
        <h1 className="m-0 text-2xl font-semibold tracking-tight">Dashboard</h1>
        <SproutMascot />
      </div>
      <p className="mb-0 mt-2 text-sm text-muted">A quick look at today, with a clear next place to go.</p>
    </header>
    {(day.error || goals.error || habits.error) && <p role="alert" className="mb-4 rounded-xl bg-[var(--theme-danger-tint)] p-3 text-sm text-[var(--theme-danger)]">
      {day.error?.message ?? goals.error?.message ?? habits.error?.message}
    </p>}
    <section aria-label="Today at a glance" className="grid gap-3 sm:grid-cols-3">
      <article className="rounded-2xl border border-soft bg-[var(--theme-surface)] p-4">
        <h2 className="m-0 text-xs font-medium text-muted">Tasks</h2>
        <p className="mb-0 mt-2 text-2xl font-semibold tabular-nums"><CountUp value={completedTasks} /><span className="text-sm font-normal text-muted"> / <CountUp value={tasks.length} /> done</span></p>
      </article>
      <article className="rounded-2xl border border-soft bg-[var(--theme-surface)] p-4">
        <h2 className="m-0 text-xs font-medium text-muted">Active habits</h2>
        <p className="mb-0 mt-2 text-2xl font-semibold tabular-nums"><CountUp value={activeHabits} /></p>
      </article>
      <article className="rounded-2xl border border-soft bg-[var(--theme-surface)] p-4">
        <h2 className="m-0 text-xs font-medium text-muted">In-progress goals</h2>
        <p className="mb-0 mt-2 text-2xl font-semibold tabular-nums"><CountUp value={activeGoals} /></p>
      </article>
    </section>
    <FocusAnalytics />
    <section aria-label="Get started" className="mt-6 grid gap-3 sm:grid-cols-3">
      {links.map(({ to, label, detail }) => <Link key={to} to={to} className="rounded-2xl border border-soft bg-[var(--theme-surface)] p-4 text-inherit no-underline transition-colors hover:bg-[var(--theme-tint)]">
        <h2 className="m-0 text-sm font-semibold">{label}</h2>
        <p className="mb-0 mt-2 text-xs leading-5 text-muted">{detail}</p>
      </Link>)}
    </section>
  </div>
}
