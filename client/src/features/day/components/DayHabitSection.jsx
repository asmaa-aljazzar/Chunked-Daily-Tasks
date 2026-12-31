import { useId } from 'react'
import Icon from '../../../components/ui/Icon'
import { useI18n } from '../../locale/useI18n'
import DayHabitRow from '../../habits/DayHabitRow'

export default function DayHabitSection({ habits, date, habitToday, collapsed, onToggle }) {
  const { t } = useI18n()
  const id = useId()
  const label = t(date === habitToday ? "Today's habits" : 'Habits')
  if (!habits.length) return null
  return <section className="my-3 rounded-xl border border-soft">
    <button type="button" aria-expanded={!collapsed} aria-controls={id} onClick={onToggle}
      className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-xs font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-tint)]">
      <span className="flex min-w-0 items-center gap-2"><Icon name="repeat" size={15} className="text-[var(--primary)]" />{label}<span className="rounded-full bg-[var(--theme-tint)] px-2 py-0.5 text-[10px] tabular-nums text-muted">{habits.length}</span></span>
      <Icon name="chevron-down" size={15} className={collapsed ? '-rotate-90 transition-transform rtl:rotate-90' : 'transition-transform'} />
    </button>
    <div id={id} hidden={collapsed}>
      {!collapsed && <div className="grid max-h-52 gap-1 overflow-y-auto overscroll-contain p-2 pt-0">
        {habits.map(habit => <DayHabitRow key={habit.id} habit={habit} date={date} editable={Boolean(habitToday && date <= habitToday)} compact />)}
      </div>}
    </div>
  </section>
}
